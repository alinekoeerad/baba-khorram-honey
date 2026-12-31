#!/usr/bin/env bash
set -euo pipefail

# =====================================================================
# Production Backup Script (PostgreSQL + Uploads Volume + Optional S3/rclone)
# =====================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

if [[ -f "$PROJECT_DIR/.env.production" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$PROJECT_DIR/.env.production"
  set +a
fi

POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-honey_postgres_prod}"
POSTGRES_USER="${POSTGRES_USER:-honey_admin}"
POSTGRES_DB="${POSTGRES_DB:-honey_prod}"
UPLOADS_VOLUME="${UPLOADS_VOLUME:-honey_uploads_data}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/honey}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

mkdir -p "$BACKUP_DIR"

DB_BACKUP_FILE="$BACKUP_DIR/db_${TIMESTAMP}.sql.gz"
UPLOADS_BACKUP_FILE="$BACKUP_DIR/uploads_${TIMESTAMP}.tar.gz"

echo "==============================================================="
echo "🍯 Starting Honey Production Backup ($TIMESTAMP)"
echo "==============================================================="

# 1. PostgreSQL compressed dump
echo "📦 Dumping PostgreSQL ($POSTGRES_DB) from $POSTGRES_CONTAINER..."
docker exec "$POSTGRES_CONTAINER" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists | gzip > "$DB_BACKUP_FILE"

if [[ ! -s "$DB_BACKUP_FILE" ]]; then
  echo "❌ [ERROR] Database backup file is empty: $DB_BACKUP_FILE"
  exit 1
fi
echo "✅ Database backup saved: $DB_BACKUP_FILE"

# 2. Persistent uploads volume archive
echo "📁 Archiving uploads volume ($UPLOADS_VOLUME)..."
docker run --rm \
  -v "${UPLOADS_VOLUME}:/data:ro" \
  -v "${BACKUP_DIR}:/backup" \
  alpine tar czf "/backup/uploads_${TIMESTAMP}.tar.gz" -C /data .

if [[ ! -s "$UPLOADS_BACKUP_FILE" ]]; then
  echo "❌ [ERROR] Uploads backup file is empty: $UPLOADS_BACKUP_FILE"
  exit 1
fi
echo "✅ Uploads backup saved: $UPLOADS_BACKUP_FILE"

# 3. Prune local backups older than RETENTION_DAYS
echo "🧹 Pruning local backups older than $RETENTION_DAYS days..."
find "$BACKUP_DIR" -type f \( -name "db_*.sql.gz" -o -name "uploads_*.tar.gz" \) -mtime "+$RETENTION_DAYS" -delete

# 4. Optional Off-site Upload (rclone or S3-compatible storage e.g. Arvan/ParsPack/AWS)
if [[ -n "${RCLONE_REMOTE:-}" ]]; then
  if command -v rclone >/dev/null 2>&1; then
    echo "☁️  Syncing backups off-site via rclone -> $RCLONE_REMOTE..."
    rclone copy "$DB_BACKUP_FILE" "$RCLONE_REMOTE"
    rclone copy "$UPLOADS_BACKUP_FILE" "$RCLONE_REMOTE"
    echo "✅ Off-site rclone upload completed."
  else
    echo "⚠️  RCLONE_REMOTE is set, but rclone is not installed. Skipping off-site sync."
  fi
elif [[ -n "${S3_BUCKET:-}" ]]; then
  if command -v aws >/dev/null 2>&1; then
    echo "☁️  Uploading backups off-site to s3://$S3_BUCKET/ ..."
    AWS_ARGS=()
    if [[ -n "${S3_ENDPOINT_URL:-}" ]]; then
      AWS_ARGS+=(--endpoint-url "$S3_ENDPOINT_URL")
    fi
    aws "${AWS_ARGS[@]}" s3 cp "$DB_BACKUP_FILE" "s3://${S3_BUCKET}/db_${TIMESTAMP}.sql.gz"
    aws "${AWS_ARGS[@]}" s3 cp "$UPLOADS_BACKUP_FILE" "s3://${S3_BUCKET}/uploads_${TIMESTAMP}.tar.gz"
    echo "✅ Off-site S3 upload completed."
  else
    echo "⚠️  S3_BUCKET is set, but aws CLI is not installed. Skipping off-site sync."
  fi
else
  echo "ℹ️  No RCLONE_REMOTE or S3_BUCKET configured; kept local backup only."
fi

echo "🎉 Backup completed successfully."

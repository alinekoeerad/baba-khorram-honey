#!/usr/bin/env bash
set -euo pipefail

# =====================================================================
# Production Restore Script (PostgreSQL + Uploads Volume)
# Usage:
#   ./deploy/restore.sh --db /var/backups/honey/db_20261231_030000.sql.gz \
#                       --uploads /var/backups/honey/uploads_20261231_030000.tar.gz \
#                       [--yes]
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

DB_FILE=""
UPLOADS_FILE=""
AUTO_CONFIRM="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --db)
      DB_FILE="${2:-}"
      shift 2
      ;;
    --uploads)
      UPLOADS_FILE="${2:-}"
      shift 2
      ;;
    --yes|-y)
      AUTO_CONFIRM="true"
      shift
      ;;
    *)
      echo "Unknown argument: $1"
      exit 1
      ;;
  esac
done

if [[ -z "$DB_FILE" && -z "$UPLOADS_FILE" ]]; then
  echo "Usage: $0 [--db <db.sql.gz>] [--uploads <uploads.tar.gz>] [--yes]"
  exit 1
fi

if [[ -n "$DB_FILE" && ! -f "$DB_FILE" ]]; then
  echo "❌ [ERROR] Database backup file not found: $DB_FILE"
  exit 1
fi

if [[ -n "$UPLOADS_FILE" && ! -f "$UPLOADS_FILE" ]]; then
  echo "❌ [ERROR] Uploads backup file not found: $UPLOADS_FILE"
  exit 1
fi

if [[ "$AUTO_CONFIRM" != "true" ]]; then
  echo "⚠️  WARNING: This will overwrite production data!"
  [[ -n "$DB_FILE" ]] && echo "  - Database ($POSTGRES_DB): $DB_FILE"
  [[ -n "$UPLOADS_FILE" ]] && echo "  - Uploads ($UPLOADS_VOLUME): $UPLOADS_FILE"
  read -r -p "Type 'RESTORE' to continue: " CONFIRM
  if [[ "$CONFIRM" != "RESTORE" ]]; then
    echo "Cancelled."
    exit 1
  fi
fi

if [[ -n "$DB_FILE" ]]; then
  echo "📡 Restoring PostgreSQL ($POSTGRES_DB)..."
  gunzip -c "$DB_FILE" | docker exec -i "$POSTGRES_CONTAINER" psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"
  echo "✅ Database restored."
fi

if [[ -n "$UPLOADS_FILE" ]]; then
  UPLOADS_DIR="$(cd "$(dirname "$UPLOADS_FILE")" && pwd)"
  UPLOADS_BASE="$(basename "$UPLOADS_FILE")"
  echo "📁 Restoring uploads volume ($UPLOADS_VOLUME)..."
  docker run --rm \
    -v "${UPLOADS_VOLUME}:/data" \
    -v "${UPLOADS_DIR}:/backup:ro" \
    alpine sh -c "rm -rf /data/* && tar xzf \"/backup/${UPLOADS_BASE}\" -C /data && chown -R 1001:1001 /data"
  echo "✅ Uploads volume restored with nextjs (1001:1001) ownership."
fi

echo "🎉 Restore completed successfully."

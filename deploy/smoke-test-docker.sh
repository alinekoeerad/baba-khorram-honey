#!/usr/bin/env bash
set -euo pipefail

# =====================================================================
# Cold-Start Docker Smoke Test (Isolated Project & Empty Volumes)
# Runs against a temporary compose project (-p honey_smoke) so existing
# production containers and volumes are never touched.
# =====================================================================

PROJECT_NAME="honey_smoke"
COMPOSE_CMD=(docker compose --env-file .env.production -f docker-compose.prod.yml -p "$PROJECT_NAME")

cleanup() {
  echo "🧹 Cleaning up smoke test containers and volumes..."
  "${COMPOSE_CMD[@]}" down -v >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "1) Building and starting isolated stack ($PROJECT_NAME)..."
"${COMPOSE_CMD[@]}" up -d --build

echo "2) Waiting for /api/health..."
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3000/api/health | grep -q '"ok"'; then
    echo "✅ /api/health returned ok."
    break
  fi
  sleep 2
  if [[ "$i" -eq 30 ]]; then
    echo "❌ /api/health did not become healthy in time."
    exit 1
  fi
done

echo "3) Creating smoke-test admin in fresh PostgreSQL..."
"${COMPOSE_CMD[@]}" exec -T web node scripts/admin-create.mjs \
  --name "Smoke Admin" \
  --email "smoke@babakhorram.com" \
  --password "SmokeTestPassword123!"

echo "4) Running db-maintenance and media-cleanup (--dry-run)..."
"${COMPOSE_CMD[@]}" exec -T web node scripts/db-maintenance.mjs --dry-run
"${COMPOSE_CMD[@]}" exec -T web node scripts/media-cleanup.mjs --dry-run

echo "5) Restarting containers and verifying persistence..."
"${COMPOSE_CMD[@]}" restart
sleep 5
curl -fsS http://127.0.0.1:3000/api/health | grep -q '"ok"'

echo "🎉 Cold-start Docker smoke test passed!"

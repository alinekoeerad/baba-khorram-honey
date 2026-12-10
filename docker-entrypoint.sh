#!/bin/sh
set -e

# Export NODE_PATH so global prisma modules (like 'prisma/config') can be resolved
export NODE_PATH="$(npm root -g):/app/node_modules:${NODE_PATH:-}"

echo "==============================================================="
echo "🍯 Persian Honey Website — Production Container Boot"
echo "==============================================================="

# 1. Wait for PostgreSQL and apply versioned Prisma migrations
echo "📡 Applying PostgreSQL migrations with Prisma (prisma migrate deploy)..."
MAX_RETRIES=15
COUNT=0

until prisma migrate deploy; do
  COUNT=$((COUNT+1))
  if [ $COUNT -ge $MAX_RETRIES ]; then
    echo "❌ [ERROR] Could not connect to PostgreSQL after $MAX_RETRIES attempts. Exiting."
    exit 1
  fi
  echo "⏳ PostgreSQL not ready yet. Retrying in 2 seconds ($COUNT/$MAX_RETRIES)..."
  sleep 2
done

echo "✅ Database schema synchronized successfully."

# 2. Run idempotent database seeding only when explicitly enabled
if [ "$RUN_SEED_ON_BOOT" = "true" ]; then
  echo "🌱 Running idempotent database seed (Users, Products, Recipes, FAQs, Magazine, Settings)..."
  node scripts/seed-db.mjs
else
  echo "⏭️  Skipping database seed on boot (set RUN_SEED_ON_BOOT=true to enable)."
fi

# 3. Synchronize initial seed uploads to persistent volume if mounted
if [ -d "/app/public/uploads" ] && [ -d "/app/uploads" ]; then
  echo "📁 Synchronizing seeded uploads into persistent volume..."
  cp -rn /app/public/uploads/* /app/uploads/ 2>/dev/null || true
fi

echo "🚀 Starting Next.js application server on port ${PORT:-3000}..."
exec node server.js

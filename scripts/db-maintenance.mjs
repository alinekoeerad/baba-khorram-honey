#!/usr/bin/env node

/**
 * Database Maintenance Script (PostgreSQL via Prisma)
 * Usage:
 *   node scripts/db-maintenance.mjs [--dry-run]
 * Purges expired rows from:
 *   - order_share_links (expiresAt < now)
 *   - sessions (expiresAt < now)
 */

import { createCliPrisma } from './lib/prisma-cli.mjs';

const isDryRun = process.argv.includes('--dry-run');

async function main() {
  const now = new Date();
  const { prisma, close } = createCliPrisma();

  try {
    if (isDryRun) {
      const [expiredLinksCount, expiredSessionsCount] = await Promise.all([
        prisma.orderShareLink.count({ where: { expiresAt: { lt: now } } }),
        prisma.session.count({ where: { expiresAt: { lt: now } } }),
      ]);

      console.log(`[DB Maintenance DRY-RUN] At ${now.toISOString()}:`);
      console.log(`  - Expired order_share_links: ${expiredLinksCount}`);
      console.log(`  - Expired sessions: ${expiredSessionsCount}`);
      return;
    }

    const [deletedLinks, deletedSessions] = await Promise.all([
      prisma.orderShareLink.deleteMany({ where: { expiresAt: { lt: now } } }),
      prisma.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    ]);

    console.log(`[DB Maintenance] Completed at ${now.toISOString()}:`);
    console.log(`  - Deleted expired order_share_links: ${deletedLinks.count}`);
    console.log(`  - Deleted expired sessions: ${deletedSessions.count}`);
  } finally {
    await close();
  }
}

main().catch((err) => {
  console.error('[DB Maintenance Error]', err);
  process.exit(1);
});

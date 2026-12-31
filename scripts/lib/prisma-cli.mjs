import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * Loads .env and .env.local into process.env if present.
 */
export function loadCliEnv(cwd = process.cwd()) {
  const envFiles = ['.env', '.env.local'];
  for (const rel of envFiles) {
    const filePath = path.resolve(cwd, rel);
    if (!fs.existsSync(filePath)) continue;
    try {
      if (typeof process.loadEnvFile === 'function') {
        process.loadEnvFile(filePath);
        continue;
      }
    } catch {
      // Fallback to manual parsing below
    }
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  }
}

/**
 * Creates a PrismaClient connected to PostgreSQL via @prisma/adapter-pg.
 */
export function createCliPrisma() {
  loadCliEnv();
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required.');
  }

  const adapter = new PrismaPg({
    connectionString,
    max: 5,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 5_000,
  });
  const prisma = new PrismaClient({ adapter });

  return {
    prisma,
    close: async () => {
      await prisma.$disconnect().catch(() => {});
    },
  };
}

/**
 * Scrypt password hashing matching src/server/auth/password.ts fallback.
 */
export function hashWithScryptForCli(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 });
  return `$scrypt$${salt}$${derivedKey.toString('hex')}`;
}

/**
 * Hashes a password using Argon2id (@node-rs/argon2) with scrypt fallback,
 * matching src/server/auth/password.ts exactly.
 */
export async function hashPasswordForCli(password) {
  try {
    const mod = await import('@node-rs/argon2');
    const argon = mod.default || mod;
    if (argon && typeof argon.hash === 'function') {
      return await argon.hash(password, {
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4,
      });
    }
  } catch {
    // Fallback to scrypt if native argon2 fails or is unavailable
  }

  return hashWithScryptForCli(password);
}

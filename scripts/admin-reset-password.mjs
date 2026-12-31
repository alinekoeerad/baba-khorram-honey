#!/usr/bin/env node

/**
 * CLI Tool: Reset Admin Password (PostgreSQL via Prisma)
 * Usage:
 *   node scripts/admin-reset-password.mjs --email "admin@example.com" --password "NewSecret123"
 * Or interactive mode:
 *   pnpm admin:reset-password
 */

import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createCliPrisma, hashPasswordForCli } from './lib/prisma-cli.mjs';

export { hashPasswordForCli };

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--email' && args[i + 1]) {
      options.email = args[++i];
    } else if (args[i] === '--password' && args[i + 1]) {
      options.password = args[++i];
    }
  }
  return options;
}

function prompt(query) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) =>
    rl.question(query, (ans) => {
      rl.close();
      resolve(ans.trim());
    })
  );
}

async function main() {
  const args = parseArgs();

  let email = args.email;
  let password = args.password;

  if (!email || !password) {
    console.log('\n--- بازنشانی رمز عبور مدیر (Admin Password Reset) ---');
    if (!email) email = await prompt('نشانی ایمیل مدیر: ');
    if (!password) password = await prompt('رمز عبور جدید: ');
  }

  email = email?.trim().toLowerCase();

  if (!email || !email.includes('@')) {
    console.error('❌ خطا: نشانی ایمیل معتبر الزامی است.');
    process.exit(1);
  }

  if (!password || password.length < 8 || password.length > 128) {
    console.error('❌ خطا: رمز عبور جدید باید بین ۸ تا ۱۲۸ نویسه باشد.');
    process.exit(1);
  }

  const { prisma, close } = createCliPrisma();

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      console.error(`❌ خطا: کاربری با ایمیل ${email} یافت نشد.`);
      process.exit(1);
    }

    const hashedPassword = await hashPasswordForCli(password);

    const invalidatedCount = await prisma.$transaction(async (tx) => {
      const existingAccount = await tx.account.findFirst({
        where: { userId: user.id, providerId: 'credential' },
      });

      if (existingAccount) {
        await tx.account.update({
          where: { id: existingAccount.id },
          data: { password: hashedPassword },
        });
      } else {
        await tx.account.create({
          data: {
            userId: user.id,
            accountId: user.id,
            providerId: 'credential',
            password: hashedPassword,
          },
        });
      }

      const deletedSessions = await tx.session.deleteMany({
        where: { userId: user.id },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: 'PASSWORD_RESET',
          entityType: 'User',
          entityId: user.id,
          summary: `Password reset via CLI for user «${user.name || user.email}» (${deletedSessions.count} sessions invalidated)`,
          ip: '127.0.0.1',
          userAgent: 'CLI/admin-reset-password',
        },
      });

      return deletedSessions.count;
    });

    console.log('\n----------------------------------------------------');
    console.log('✓ رمز عبور کاربر مدیر با موفقیت تغییر کرد.');
    console.log(`  کاربر: ${user.name || user.email} (${user.email})`);
    console.log(`  تعداد نشست‌های فعال باطل‌شده: ${invalidatedCount}`);
    console.log('----------------------------------------------------');
  } finally {
    await close();
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}

#!/usr/bin/env node

/**
 * CLI Tool: Create Admin User (PostgreSQL via Prisma)
 * Usage:
 *   node scripts/admin-create.mjs --name "نام مدیر" --email "admin@example.com" --password "Secret123"
 * Or interactive mode:
 *   pnpm admin:create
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
    if (args[i] === '--name' && args[i + 1]) {
      options.name = args[++i];
    } else if (args[i] === '--email' && args[i + 1]) {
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

  let name = args.name;
  let email = args.email;
  let password = args.password;

  if (!email || !password) {
    console.log('\n--- ایجاد کاربر مدیر جدید (Admin User Creation) ---');
    if (!name) name = await prompt('نام و نام خانوادگی مدیر: ');
    if (!email) email = await prompt('نشانی ایمیل مدیر: ');
    if (!password) password = await prompt('رمز عبور: ');
  }

  name = name?.trim() || 'مدیر سیستم';
  email = email?.trim().toLowerCase();

  if (!email || !email.includes('@')) {
    console.error('❌ خطا: نشانی ایمیل معتبر الزامی است.');
    process.exit(1);
  }

  if (!password || password.length < 8 || password.length > 128) {
    console.error('❌ خطا: رمز عبور باید بین ۸ تا ۱۲۸ نویسه باشد.');
    process.exit(1);
  }

  const { prisma, close } = createCliPrisma();

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.error(`❌ خطا: کاربری با ایمیل ${email} قبلاً ثبت شده است.`);
      process.exit(1);
    }

    const hashedPassword = await hashPasswordForCli(password);

    await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name,
          email,
          emailVerified: true,
          role: 'ADMIN',
          isActive: true,
        },
      });

      await tx.account.create({
        data: {
          userId: createdUser.id,
          accountId: createdUser.id,
          providerId: 'credential',
          password: hashedPassword,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: createdUser.id,
          action: 'USER_CREATE',
          entityType: 'User',
          entityId: createdUser.id,
          summary: `Admin user «${name}» (${email}) created via CLI`,
          ip: '127.0.0.1',
          userAgent: 'CLI/admin-create',
        },
      });
    });

    console.log('\n----------------------------------------------------');
    console.log('✓ کاربر مدیر با موفقیت در پایگاه داده ایجاد شد.');
    console.log(`  نام:   ${name}`);
    console.log(`  ایمیل: ${email}`);
    console.log('  نقش:   ADMIN');
    console.log('  وضعیت: فعال (Active)');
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

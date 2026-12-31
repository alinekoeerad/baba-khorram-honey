import { describe, it, expect } from 'vitest';
import { verifyPassword } from '@/server/auth/password';
import { hashPasswordForCli as hashCreateCli } from '../../scripts/admin-create.mjs';
import { hashPasswordForCli as hashResetCli } from '../../scripts/admin-reset-password.mjs';
import { hashWithScryptForCli } from '../../scripts/lib/prisma-cli.mjs';

describe('Admin CLI Password Hash Compatibility', () => {
  it('verifies admin-create CLI hash with server verifyPassword', async () => {
    const password = 'ProdAdminPass!2026';
    const hash = await hashCreateCli(password);

    expect(await verifyPassword(password, hash)).toBe(true);
    expect(await verifyPassword('WrongPass!2026', hash)).toBe(false);
  });

  it('verifies admin-reset-password CLI hash with server verifyPassword', async () => {
    const password = 'ResetAdminPass!2026';
    const hash = await hashResetCli(password);

    expect(await verifyPassword(password, hash)).toBe(true);
    expect(await verifyPassword('WrongPass!2026', hash)).toBe(false);
  });

  it('verifies scrypt fallback CLI hash with server verifyPassword', async () => {
    const password = 'ScryptFallbackPass!2026';
    const hash = hashWithScryptForCli(password);

    expect(hash.startsWith('$scrypt$')).toBe(true);
    expect(await verifyPassword(password, hash)).toBe(true);
    expect(await verifyPassword('WrongPass!2026', hash)).toBe(false);
  });
});

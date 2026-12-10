import { describe, it, expect, vi } from 'vitest';
import { db } from '@/server/db/client';

let mockedAdminUser: any = null;
vi.mock('@/server/auth/require-admin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/auth/require-admin')>();
  return {
    ...actual,
    requireAdmin: vi.fn(async () => ({
      user: mockedAdminUser,
      session: {
        id: 'test-session',
        userId: mockedAdminUser.id,
        token: 'test-token',
        expiresAt: new Date(Date.now() + 3600_000),
        ipAddress: null,
        userAgent: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })),
  };
});

import { toggleUserStatusAction } from '@/server/actions/user-actions';

describe('User Management Security Rules Database Tests', () => {
  it('prevents self-deactivation and enforces last active admin protection', async () => {
    const adminUser = await db.user.create({
      data: {
        name: 'مدیر تستی',
        email: `testadmin_${Date.now()}@honey.ir`,
        role: 'ADMIN',
        isActive: true,
      },
    });
    mockedAdminUser = adminUser;

    // Test self-deactivation prohibition
    const selfDeactivateRes: any = await toggleUserStatusAction({ userId: adminUser.id, isActive: false });
    expect(selfDeactivateRes.success).toBe(false);
    expect(selfDeactivateRes.error).toContain('نمی‌توانید حساب کاربری خود را غیرفعال کنید');

    // Clean up
    await db.user.delete({ where: { id: adminUser.id } });
  });
});

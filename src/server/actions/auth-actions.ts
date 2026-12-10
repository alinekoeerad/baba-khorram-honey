/**
 * Authentication Server Actions (Phase 2, Task 2 & Phase 5, Task A)
 * Admin login and logout actions with sliding-window rate limiting,
 * exponential backoff, anti-enumeration generic error responses,
 * and robust multi-key session cookie persistence.
 */

'use server';

import crypto from 'crypto';
import { z } from 'zod';
import { cookies, headers } from 'next/headers';
import { db } from '@/server/db/client';
import { hashPassword, verifyPassword } from '@/server/auth/password';
import {
  checkRateLimit,
  isRateLimitLocked,
  recordLoginFailure,
  resetRateLimit,
  getGenericAuthError,
  getClientIpFromHeaders,
} from '@/lib/rate-limit';
import { recordAuditLog } from '@/server/services/audit-log-service';
import { normalizeDigits } from '@/lib/domain-utils';

const adminLoginSchema = z.object({
  email: z.string().trim().min(1).max(254).email(),
  password: z.string().min(1).max(128),
});

let dummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword('__dummy_timing_guard_secret__');
  }
  return dummyHashPromise;
}

export async function adminLoginAction(data: { email: string; password: string }) {
  const normalizedEmail = normalizeDigits((data?.email || '').trim().toLowerCase());
  const parsed = adminLoginSchema.safeParse({
    email: normalizedEmail,
    password: data?.password,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: getGenericAuthError(),
    };
  }

  const { password } = parsed.data;

  let ip = '127.0.0.1';
  let userAgent = '';
  try {
    const headerList = await headers();
    ip = getClientIpFromHeaders(headerList);
    userAgent = headerList.get('user-agent') || '';
  } catch {}

  const ipRateLimitKey = `login:ip:${ip}`;
  const ipRateLimitCheck = checkRateLimit(ipRateLimitKey, {
    windowMs: 15 * 60 * 1000,
    maxAttempts: 20,
  });

  if (!ipRateLimitCheck.success) {
    return {
      success: false,
      error: getGenericAuthError(ipRateLimitCheck.retryAfterSec),
    };
  }

  const rateLimitKey = `login:${ip}:${normalizedEmail}`;
  const emailRateLimitKey = `login:email:${normalizedEmail}`;
  const ipEmailLock = isRateLimitLocked(rateLimitKey);
  const emailLock = isRateLimitLocked(emailRateLimitKey);

  if (ipEmailLock.locked || emailLock.locked) {
    return {
      success: false,
      error: getGenericAuthError(Math.max(ipEmailLock.retryAfterSec, emailLock.retryAfterSec)),
    };
  }

  const user = await db.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user || !user.isActive || user.role !== 'ADMIN') {
    await verifyPassword(password, await getDummyHash());
    const r1 = recordLoginFailure(rateLimitKey);
    const r2 = recordLoginFailure(emailRateLimitKey);
    await recordAuditLog({
      action: 'LOGIN_FAILURE',
      entityType: 'User',
      summary: `Failed login attempt for email: ${normalizedEmail}`,
      ip,
      userAgent,
    });
    return {
      success: false,
      error: getGenericAuthError(Math.max(r1.retryAfterSec, r2.retryAfterSec)),
    };
  }

  const account = await db.account.findFirst({
    where: { userId: user.id, providerId: 'credential' },
  });

  if (!account || !account.password) {
    await verifyPassword(password, await getDummyHash());
    const r1 = recordLoginFailure(rateLimitKey);
    const r2 = recordLoginFailure(emailRateLimitKey);
    return {
      success: false,
      error: getGenericAuthError(Math.max(r1.retryAfterSec, r2.retryAfterSec)),
    };
  }

  const isValidPassword = await verifyPassword(password, account.password);
  if (!isValidPassword) {
    const r1 = recordLoginFailure(rateLimitKey);
    const r2 = recordLoginFailure(emailRateLimitKey);
    await recordAuditLog({
      userId: user.id,
      action: 'LOGIN_FAILURE',
      entityType: 'User',
      entityId: user.id,
      summary: `Invalid password attempt for admin: ${user.email}`,
      ip,
      userAgent,
    });
    return {
      success: false,
      error: getGenericAuthError(Math.max(r1.retryAfterSec, r2.retryAfterSec)),
    };
  }

  // Credentials valid: reset rate limiters
  resetRateLimit(rateLimitKey);
  resetRateLimit(emailRateLimitKey);
  resetRateLimit(ipRateLimitKey);

  const sessionToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await db.session.create({
    data: {
      userId: user.id,
      token: sessionToken,
      expiresAt: expiresAt.toISOString(),
      ipAddress: ip,
      userAgent,
    },
  });

  await db.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  }).catch(() => {});

  // Set HttpOnly, SameSite=Lax cookies (both keys for absolute compatibility)
  const cookieStore = await cookies();
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  };

  cookieStore.set('better-auth.session_token', sessionToken, cookieOptions);
  cookieStore.set('honey.session_token', sessionToken, cookieOptions);

  await recordAuditLog({
    userId: user.id,
    action: 'LOGIN_SUCCESS',
    entityType: 'User',
    entityId: user.id,
    summary: `Admin «${user.name || user.email}» signed in successfully`,
    ip,
    userAgent,
  });

  return { success: true };
}

export async function adminLogoutAction() {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get('honey.session_token')?.value ||
      cookieStore.get('better-auth.session_token')?.value ||
      cookieStore.get('session_token')?.value;

    if (token && db.session) {
      await db.session.delete({ where: { token } }).catch(() => {});
    }

    const cookieOptions = {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      maxAge: 0,
    };

    cookieStore.set('honey.session_token', '', cookieOptions);
    cookieStore.set('better-auth.session_token', '', cookieOptions);
    cookieStore.set('session_token', '', cookieOptions);

    cookieStore.delete('honey.session_token');
    cookieStore.delete('better-auth.session_token');
    cookieStore.delete('session_token');

    return { success: true };
  } catch (error) {
    console.error('Logout error:', error);
    return { success: true };
  }
}

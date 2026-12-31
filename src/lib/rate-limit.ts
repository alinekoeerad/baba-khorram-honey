/**
 * Reusable Rate Limiter & Login Exponential Backoff (Phase 2)
 * In-memory sliding-window limiter designed for login and public endpoints.
 * Includes backoff calculator to throttle brute-force attacks without permanent lockouts.
 */

interface RateLimitRecord {
  attempts: number;
  firstAttemptAt: number;
  lastAttemptAt: number;
  lockedUntil: number | null;
}

const memoryStore = new Map<string, RateLimitRecord>();
const MAX_STORE_SIZE = 10_000;
const ENTRY_TTL_MS = 60 * 60 * 1000;

function pruneMemoryStore(now: number): void {
  for (const [key, record] of memoryStore.entries()) {
    const isLocked = Boolean(record.lockedUntil && record.lockedUntil > now);
    if (!isLocked && now - record.lastAttemptAt > ENTRY_TTL_MS) {
      memoryStore.delete(key);
    }
  }
  while (memoryStore.size >= MAX_STORE_SIZE) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey === undefined) break;
    memoryStore.delete(oldestKey);
  }
}

// Periodic garbage collection for expired entries (every 10 minutes)
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    pruneMemoryStore(Date.now());
  }, 10 * 60 * 1000).unref?.();
}

/**
 * Extracts client IP strictly from the configured trusted reverse-proxy / CDN provider
 * so attackers cannot spoof headers like CF-Connecting-IP when not behind Cloudflare.
 * Supported providers: 'nginx' (default), 'cloudflare', 'arvan'.
 */
export function getClientIpFromHeaders(
  headerList: { get(name: string): string | null },
  providerOverride?: string
): string {
  const provider = (providerOverride || process.env.TRUSTED_PROXY_PROVIDER || 'nginx')
    .trim()
    .toLowerCase();

  if (provider === 'cloudflare') {
    const cfIp = headerList.get('cf-connecting-ip')?.trim();
    if (cfIp) return cfIp;
    const realIp = headerList.get('x-real-ip')?.trim();
    if (realIp) return realIp;
    return '127.0.0.1';
  }

  if (provider === 'arvan') {
    const arIp = headerList.get('ar-real-ip')?.trim();
    if (arIp) return arIp;
    const realIp = headerList.get('x-real-ip')?.trim();
    if (realIp) return realIp;
    return '127.0.0.1';
  }

  // Default ('nginx'): ignore spoofable CDN headers (cf-connecting-ip, ar-real-ip)
  const realIp = headerList.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = headerList.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || '127.0.0.1';
}

export interface RateLimitOptions {
  windowMs: number;
  maxAttempts: number;
}

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetTime: number;
  retryAfterSec: number;
  attempts: number;
}

/**
 * Checks and increments rate limit counter for a specific key.
 */
export function checkRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const record = memoryStore.get(key);

  // If locked by exponential backoff
  if (record?.lockedUntil && record.lockedUntil > now) {
    const retryAfterSec = Math.ceil((record.lockedUntil - now) / 1000);
    return {
      success: false,
      remaining: 0,
      resetTime: record.lockedUntil,
      retryAfterSec,
      attempts: record.attempts,
    };
  }

  // If entry doesn't exist or window expired
  if (!record || now - record.firstAttemptAt > options.windowMs) {
    if (!record && memoryStore.size >= MAX_STORE_SIZE) {
      pruneMemoryStore(now);
    }
    memoryStore.set(key, {
      attempts: 1,
      firstAttemptAt: now,
      lastAttemptAt: now,
      lockedUntil: null,
    });
    return {
      success: true,
      remaining: options.maxAttempts - 1,
      resetTime: now + options.windowMs,
      retryAfterSec: 0,
      attempts: 1,
    };
  }

  // Increment within window
  record.attempts += 1;
  record.lastAttemptAt = now;

  if (record.attempts > options.maxAttempts) {
    const retryAfterSec = Math.ceil((record.firstAttemptAt + options.windowMs - now) / 1000);
    return {
      success: false,
      remaining: 0,
      resetTime: record.firstAttemptAt + options.windowMs,
      retryAfterSec: Math.max(1, retryAfterSec),
      attempts: record.attempts,
    };
  }

  return {
    success: true,
    remaining: options.maxAttempts - record.attempts,
    resetTime: record.firstAttemptAt + options.windowMs,
    retryAfterSec: 0,
    attempts: record.attempts,
  };
}

/**
 * Calculates exponential backoff after failed login attempts.
 * 1-3 failures: 0s
 * 4 failures: 5s
 * 5 failures: 15s
 * 6 failures: 60s
 * 7+ failures: 300s (5 minutes)
 */
export function recordLoginFailure(key: string): { attempts: number; retryAfterSec: number } {
  const now = Date.now();
  let record = memoryStore.get(key);

  if (!record || now - record.lastAttemptAt > ENTRY_TTL_MS) {
    if (!record && memoryStore.size >= MAX_STORE_SIZE) {
      pruneMemoryStore(now);
    }
    record = {
      attempts: 1,
      firstAttemptAt: now,
      lastAttemptAt: now,
      lockedUntil: null,
    };
    memoryStore.set(key, record);
    return { attempts: 1, retryAfterSec: 0 };
  }

  record.attempts += 1;
  record.lastAttemptAt = now;

  let backoffSec = 0;
  if (record.attempts === 4) {
    backoffSec = 5;
  } else if (record.attempts === 5) {
    backoffSec = 15;
  } else if (record.attempts === 6) {
    backoffSec = 60;
  } else if (record.attempts >= 7) {
    backoffSec = 300;
  }

  if (backoffSec > 0) {
    record.lockedUntil = now + backoffSec * 1000;
  }

  return { attempts: record.attempts, retryAfterSec: backoffSec };
}

/**
 * Checks whether a key is currently in an active exponential-backoff lockout
 * without incrementing its attempt counter.
 */
export function isRateLimitLocked(key: string): { locked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const record = memoryStore.get(key);
  if (record?.lockedUntil && record.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((record.lockedUntil - now) / 1000)),
    };
  }
  return { locked: false, retryAfterSec: 0 };
}

/**
 * Resets rate limit for a key upon successful action.
 */
export function resetRateLimit(key: string): void {
  memoryStore.delete(key);
}

/**
 * Generic login error message preventing user enumeration.
 */
function toPersianDigits(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => String.fromCharCode(d.charCodeAt(0) + 1728));
}

export function getGenericAuthError(retryAfterSec: number = 0): string {
  if (retryAfterSec > 0) {
    const pNum = toPersianDigits(retryAfterSec);
    return `تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً ${pNum} ثانیه دیگر دوباره امتحان کنید.`;
  }
  return 'ایمیل یا رمز عبور اشتباه است.';
}

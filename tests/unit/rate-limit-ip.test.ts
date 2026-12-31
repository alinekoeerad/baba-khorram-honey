import { describe, it, expect, afterEach } from 'vitest';
import { getClientIpFromHeaders } from '@/lib/rate-limit';

function makeHeaders(map: Record<string, string>) {
  const normalized = new Map<string, string>();
  for (const [k, v] of Object.entries(map)) {
    normalized.set(k.toLowerCase(), v);
  }
  return {
    get(name: string) {
      return normalized.get(name.toLowerCase()) ?? null;
    },
  };
}

describe('getClientIpFromHeaders (Anti-Spoofing)', () => {
  const originalProvider = process.env.TRUSTED_PROXY_PROVIDER;

  afterEach(() => {
    if (originalProvider === undefined) {
      delete process.env.TRUSTED_PROXY_PROVIDER;
    } else {
      process.env.TRUSTED_PROXY_PROVIDER = originalProvider;
    }
  });

  it('ignores spoofed cf-connecting-ip and ar-real-ip in default nginx mode', () => {
    delete process.env.TRUSTED_PROXY_PROVIDER;
    const headers = makeHeaders({
      'cf-connecting-ip': '1.2.3.4',
      'ar-real-ip': '5.6.7.8',
      'x-real-ip': '198.51.100.42',
      'x-forwarded-for': '203.0.113.9, 198.51.100.42',
    });

    expect(getClientIpFromHeaders(headers)).toBe('198.51.100.42');
  });

  it('falls back to x-forwarded-for in nginx mode when x-real-ip is absent', () => {
    const headers = makeHeaders({
      'cf-connecting-ip': '1.2.3.4',
      'x-forwarded-for': '203.0.113.9, 10.0.0.1',
    });

    expect(getClientIpFromHeaders(headers, 'nginx')).toBe('203.0.113.9');
  });

  it('reads cf-connecting-ip only when provider is cloudflare', () => {
    process.env.TRUSTED_PROXY_PROVIDER = 'cloudflare';
    const headers = makeHeaders({
      'cf-connecting-ip': '192.0.2.55',
      'x-real-ip': '10.0.0.2',
    });

    expect(getClientIpFromHeaders(headers)).toBe('192.0.2.55');
  });

  it('reads ar-real-ip and ignores spoofed cf-connecting-ip when provider is arvan', () => {
    const headers = makeHeaders({
      'cf-connecting-ip': '1.2.3.4',
      'ar-real-ip': '198.51.100.77',
      'x-real-ip': '10.0.0.3',
    });

    expect(getClientIpFromHeaders(headers, 'arvan')).toBe('198.51.100.77');
  });

  it('returns 127.0.0.1 when no trusted headers are present', () => {
    const headers = makeHeaders({});
    expect(getClientIpFromHeaders(headers, 'nginx')).toBe('127.0.0.1');
  });
});

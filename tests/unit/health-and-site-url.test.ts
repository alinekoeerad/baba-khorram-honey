import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getSiteUrl, toAbsoluteUrl } from '@/lib/site-url';
import { db } from '@/server/db/client';
import { GET as healthGet } from '@/app/api/health/route';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

describe('getSiteUrl', () => {
  const origSiteUrl = process.env.SITE_URL;
  const origPublicSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  afterEach(() => {
    process.env.SITE_URL = origSiteUrl;
    process.env.NEXT_PUBLIC_SITE_URL = origPublicSiteUrl;
  });

  it('prefers SITE_URL over NEXT_PUBLIC_SITE_URL and strips trailing slashes', () => {
    process.env.SITE_URL = 'https://staging.babakhorram.com///';
    process.env.NEXT_PUBLIC_SITE_URL = 'https://other.example.com/';
    expect(getSiteUrl()).toBe('https://staging.babakhorram.com');
  });

  it('falls back to NEXT_PUBLIC_SITE_URL when SITE_URL is unset', () => {
    delete process.env.SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = 'https://shop.babakhorram.com/';
    expect(getSiteUrl()).toBe('https://shop.babakhorram.com');
  });

  it('falls back to default canonical domain when both are unset', () => {
    delete process.env.SITE_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(getSiteUrl()).toBe('https://babakhorram.com');
  });

  it('resolves relative and absolute URLs via toAbsoluteUrl', () => {
    expect(toAbsoluteUrl('/images/logo.webp', 'https://babakhorram.com')).toBe(
      'https://babakhorram.com/images/logo.webp'
    );
    expect(toAbsoluteUrl('https://cdn.example.com/a.webp', 'https://babakhorram.com')).toBe(
      'https://cdn.example.com/a.webp'
    );
  });
});

describe('robots & sitemap', () => {
  it('robots disallows /admin/, /bk-portal/, /api/, /o/, and /styleguide', () => {
    const res = robots();
    const rule = Array.isArray(res.rules) ? res.rules[0] : res.rules;
    expect(rule.disallow).toEqual(['/admin/', '/bk-portal/', '/api/', '/o/', '/styleguide']);
  });

  it('sitemap includes /about and omits fake lastModified on static routes', async () => {
    const entries = await sitemap();
    const aboutEntry = entries.find((e) => e.url.endsWith('/about'));
    expect(aboutEntry).toBeDefined();
    expect(aboutEntry?.lastModified).toBeUndefined();
  });
});

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 200 ok when DB responds', async () => {
    (db as any).$queryRaw = vi.fn().mockResolvedValueOnce([{ '?column?': 1 }]);
    const res = await healthGet();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('returns 503 error without leaking internal error details when DB fails', async () => {
    (db as any).$queryRaw = vi.fn().mockRejectedValueOnce(new Error('secret-db-password-leak'));
    const res = await healthGet();
    expect(res.status).toBe(503);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = await res.json();
    expect(body).toEqual({ status: 'error' });
    expect(JSON.stringify(body)).not.toContain('secret-db-password-leak');
  });
});

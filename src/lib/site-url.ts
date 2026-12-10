export const DEFAULT_OG_IMAGE_PATH = '/images/logo-square.webp';

/**
 * Returns the canonical site URL with trailing slashes stripped.
 * Reads SITE_URL first (runtime server env), then NEXT_PUBLIC_SITE_URL,
 * falling back to https://babakhorram.com.
 */
export function getSiteUrl(): string {
  const raw =
    process.env.SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    'https://babakhorram.com';
  return raw.replace(/\/+$/, '');
}

/**
 * Resolves a relative path or absolute URL to an absolute URL using getSiteUrl().
 */
export function toAbsoluteUrl(pathOrUrl: string, siteUrl = getSiteUrl()): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${siteUrl}${normalizedPath}`;
}

/**
 * Isomorphic Media URL & Fallback Normalization Utilities
 * Prevents `/uploads//...`, `/uploads/uploads/...`, and `/uploads/undefined` URLs.
 */

export const DEFAULT_PRODUCT_IMAGE = '/images/honey-jar.jpg';
export const DEFAULT_RECIPE_IMAGE = '/images/recipe-1.jpg';

/**
 * Normalizes a storageKey or relative media path into a clean `/uploads/...` or `/images/...` URL.
 */
export function normalizeStorageKeyUrl(storageKey?: string | null): string | null {
  if (!storageKey || typeof storageKey !== 'string') return null;
  const trimmed = storageKey.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  // Strip leading slashes to inspect prefix cleanly
  const withoutLeadingSlash = trimmed.replace(/^\/+/, '');
  if (!withoutLeadingSlash || withoutLeadingSlash === 'undefined' || withoutLeadingSlash === 'null') {
    return null;
  }

  if (withoutLeadingSlash.startsWith('images/')) {
    return `/${withoutLeadingSlash}`;
  }

  // Strip any repeated `uploads/` prefix
  const cleanKey = withoutLeadingSlash.replace(/^(?:uploads\/)+/i, '');
  if (!cleanKey || cleanKey === 'undefined' || cleanKey === 'null') {
    return null;
  }

  return `/uploads/${cleanKey}`;
}

/**
 * Resolves a clean display URL from a MediaAsset object, string, or fallback.
 */
export function resolveAssetUrl(asset: any, fallbackUrl?: string | null): string | null {
  if (typeof asset === 'string') {
    return normalizeStorageKeyUrl(asset) || fallbackUrl || null;
  }

  if (asset && typeof asset === 'object') {
    if (typeof asset.url === 'string' && asset.url.trim()) {
      const normalized = normalizeStorageKeyUrl(asset.url);
      if (normalized) return normalized;
    }
    if (typeof asset.storageKey === 'string' && asset.storageKey.trim()) {
      const normalized = normalizeStorageKeyUrl(asset.storageKey);
      if (normalized) return normalized;
    }
  }

  return fallbackUrl || null;
}

/**
 * Normalizes a mainImage + imageUrl pair for Product or Recipe detail views
 * so Admin Preview and Public pages behave identically.
 */
export function normalizeEntityMediaForView<T extends Record<string, any>>(
  entity: T,
  _kind: 'product' | 'recipe',
  resolvedFallbackUrl?: string | null
): T {
  const effectiveUrl =
    resolveAssetUrl(entity.mainImage) ||
    normalizeStorageKeyUrl((entity as any).imageUrl) ||
    normalizeStorageKeyUrl((entity as any).image) ||
    resolvedFallbackUrl ||
    null;

  if (!effectiveUrl) {
    return {
      ...entity,
      mainImage: null,
      imageUrl: null,
    };
  }

  const normalizedMainImage =
    entity.mainImage && typeof entity.mainImage === 'object'
      ? {
          ...entity.mainImage,
          url: resolveAssetUrl(entity.mainImage, effectiveUrl) || effectiveUrl,
        }
      : {
          url: effectiveUrl,
          width: 800,
          height: 600,
          blurDataUrl: null,
          alt: entity.nameFa || 'عسل باباخُرم',
        };

  return {
    ...entity,
    mainImage: normalizedMainImage,
    imageUrl: effectiveUrl,
  };
}

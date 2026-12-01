import { describe, it, expect } from 'vitest';
import {
  normalizeStorageKeyUrl,
  resolveAssetUrl,
  normalizeEntityMediaForView,
  DEFAULT_PRODUCT_IMAGE,
  DEFAULT_RECIPE_IMAGE,
} from '@/lib/media-url';

describe('Media URL & Fallback Normalization', () => {
  it('normalizes storage keys without producing double slashes or /uploads/uploads/', () => {
    expect(normalizeStorageKeyUrl('photo.webp')).toBe('/uploads/photo.webp');
    expect(normalizeStorageKeyUrl('/uploads/photo.webp')).toBe('/uploads/photo.webp');
    expect(normalizeStorageKeyUrl('uploads/uploads/recipes/test.webp')).toBe('/uploads/recipes/test.webp');
    expect(normalizeStorageKeyUrl('//uploads/recipes/test.webp')).toBe('/uploads/recipes/test.webp');
    expect(normalizeStorageKeyUrl('/images/recipe-1.jpg')).toBe('/images/recipe-1.jpg');
    expect(normalizeStorageKeyUrl('images/honey-jar.jpg')).toBe('/images/honey-jar.jpg');
    expect(normalizeStorageKeyUrl('undefined')).toBeNull();
    expect(normalizeStorageKeyUrl('')).toBeNull();
  });

  it('resolves asset URLs safely without /uploads/undefined', () => {
    expect(resolveAssetUrl({ storageKey: undefined, url: undefined })).toBeNull();
    expect(resolveAssetUrl({ storageKey: 'recipes/dish.webp' })).toBe('/uploads/recipes/dish.webp');
    expect(resolveAssetUrl({ url: '/images/honey-jar.jpg' })).toBe('/images/honey-jar.jpg');
    expect(resolveAssetUrl(null, DEFAULT_RECIPE_IMAGE)).toBe(DEFAULT_RECIPE_IMAGE);
  });

  it('keeps mainImage and imageUrl null when no image is selected (never injects fake sample photos)', () => {
    const recipeNoImage = normalizeEntityMediaForView(
      { id: '1', slug: 'new-recipe', nameFa: 'دستور جدید', mainImage: null },
      'recipe'
    );
    expect(recipeNoImage.imageUrl).toBeNull();
    expect(recipeNoImage.mainImage).toBeNull();

    const productWithStorageKey = normalizeEntityMediaForView(
      { id: '2', slug: 'thyme', nameFa: 'عسل آویشن', mainImage: { storageKey: 'uploads/thyme.webp' } },
      'product'
    );
    expect(productWithStorageKey.imageUrl).toBe('/uploads/thyme.webp');
    expect(productWithStorageKey.mainImage.url).toBe('/uploads/thyme.webp');

    const productNoImage = normalizeEntityMediaForView(
      { id: '3', slug: 'new-prod', nameFa: 'محصول جدید', mainImage: null },
      'product'
    );
    expect(productNoImage.imageUrl).toBeNull();
    expect(productNoImage.mainImage).toBeNull();
  });
});

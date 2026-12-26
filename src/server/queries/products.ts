/**
 * Public Product Queries (Phase 8)
 *
 * Requirements:
 * - Strictly filters out DRAFT and ARCHIVED items (status: PUBLISHED).
 * - Stable order by [sortOrder ASC, id ASC].
 * - Cursor pagination with rate-limiting support (returns card view-models & nextCursor).
 * - Scoped search with Phase 1 normalizeSearchText (partial words supported).
 * - Category filtering via category slug.
 * - Single-query fetching with mainImage, categories, benefits, gallery to prevent N+1 queries.
 * - getPublicProductBySlug includes related items (up to 4 sharing category) and 301 SlugRedirect support.
 */

import { cache } from 'react';
import { db } from '@/server/db/client';
import { normalizeSearchText, toPersianDigits, CardTheme } from '@/lib/domain-utils';
import { DEFAULT_PRODUCT_IMAGE, normalizeStorageKeyUrl } from '@/lib/media-url';
import { resolveExistingSlugFallback } from '@/server/media/resolve-existing-media';

export interface ProductCursor {
  sortOrder: number;
  id: string;
}

export interface PublicProductFilters {
  categorySlug?: string;
  ids?: string[];
  search?: string;
  q?: string; // alias
  skip?: number;
  take?: number;
  cursor?: ProductCursor | null;
}

export interface ProductCardViewModel {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  nameFa: string;
  nameOriginal: string | null;
  status: string;
  isAvailable: boolean;
  isFeatured: boolean;
  cardTheme: CardTheme | 'AUTO';
  theme: CardTheme | 'AUTO';
  sortOrder: number;
  shortDescription: string | null;
  description: string | null;
  foodNature: string | null;
  vitamins: string | null;
  harvestSeason: string | null;
  harvestPlace: string | null;
  color: string | null;
  usageWarning: string | null;
  sucrose: string | null;
  proline: string | null;
  href: string;
  imageAsset: {
    id?: string;
    storageKey?: string;
    url?: string;
    width: number;
    height: number;
    blurDataUrl?: string | null;
    variants?: any;
    alt?: string | null;
  } | null;
  imageUrl: string | null;
  secondaryImageAsset?: {
    id: string;
    width: number;
    height: number;
    blurDataUrl?: string | null;
  } | null;
  secondaryImageUrl?: string | null;
  imageAlt: string;
  linkLabel: string;
  categories: any[];
  options: any[];
  focalPoint?: string;
}

export async function getPublicProducts(filters: PublicProductFilters = {}) {
  const where: any = {
    status: 'PUBLISHED',
  };

  if (filters.ids && filters.ids.length > 0) {
    where.id = { in: filters.ids };
  }

  // Category filter
  if (filters.categorySlug && filters.categorySlug !== 'all' && filters.categorySlug !== 'همه') {
    where.categories = {
      some: {
        category: {
          slug: filters.categorySlug,
          status: 'ACTIVE',
        },
      },
    };
  }

  // Scoped search query with normalization
  const queryText = (filters.q ?? filters.search ?? '').trim();
  if (queryText) {
    const normalized = normalizeSearchText(queryText);
    const words = normalized.split(' ').filter(Boolean);
    if (words.length > 0) {
      where.AND = words.map((word) => {
        const persianWord = toPersianDigits(word);
        const orList: any[] = [{ searchText: { contains: word } }];
        if (persianWord !== word) {
          orList.push({ searchText: { contains: persianWord } });
        }
        return { OR: orList };
      });
    }
  }

  // Cursor condition for stable pagination [sortOrder ASC, id ASC]
  if (filters.cursor) {
    where.OR = [
      { sortOrder: { gt: filters.cursor.sortOrder } },
      {
        sortOrder: filters.cursor.sortOrder,
        id: { gt: filters.cursor.id },
      },
    ];
  }

  const takeLimit = filters.take ?? 20;

  // Fetch takeLimit + 1 items to determine hasMore and nextCursor
  let rawItems: any[] = [];
  let total = 0;

  try {
    rawItems = await db.product.findMany({
      where,
      orderBy: [
        { sortOrder: 'asc' },
        { id: 'asc' },
      ],
      skip: filters.cursor ? undefined : filters.skip,
      take: takeLimit + 1,
      include: {
        categories: {
          include: {
            category: true,
          },
        },
        mainImage: true,
        options: {
          where: { isAvailable: true },
          orderBy: { sortOrder: 'asc' },
        },
        gallery: {
          orderBy: { sortOrder: 'asc' },
          include: { asset: true },
        },
      },
    });

    const countWhere = { ...where };
    delete countWhere.OR;
    total = await db.product.count({ where: countWhere });
  } catch (err) {
    console.warn('[getPublicProducts] Database query failed, falling back to static seed data:', err);
    try {
      const seedModule = require('../../../data/seed/products.json');
      const seedList = Array.isArray(seedModule) ? seedModule : (seedModule.default || []);
      rawItems = seedList.map((item: any, idx: number) => ({
        ...item,
        id: item.id || `prod-${idx}`,
        status: item.status || 'PUBLISHED',
        sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : idx,
        categories: (item.categoryIds || []).map((cid: string) => ({
          category: { slug: cid.replace('cat_', ''), nameFa: cid },
        })),
        mainImage: item.mainImageStorageKey ? { storageKey: item.mainImageStorageKey } : null,
        options: (item.options || []).map((opt: any, optIdx: number) => ({
          ...opt,
          id: opt.id || `opt-${optIdx}`,
          isAvailable: true,
          sortOrder: optIdx,
        })),
      }));
      total = rawItems.length;
    } catch {
      rawItems = [];
      total = 0;
    }
  }

  const hasMore = rawItems.length > takeLimit;
  const items = hasMore ? rawItems.slice(0, takeLimit) : rawItems;

  const cardItems: ProductCardViewModel[] = items.map((p: any) => {
    const mainImageUrl =
      normalizeStorageKeyUrl(p.mainImage?.url) ||
      normalizeStorageKeyUrl(p.mainImage?.storageKey);

    const slugFallback = p.slug
      ? resolveExistingSlugFallback(
          [`/images/products/${p.slug}.webp`, `/images/products/${p.slug}.jpg`],
          null
        )
      : null;

    const resolvedImageUrl =
      mainImageUrl ||
      normalizeStorageKeyUrl((p as any).imageUrl) ||
      slugFallback;

    const imageAsset = p.mainImage
      ? {
          id: p.mainImage.id,
          storageKey: p.mainImage.storageKey,
          url:
            p.mainImage.url ||
            (p.mainImage.storageKey
              ? (p.mainImage.storageKey.startsWith('/')
                  ? p.mainImage.storageKey
                  : `/uploads/${p.mainImage.storageKey}`)
              : resolvedImageUrl || undefined),
          width: p.mainImage.width ?? 800,
          height: p.mainImage.height ?? 600,
          blurDataUrl: p.mainImage.blurDataUrl ?? null,
          variants: p.mainImage.variants ?? null,
          alt: p.mainImage.alt ?? p.nameFa,
        }
      : resolvedImageUrl
      ? {
          url: resolvedImageUrl,
          width: 800,
          height: 600,
          blurDataUrl: null,
          alt: p.nameFa,
        }
      : null;

    const plantFallback = p.slug
      ? resolveExistingSlugFallback(
          [`/images/products/plants/${p.slug}.webp`, `/images/products/plants/${p.slug}.jpg`],
          null
        )
      : null;

    const firstGallery = (p.gallery && p.gallery.length > 0) ? (p.gallery[0]?.asset || p.gallery[0]) : null;
    const firstGalleryUrl = firstGallery
      ? (firstGallery.url || (firstGallery.storageKey ? (firstGallery.storageKey.startsWith('/') ? firstGallery.storageKey : `/uploads/${firstGallery.storageKey}`) : null))
      : null;
    const secondaryImageUrl = firstGalleryUrl || plantFallback;
    const secondaryImageAsset = firstGallery && firstGallery.id
      ? {
          id: firstGallery.id,
          storageKey: firstGallery.storageKey,
          url: firstGalleryUrl || undefined,
          width: firstGallery.width ?? 800,
          height: firstGallery.height ?? 600,
          blurDataUrl: firstGallery.blurDataUrl ?? null,
        }
      : plantFallback
      ? {
          id: `plant-${p.slug || p.id}`,
          url: plantFallback,
          width: 800,
          height: 600,
          blurDataUrl: null,
        }
      : null;

    return {
      id: p.id,
      slug: p.slug,
      title: p.nameFa,
      subtitle: p.nameOriginal ?? null,
      nameFa: p.nameFa,
      nameOriginal: p.nameOriginal,
      status: p.status,
      isAvailable: p.isAvailable,
      isFeatured: p.isFeatured,
      cardTheme: p.cardTheme,
      theme: p.cardTheme,
      sortOrder: p.sortOrder,
      shortDescription: p.shortDescription,
      description: p.description,
      foodNature: p.foodNature,
      vitamins: p.vitamins,
      harvestSeason: p.harvestSeason,
      harvestPlace: p.harvestPlace,
      color: p.color,
      usageWarning: p.usageWarning,
      sucrose: p.sucrose ?? null,
      proline: p.proline ?? null,
      href: `/products/${p.slug}`,
      imageAsset,
      imageUrl: resolvedImageUrl,
      secondaryImageAsset,
      secondaryImageUrl,
      imageAlt: p.nameFa,
      linkLabel: 'مشاهده محصول',
      categories: p.categories.map((c: any) => c.category),
      options: p.options,
      focalPoint: p.focalPoint ?? 'center',
    };
  });

  const nextCursor: ProductCursor | null =
    hasMore && cardItems.length > 0
      ? {
          sortOrder: cardItems[cardItems.length - 1].sortOrder,
          id: cardItems[cardItems.length - 1].id,
        }
      : null;

  // Dual return: works as array directly and has named properties
  const result = Object.assign([...cardItems], {
    items: cardItems,
    products: cardItems,
    nextCursor,
    total,
    hasMore,
  });

  return result;
}

// Backwards compatibility alias
export async function getPublishedProducts(filters: PublicProductFilters = {}) {
  const result = await getPublicProducts(filters);
  return result.products;
}

export const getPublicProductBySlug = cache(async (slug: string) => {
  // 1. Direct query with graceful fallback
  let product: any = null;
  try {
    product = await db.product.findUnique({
      where: { slug },
      include: {
        categories: {
          include: { category: true },
        },
        mainImage: true,
        benefits: {
          orderBy: { sortOrder: 'asc' },
        },
        options: {
          where: { isAvailable: true },
          orderBy: { sortOrder: 'asc' },
        },
        gallery: {
          orderBy: { sortOrder: 'asc' },
          include: { asset: true },
        },
      },
    });
  } catch (err) {
    console.warn(`[getPublicProductBySlug] Database query failed for slug "${slug}", falling back to static seed data:`, err);
    try {
      const seedModule = require('../../../data/seed/products.json');
      const seedList = Array.isArray(seedModule) ? seedModule : (seedModule.default || []);
      const found = seedList.find((p: any) => p.slug === slug);
      if (found) {
        product = {
          ...found,
          status: found.status || 'PUBLISHED',
          categories: (found.categoryIds || []).map((cid: string) => ({
            categoryId: cid,
            category: { slug: cid.replace('cat_', ''), nameFa: cid },
          })),
          mainImage: found.mainImageStorageKey ? { storageKey: found.mainImageStorageKey } : null,
          benefits: [],
          options: (found.options || []).map((opt: any, optIdx: number) => ({
            ...opt,
            id: opt.id || `opt-${optIdx}`,
            isAvailable: true,
            sortOrder: optIdx,
          })),
          gallery: [],
        };
      }
    } catch {
      product = null;
    }
  }

  if (product && product.status === 'PUBLISHED') {
    const resolvedProductImageUrl =
      (product as any).imageUrl ||
      ((product.mainImage as any)?.url ? (product.mainImage as any).url : null) ||
      (product.mainImage?.storageKey
        ? (product.mainImage.storageKey.startsWith('/')
            ? product.mainImage.storageKey
            : `/uploads/${product.mainImage.storageKey}`)
        : null) ||
      (product.slug ? `/images/products/${product.slug}.webp` : null) ||
      (product.slug ? `/images/products/${product.slug}.jpg` : null) ||
      null;

    if (!product.mainImage && resolvedProductImageUrl) {
      (product as any).mainImage = {
        url: resolvedProductImageUrl,
        width: 800,
        height: 600,
        blurDataUrl: null,
        alt: product.nameFa,
      };
    }
    (product as any).imageUrl = resolvedProductImageUrl;

    const plantFallback = product.slug
      ? resolveExistingSlugFallback(
          [`/images/products/plants/${product.slug}.webp`, `/images/products/plants/${product.slug}.jpg`],
          null
        )
      : null;

    const existingGallery = Array.isArray(product.gallery) ? [...product.gallery] : [];
    const firstGalleryAsset = existingGallery[0]?.asset || existingGallery[0];
    const firstGalleryUrl = firstGalleryAsset
      ? (firstGalleryAsset.url ||
          (firstGalleryAsset.storageKey
            ? (firstGalleryAsset.storageKey.startsWith('/')
                ? firstGalleryAsset.storageKey
                : `/uploads/${firstGalleryAsset.storageKey}`)
            : null))
      : null;

    if (plantFallback) {
      const alreadyInGallery = existingGallery.some((g: any) => {
        const gUrl = g?.asset?.url || g?.url;
        return gUrl === plantFallback;
      });
      if (!alreadyInGallery) {
        existingGallery.push({
          id: `plant-${product.slug}`,
          sortOrder: existingGallery.length,
          asset: {
            url: plantFallback,
            width: 1200,
            height: 800,
            blurDataUrl: null,
            alt: `گیاه ${product.nameFa}`,
          },
        });
      }
    }
    (product as any).gallery = existingGallery;
    (product as any).plantImageUrl = plantFallback || firstGalleryUrl || null;

    // 2. Fetch related items (up to 4 published items sharing a category, hidden if none)
    const categoryIds = product.categories.map((c: any) => c.categoryId);
    let relatedProducts: ProductCardViewModel[] = [];

    if (categoryIds.length > 0) {
      let rawRelated: any[] = [];
      try {
        rawRelated = await db.product.findMany({
          where: {
            status: 'PUBLISHED',
            id: { not: product.id },
            categories: {
              some: {
                categoryId: { in: categoryIds },
              },
            },
          },
          take: 4,
          orderBy: [
            { sortOrder: 'asc' },
            { id: 'asc' },
          ],
          include: {
            categories: { include: { category: true } },
            mainImage: true,
            options: {
              where: { isAvailable: true },
              orderBy: { sortOrder: 'asc' },
            },
          },
        });
      } catch (err) {
        console.warn('[getPublicProductBySlug] Failed to fetch related products:', err);
        rawRelated = [];
      }

      relatedProducts = rawRelated.map((p: any) => {
        const relMainImageUrl =
          normalizeStorageKeyUrl(p.mainImage?.url) ||
          normalizeStorageKeyUrl(p.mainImage?.storageKey);

        const relSlugFallback = p.slug
          ? resolveExistingSlugFallback(
              [`/images/products/${p.slug}.webp`, `/images/products/${p.slug}.jpg`],
              null
            )
          : null;

        const resolvedRelUrl =
          relMainImageUrl ||
          normalizeStorageKeyUrl((p as any).imageUrl) ||
          relSlugFallback;

        const relImageAsset = p.mainImage
          ? {
              id: p.mainImage.id,
              storageKey: p.mainImage.storageKey,
              url:
                p.mainImage.url ||
                (p.mainImage.storageKey
                  ? (p.mainImage.storageKey.startsWith('/')
                      ? p.mainImage.storageKey
                      : `/uploads/${p.mainImage.storageKey}`)
                  : resolvedRelUrl || undefined),
              width: p.mainImage.width ?? 800,
              height: p.mainImage.height ?? 600,
              blurDataUrl: p.mainImage.blurDataUrl ?? null,
              variants: p.mainImage.variants ?? null,
              alt: p.mainImage.alt ?? p.nameFa,
            }
          : resolvedRelUrl
          ? {
              url: resolvedRelUrl,
              width: 800,
              height: 600,
              blurDataUrl: null,
              alt: p.nameFa,
            }
          : null;

        return {
          id: p.id,
          slug: p.slug,
          title: p.nameFa,
          subtitle: p.nameOriginal ?? null,
          nameFa: p.nameFa,
          nameOriginal: p.nameOriginal,
          status: p.status,
          isAvailable: p.isAvailable,
          isFeatured: p.isFeatured,
          cardTheme: p.cardTheme,
          theme: p.cardTheme,
          sortOrder: p.sortOrder,
          shortDescription: p.shortDescription,
          description: p.description,
          foodNature: p.foodNature,
          vitamins: p.vitamins,
          harvestSeason: p.harvestSeason,
          harvestPlace: p.harvestPlace,
          color: p.color,
          usageWarning: p.usageWarning,
          sucrose: p.sucrose ?? null,
          proline: p.proline ?? null,
          href: `/products/${p.slug}`,
          imageAsset: relImageAsset,
          imageUrl: resolvedRelUrl,
          imageAlt: p.nameFa,
          linkLabel: 'مشاهده محصول',
          categories: p.categories.map((c: any) => c.category),
          options: p.options,
          focalPoint: p.focalPoint ?? 'center',
        };
      });
    }

    return {
      product,
      relatedProducts,
      redirect: null,
    };
  }

  // 3. Check SlugRedirect for 301 permanent redirect
  const redirect = await db.slugRedirect.findUnique({
    where: {
      entityType_oldSlug: {
        entityType: 'PRODUCT',
        oldSlug: slug,
      },
    },
  });

  if (redirect) {
    const targetProduct = await db.product.findUnique({
      where: { id: redirect.targetId },
      select: { slug: true, status: true },
    });

    if (targetProduct && targetProduct.status === 'PUBLISHED') {
      return {
        product: null,
        relatedProducts: [],
        redirect: {
          destination: `/products/${targetProduct.slug}`,
          permanent: true,
        },
      };
    }
  }

  return { product: null, relatedProducts: [], redirect: null };
});

// Backwards compatibility alias
export const getPublishedProductBySlug = getPublicProductBySlug;

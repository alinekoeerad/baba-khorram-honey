/**
 * Public Recipe Queries (Phase 8)
 *
 * Requirements:
 * - Strictly filters out DRAFT and ARCHIVED items (status: PUBLISHED).
 * - Stable order by [sortOrder ASC, id ASC].
 * - Serving filter toggle semantics:
 *     - "cold" / "COLD" matches {COLD, WARM}
 *     - "hot" / "HOT" matches {HOT, WARM}
 *     - WARM recipes appear under both toggles
 * - Cursor pagination with rate-limiting support (returns card view-models & nextCursor).
 * - Scoped search with Phase 1 normalizeSearchText (partial words supported).
 * - Category filtering via category slug.
 * - Single-query fetching with mainImage, categories, ingredients, steps, gallery to prevent N+1 queries.
 * - getPublicRecipeBySlug includes related items (up to 4 sharing category) and 301 SlugRedirect support.
 */

import { cache } from 'react';
import { db } from '@/server/db/client';
import { normalizeSearchText, toPersianDigits, CardTheme, ServingTypeValue } from '@/lib/domain-utils';
import { DEFAULT_RECIPE_IMAGE, normalizeStorageKeyUrl } from '@/lib/media-url';
import { resolveExistingSlugFallback } from '@/server/media/resolve-existing-media';

export interface RecipeCursor {
  sortOrder: number;
  id: string;
}

export interface PublicRecipeFilters {
  categorySlug?: string;
  ids?: string[];
  serving?: 'cold' | 'hot' | string;
  servingType?: 'HOT' | 'COLD' | 'WARM';
  search?: string;
  q?: string; // alias
  skip?: number;
  take?: number;
  cursor?: RecipeCursor | null;
}

export interface RecipeCardViewModel {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  nameFa: string;
  nameOriginal: string | null;
  status: string;
  country: string | null;
  servingTypes: ServingTypeValue[];
  yieldText: string | null;
  isFeatured: boolean;
  cardTheme: CardTheme | 'AUTO';
  theme: CardTheme | 'AUTO';
  sortOrder: number;
  shortDescription: string | null;
  longDescription: string | null;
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
  focalPoint?: string;
}

export async function getPublicRecipes(filters: PublicRecipeFilters = {}) {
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

  // Serving toggle filter semantics (Brief Section 8 & 9)
  // "cold" matches {COLD, WARM}; "hot" matches {HOT, WARM}. WARM recipes appear under both.
  const servingParam = (filters.serving || filters.servingType || '').toLowerCase();
  if (servingParam === 'cold') {
    where.servingTypes = { hasSome: ['COLD', 'WARM'] };
  } else if (servingParam === 'hot') {
    where.servingTypes = { hasSome: ['HOT', 'WARM'] };
  } else if (filters.servingType) {
    if (filters.servingType === 'COLD') {
      where.servingTypes = { hasSome: ['COLD', 'WARM'] };
    } else if (filters.servingType === 'HOT') {
      where.servingTypes = { hasSome: ['HOT', 'WARM'] };
    } else {
      where.servingTypes = { hasSome: [filters.servingType] };
    }
  }

  // Scoped search query with normalization
  const queryText = (filters.q ?? filters.search ?? '').trim();
  if (queryText) {
    const normalized = normalizeSearchText(queryText);
    const words = normalized.split(' ').filter(Boolean);
    if (words.length > 0) {
      where.AND = words.map((word) => {
        const persianWord = toPersianDigits(word);
        const orList: any[] = [
          { searchText: { contains: word } },
          { nameFa: { contains: queryText } },
          { nameFa: { contains: word } },
          { nameOriginal: { contains: queryText, mode: 'insensitive' } },
        ];
        if (persianWord !== word) {
          orList.push({ nameFa: { contains: persianWord } });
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
    rawItems = await db.recipe.findMany({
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
        gallery: {
          orderBy: { sortOrder: 'asc' },
          include: { asset: true },
        },
      },
    });

    const countWhere = { ...where };
    delete countWhere.OR;
    total = await db.recipe.count({ where: countWhere });
  } catch (err) {
    console.warn('[getPublicRecipes] Database query failed, falling back to static seed data:', err);
    try {
      const seedModule = require('../../../data/seed/recipes.json');
      const seedList = Array.isArray(seedModule) ? seedModule : (seedModule.default || []);
      rawItems = seedList.map((item: any, idx: number) => ({
        ...item,
        id: item.id || `rec-${idx}`,
        status: item.status || 'PUBLISHED',
        sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : idx,
        categories: (item.categoryIds || []).map((cid: string) => ({
          category: { slug: cid.replace('cat_', ''), nameFa: cid }
        })),
        mainImage: item.mainImageStorageKey ? { storageKey: item.mainImageStorageKey } : null,
      }));
      total = rawItems.length;
    } catch {
      rawItems = [];
      total = 0;
    }
  }

  const hasMore = rawItems.length > takeLimit;
  const items = hasMore ? rawItems.slice(0, takeLimit) : rawItems;

  const cardItems: RecipeCardViewModel[] = items.map((r: any) => {
    const isDessert =
      (r.categories && (
        r.categories.includes('desserts') ||
        r.categories.includes('cat_desserts') ||
        r.categories.some?.((c: any) => (c.category?.slug || c.slug || c) === 'desserts' || (c.category?.slug || c.slug || c) === 'dessert')
      )) ||
      (r.categoryIds && r.categoryIds.includes('cat_desserts'));

    const slugFallback = r.slug
      ? resolveExistingSlugFallback(
          [
            isDessert ? `/uploads/recipes/dessert-${r.slug}.webp` : `/uploads/recipes/drink-${r.slug}.webp`,
            `/images/recipes/${r.slug}.webp`,
            `/images/recipes/${r.slug}.jpg`,
          ],
          null
        )
      : null;

    const mainImageUrl =
      normalizeStorageKeyUrl(r.mainImage?.url) ||
      normalizeStorageKeyUrl(r.mainImage?.storageKey);

    const resolvedImageUrl =
      mainImageUrl ||
      normalizeStorageKeyUrl((r as any).imageUrl) ||
      normalizeStorageKeyUrl(typeof (r as any).mainImage === 'string' ? (r as any).mainImage : null) ||
      normalizeStorageKeyUrl(typeof (r as any).image === 'string' ? (r as any).image : null) ||
      slugFallback;

    const imageAsset = r.mainImage && typeof r.mainImage === 'object'
      ? {
          id: r.mainImage.id,
          storageKey: r.mainImage.storageKey,
          url:
            r.mainImage.url ||
            (r.mainImage.storageKey
              ? (r.mainImage.storageKey.startsWith('/')
                  ? r.mainImage.storageKey
                  : `/uploads/${r.mainImage.storageKey}`)
              : resolvedImageUrl || undefined),
          width: r.mainImage.width ?? 800,
          height: r.mainImage.height ?? 600,
          blurDataUrl: r.mainImage.blurDataUrl ?? null,
          variants: r.mainImage.variants ?? null,
          alt: r.mainImage.alt ?? r.nameFa,
        }
      : resolvedImageUrl
      ? {
          url: resolvedImageUrl,
          width: 800,
          height: 600,
          blurDataUrl: null,
          alt: r.nameFa,
        }
      : null;

    const firstGallery = (r.gallery && r.gallery.length > 0) ? (r.gallery[0]?.asset || r.gallery[0]) : null;
    const secondaryImageAsset = firstGallery && firstGallery.id
      ? {
          id: firstGallery.id,
          storageKey: firstGallery.storageKey,
          url: firstGallery.url || (firstGallery.storageKey ? (firstGallery.storageKey.startsWith('/') ? firstGallery.storageKey : `/uploads/${firstGallery.storageKey}`) : undefined),
          width: firstGallery.width ?? 800,
          height: firstGallery.height ?? 600,
          blurDataUrl: firstGallery.blurDataUrl ?? null,
        }
      : null;
    const secondaryImageUrl = firstGallery
      ? (firstGallery.url || (firstGallery.storageKey ? (firstGallery.storageKey.startsWith('/') ? firstGallery.storageKey : `/uploads/${firstGallery.storageKey}`) : null))
      : null;

    return {
      id: r.id,
      slug: r.slug,
      title: r.nameFa,
      subtitle: r.nameOriginal ?? null,
      nameFa: r.nameFa,
      nameOriginal: r.nameOriginal,
      status: r.status,
      country: r.country,
      servingTypes: r.servingTypes as ServingTypeValue[],
      yieldText: r.yieldText,
      isFeatured: r.isFeatured,
      cardTheme: r.cardTheme,
      theme: r.cardTheme,
      sortOrder: r.sortOrder,
      shortDescription: r.shortDescription,
      longDescription: r.longDescription,
      href: `/recipes/${r.slug}`,
      imageAsset,
      imageUrl: resolvedImageUrl,
      secondaryImageAsset,
      secondaryImageUrl,
      imageAlt: r.nameFa,
      linkLabel: 'مشاهده دستور',
      categories: r.categories.map((c: any) => c.category),
      focalPoint: r.focalPoint ?? 'center',
    };
  });

  const nextCursor: RecipeCursor | null =
    hasMore && cardItems.length > 0
      ? {
          sortOrder: cardItems[cardItems.length - 1].sortOrder,
          id: cardItems[cardItems.length - 1].id,
        }
      : null;

  // Dual return: works as array directly and has named properties
  const result = Object.assign([...cardItems], {
    items: cardItems,
    recipes: cardItems,
    nextCursor,
    total,
    hasMore,
  });

  return result;
}

// Backwards compatibility alias
export async function getPublishedRecipes(filters: PublicRecipeFilters = {}) {
  const result = await getPublicRecipes(filters);
  return result.recipes;
}

export const getPublicRecipeBySlug = cache(async (slug: string) => {
  // 1. Direct query with graceful fallback
  let recipe: any = null;
  try {
    recipe = await db.recipe.findUnique({
      where: { slug },
      include: {
        categories: {
          include: { category: true },
        },
        mainImage: true,
        ingredients: {
          orderBy: { sortOrder: 'asc' },
        },
        steps: {
          orderBy: { sortOrder: 'asc' },
        },
        gallery: {
          orderBy: { sortOrder: 'asc' },
          include: { asset: true },
        },
      },
    });
  } catch (err) {
    console.warn(`[getPublicRecipeBySlug] Database query failed for slug "${slug}", falling back to static seed data:`, err);
    try {
      const seedModule = require('../../../data/seed/recipes.json');
      const seedList = Array.isArray(seedModule) ? seedModule : (seedModule.default || []);
      const found = seedList.find((r: any) => r.slug === slug);
      if (found) {
        recipe = {
          ...found,
          status: found.status || 'PUBLISHED',
          categories: (found.categoryIds || []).map((cid: string) => ({
            categoryId: cid,
            category: { slug: cid.replace('cat_', ''), nameFa: cid },
          })),
          mainImage: found.mainImageStorageKey ? { storageKey: found.mainImageStorageKey } : null,
          ingredients: (found.ingredients || []).map((ing: any, i: number) => ({
            id: `ing-${i}`,
            nameFa: ing.nameFa || ing.name,
            amount: ing.amount,
            unit: ing.unit,
            sortOrder: i,
          })),
          steps: (found.steps || []).map((st: any, i: number) => ({
            id: `step-${i}`,
            instructionFa: st.instructionFa || st.text,
            sortOrder: i,
          })),
          gallery: [],
        };
      }
    } catch {
      recipe = null;
    }
  }

  if (recipe && recipe.status === 'PUBLISHED') {
    const isDessert =
      Boolean(
        (recipe as any).categories?.some?.(
          (c: any) =>
            (c.category?.slug || c.slug || c) === 'desserts' ||
            (c.category?.slug || c.slug || c) === 'dessert'
        ) ||
        (recipe as any).categoryIds?.includes('cat_desserts')
      );

    const slugFallback = recipe.slug
      ? resolveExistingSlugFallback(
          [
            isDessert ? `/uploads/recipes/dessert-${recipe.slug}.webp` : `/uploads/recipes/drink-${recipe.slug}.webp`,
            `/images/recipes/${recipe.slug}.webp`,
            `/images/recipes/${recipe.slug}.jpg`,
          ],
          null
        )
      : null;

    const resolvedRecipeImageUrl =
      normalizeStorageKeyUrl((recipe as any).imageUrl) ||
      normalizeStorageKeyUrl(typeof (recipe as any).mainImage === 'string' ? (recipe as any).mainImage : null) ||
      normalizeStorageKeyUrl(typeof (recipe as any).image === 'string' ? (recipe as any).image : null) ||
      normalizeStorageKeyUrl((recipe.mainImage as any)?.url) ||
      normalizeStorageKeyUrl(recipe.mainImage?.storageKey) ||
      slugFallback;

    if (!recipe.mainImage && resolvedRecipeImageUrl) {
      (recipe as any).mainImage = {
        url: resolvedRecipeImageUrl,
        width: 800,
        height: 600,
        blurDataUrl: null,
        alt: recipe.nameFa,
      };
    }
    (recipe as any).imageUrl = resolvedRecipeImageUrl;

    // 2. Fetch related items (up to 4 published items sharing a category, hidden if none)
    const categoryIds = recipe.categories.map((c: any) => c.categoryId);
    let relatedRecipes: RecipeCardViewModel[] = [];

    if (categoryIds.length > 0) {
      let rawRelated: any[] = [];
      try {
        rawRelated = await db.recipe.findMany({
          where: {
            status: 'PUBLISHED',
            id: { not: recipe.id },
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
          },
        });
      } catch (err) {
        console.warn('[getPublicRecipeBySlug] Failed to fetch related recipes:', err);
        rawRelated = [];
      }

      relatedRecipes = rawRelated.map((r: any) => {
        const isRelDessert =
          (r.categories && (
            r.categories.includes('desserts') ||
            r.categories.includes('cat_desserts') ||
            r.categories.some?.((c: any) => (c.category?.slug || c.slug || c) === 'desserts' || (c.category?.slug || c.slug || c) === 'dessert')
          )) ||
          (r.categoryIds && r.categoryIds.includes('cat_desserts'));

        const relSlugFallback = r.slug
          ? resolveExistingSlugFallback(
              [
                isRelDessert ? `/uploads/recipes/dessert-${r.slug}.webp` : `/uploads/recipes/drink-${r.slug}.webp`,
                `/images/recipes/${r.slug}.webp`,
                `/images/recipes/${r.slug}.jpg`,
              ],
              null
            )
          : null;

        const relMainImageUrl =
          normalizeStorageKeyUrl(r.mainImage?.url) ||
          normalizeStorageKeyUrl(r.mainImage?.storageKey);

        const resolvedRelUrl =
          relMainImageUrl ||
          normalizeStorageKeyUrl((r as any).imageUrl) ||
          normalizeStorageKeyUrl(typeof (r as any).mainImage === 'string' ? (r as any).mainImage : null) ||
          normalizeStorageKeyUrl(typeof (r as any).image === 'string' ? (r as any).image : null) ||
          relSlugFallback;

        const relImageAsset = r.mainImage && typeof r.mainImage === 'object'
          ? {
              id: r.mainImage.id,
              storageKey: r.mainImage.storageKey,
              url:
                r.mainImage.url ||
                (r.mainImage.storageKey
                  ? (r.mainImage.storageKey.startsWith('/')
                      ? r.mainImage.storageKey
                      : `/uploads/${r.mainImage.storageKey}`)
                  : resolvedRelUrl || undefined),
              width: r.mainImage.width ?? 800,
              height: r.mainImage.height ?? 600,
              blurDataUrl: r.mainImage.blurDataUrl ?? null,
              variants: r.mainImage.variants ?? null,
              alt: r.mainImage.alt ?? r.nameFa,
            }
          : resolvedRelUrl
          ? {
              url: resolvedRelUrl,
              width: 800,
              height: 600,
              blurDataUrl: null,
              alt: r.nameFa,
            }
          : null;

        return {
          id: r.id,
          slug: r.slug,
          title: r.nameFa,
          subtitle: r.nameOriginal ?? null,
          nameFa: r.nameFa,
          nameOriginal: r.nameOriginal,
          status: r.status,
          country: r.country,
          servingTypes: r.servingTypes as ServingTypeValue[],
          yieldText: r.yieldText,
          isFeatured: r.isFeatured,
          cardTheme: r.cardTheme,
          theme: r.cardTheme,
          sortOrder: r.sortOrder,
          shortDescription: r.shortDescription,
          longDescription: r.longDescription,
          href: `/recipes/${r.slug}`,
          imageAsset: relImageAsset,
          imageUrl: resolvedRelUrl,
          imageAlt: r.nameFa,
          linkLabel: 'مشاهده دستور',
          categories: r.categories.map((c: any) => c.category),
          focalPoint: r.focalPoint ?? 'center',
        };
      });
    }

    return {
      recipe,
      relatedRecipes,
      redirect: null,
    };
  }

  // 3. Check SlugRedirect for 301 permanent redirect
  const redirect = await db.slugRedirect.findUnique({
    where: {
      entityType_oldSlug: {
        entityType: 'RECIPE',
        oldSlug: slug,
      },
    },
  });

  if (redirect) {
    const targetRecipe = await db.recipe.findUnique({
      where: { id: redirect.targetId },
      select: { slug: true, status: true },
    });

    if (targetRecipe && targetRecipe.status === 'PUBLISHED') {
      return {
        recipe: null,
        relatedRecipes: [],
        redirect: {
          destination: `/recipes/${targetRecipe.slug}`,
          permanent: true,
        },
      };
    }
  }

  return { recipe: null, relatedRecipes: [], redirect: null };
});

// Backwards compatibility alias
export const getPublishedRecipeBySlug = getPublicRecipeBySlug;

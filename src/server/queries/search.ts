/**
 * Global Search Query (Phase 10 Task 1)
 *
 * Rules:
 * - Uses shared normalizer (normalizeSearchText) and indexes (searchText).
 * - Minimum 2 characters.
 * - Grouped results for Products and Recipes.
 * - Single-query execution with includes to prevent N+1 queries.
 */

import { db } from '@/server/db/client';
import { normalizeSearchText, toPersianDigits } from '@/lib/domain-utils';
import type { ProductCardViewModel } from '@/server/queries/products';
import type { RecipeCardViewModel } from '@/server/queries/recipes';

export interface GlobalSearchParams {
  q: string;
  take?: number;
}

export interface GlobalSearchResult {
  products: ProductCardViewModel[];
  recipes: RecipeCardViewModel[];
  totalProducts: number;
  totalRecipes: number;
}

export async function searchGlobal({
  q,
  take = 8,
}: GlobalSearchParams): Promise<GlobalSearchResult> {
  const queryText = (q || '').trim();

  // Enforce minimum 2 characters rule
  if (queryText.length < 2) {
    return {
      products: [],
      recipes: [],
      totalProducts: 0,
      totalRecipes: 0,
    };
  }

  const normalized = normalizeSearchText(queryText);
  const terms = normalized.split(' ').filter(Boolean);

  if (terms.length === 0) {
    return {
      products: [],
      recipes: [],
      totalProducts: 0,
      totalRecipes: 0,
    };
  }

  const buildTermCondition = (term: string) => {
    const persianTerm = toPersianDigits(term);
    const orList: any[] = [{ searchText: { contains: term } }];
    if (persianTerm !== term) {
      orList.push({ searchText: { contains: persianTerm } });
    }
    return { OR: orList };
  };

  const productWhere: any = {
    status: 'PUBLISHED',
    AND: terms.map(buildTermCondition),
  };

  // Search strictly across honey/product items (recipes excluded per client request)
  const [productsRaw, totalProducts] = await Promise.all([
    db.product.findMany({
      where: productWhere,
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      take,
      include: {
        categories: { include: { category: true } },
        mainImage: true,
        options: {
          where: { isAvailable: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
    }),
    db.product.count({ where: productWhere }),
  ]);

  const products: ProductCardViewModel[] = productsRaw.map((p: any) => {
    const resolvedImageUrl =
      (p as any).imageUrl ||
      (p.mainImage?.url ? p.mainImage.url : null) ||
      (p.mainImage?.storageKey
        ? (p.mainImage.storageKey.startsWith('/')
            ? p.mainImage.storageKey
            : `/uploads/${p.mainImage.storageKey}`)
        : null) ||
      (p.slug ? `/images/products/${p.slug}.webp` : null) ||
      (p.slug ? `/images/products/${p.slug}.jpg` : null) ||
      null;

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
      imageAlt: p.nameFa,
      linkLabel: 'مشاهده محصول',
      categories: p.categories.map((c: any) => c.category),
      options: p.options,
    };
  });

  return {
    products,
    recipes: [],
    totalProducts,
    totalRecipes: 0,
  };
}

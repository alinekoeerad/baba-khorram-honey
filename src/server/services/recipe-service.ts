/**
 * Recipe Domain Service (Phase 4, Task 3 & 5)
 * Manages Recipe CRUD, serving types, ingredient and step lists,
 * category isolation (RECIPE only), search text indexing, and optimistic concurrency.
 */

import { revalidatePath, revalidateTag } from 'next/cache';
import { db } from '@/server/db/client';
import { RecipeInput, recipeInputSchema } from '@/server/validation';
import { buildRecipeSearchText } from '@/server/services/search-text';
import { recordAuditLog } from '@/server/services/audit-log-service';
import { resolveSlugCollision, normalizeSearchText } from '@/lib/domain-utils';
import { ConcurrencyConflictError } from '@/server/services/product-service';
import { uiStringsFa } from '@/content/ui-strings.fa';
import { deletePhysicalImageFile, deleteMediaAsset } from '@/server/services/media-service';
import { findMediaAssetReferences } from '@/server/services/media-reference-tracker';
import {
  normalizePrismaCreateData,
  normalizePrismaUpdateData,
  type NormalizePrismaOptions,
} from '@/server/db/prisma-normalizer';

const RECIPE_PRISMA_OPTIONS: NormalizePrismaOptions<RecipeInput & { searchText?: string }> = {
  nullableStringKeys: [
    'nameOriginal',
    'country',
    'yieldText',
    'shortDescription',
    'longDescription',
    'mainImageId',
  ],
  omitKeys: ['galleryAssetIds', 'recommendedProductIds'],
  relations: {
    ingredients: {
      kind: 'nested',
      mapItem: (ing: any, idx: number) => ({
        name: String(ing.name || '').trim(),
        quantityText: ing.quantityText ? String(ing.quantityText).trim() : null,
        unit: ing.unit ? String(ing.unit).trim() : null,
        equivalentText: ing.equivalentText ? String(ing.equivalentText).trim() : null,
        isOptional: Boolean(ing.isOptional),
        note: ing.note ? String(ing.note).trim() : null,
        sortOrder: ing.sortOrder ?? idx,
      }),
    },
    steps: {
      kind: 'nested',
      mapItem: (st: any, idx: number) => ({
        text: typeof st === 'string' ? st.trim() : String(st.text || '').trim(),
        sortOrder: st?.sortOrder ?? idx,
      }),
    },
    categoryIds: {
      kind: 'join',
      targetKey: 'categories',
      foreignKey: 'categoryId',
    },
  },
};

export interface RecipeListFilters {
  search?: string;
  status?: string;
  categorySlug?: string;
  skip?: number;
  take?: number;
}

export class RecipeService {
  /**
   * Forcefully purges Next.js caches across homepage, listings, layouts, and dynamic detail pages.
   */
  static revalidateAllRecipePaths(slug?: string, id?: string) {
    try {
      revalidateTag('recipes', 'max');
      if (id) {
        revalidateTag(`recipe-${id}`, 'max');
      }
      revalidatePath('/', 'layout');
      revalidatePath('/recipes', 'layout');
      revalidatePath('/products', 'layout');
      revalidatePath('/bk-portal/recipes', 'layout');
      revalidatePath('/');
      revalidatePath('/products');
      revalidatePath('/recipes');
      revalidatePath('/bk-portal/recipes');
      if (slug) {
        revalidatePath(`/recipes/${slug}`);
      }
    } catch {}
  }

  /**
   * Validates that all categoryIds belong strictly to RECIPE categories.
   */
  static async validateRecipeCategories(categoryIds: string[], requireActive = false): Promise<{ id: string; name: string }[]> {
    if (!categoryIds || categoryIds.length === 0) return [];

    const categories = await db.category.findMany({
      where: { id: { in: categoryIds } },
    });

    for (const cat of categories) {
      if (cat.type !== 'RECIPE') {
        throw new Error(
          `${uiStringsFa.validation.categoryTypeMismatch}: دسته‌بندی «${cat.name}» از نوع دستور پخت نیست.`
        );
      }
      if (requireActive && cat.status === 'ARCHIVED') {
        throw new Error(`دسته‌بندی «${cat.name}» بایگانی شده است و نمی‌تواند به دستور جدید تخصیص یابد.`);
      }
    }

    return categories.map((c: any) => ({ id: c.id, name: c.name }));
  }

  /**
   * Lists recipes with filtering, sorting, and pagination.
   */
  static async listRecipes(filters: RecipeListFilters = {}) {
    const where: any = {};

    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.categorySlug && filters.categorySlug !== 'all' && filters.categorySlug !== 'همه') {
      where.categories = {
        some: {
          category: {
            slug: filters.categorySlug,
          },
        },
      };
    }
    if (filters.search) {
      const normalizedSearch = normalizeSearchText(filters.search);
      if (normalizedSearch) {
        where.searchText = { contains: normalizedSearch, mode: 'insensitive' };
      }
    }

    const items = await db.recipe.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
      skip: filters.skip,
      take: filters.take,
      include: { categories: true, mainImage: true },
    });

    const totalCount = await db.recipe.count({ where });

    return {
      items,
      totalCount,
    };
  }

  /**
   * Gets single recipe by ID with full relations.
   */
  static async getRecipeById(id: string) {
    return await db.recipe.findUnique({
      where: { id },
      include: {
        categories: true,
        ingredients: { orderBy: { sortOrder: 'asc' } },
        steps: { orderBy: { sortOrder: 'asc' } },
        mainImage: true,
        gallery: { include: { asset: true }, orderBy: { sortOrder: 'asc' } },
      },
    });
  }

  /**
   * Creates a new recipe.
   */
  static async createRecipe(rawInput: RecipeInput, userId?: string) {
    const validated = recipeInputSchema.parse(rawInput);

    // Enforce RECIPE category constraint (active only for new creations)
    const categories = await this.validateRecipeCategories(validated.categoryIds, true);
    const categoryNames = categories.map((c) => c.name);

    // Slug uniqueness check
    const existingSlug = await db.recipe.findUnique({ where: { slug: validated.slug } });
    if (existingSlug) {
      throw new Error(`دستوری با شناسه لاتین «${validated.slug}» از قبل وجود دارد.`);
    }

    // Circular redirect loop prevention
    try {
      await db.slugRedirect.deleteMany({
        where: {
          entityType: 'RECIPE',
          oldSlug: validated.slug,
        },
      });
    } catch {}

    const ingredientNames = validated.ingredients.map((i) => i.name);
    const ingredientNotes = validated.ingredients.map((i) => i.note).filter(Boolean) as string[];

    const searchText = buildRecipeSearchText({
      nameFa: validated.nameFa,
      nameOriginal: validated.nameOriginal,
      country: validated.country,
      yieldText: validated.yieldText,
      shortDescription: validated.shortDescription,
      longDescription: validated.longDescription,
      ingredientNames,
      ingredientNotes,
      categoryNames,
    });

    const created = await db.recipe.create({
      data: {
        nameFa: validated.nameFa,
        nameOriginal: validated.nameOriginal || null,
        slug: validated.slug,
        country: validated.country || null,
        servingTypes: validated.servingTypes,
        yieldText: validated.yieldText || null,
        shortDescription: validated.shortDescription || null,
        longDescription: validated.longDescription || null,
        status: validated.status,
        isFeatured: validated.isFeatured,
        cardTheme: validated.cardTheme,
        sortOrder: validated.sortOrder,
        mainImageId: validated.mainImageId || null,
        focalPoint: validated.focalPoint || 'center',
        searchText,
        ingredients:
          validated.ingredients.length > 0
            ? {
                create: validated.ingredients.map((ing, idx) => ({
                  name: ing.name,
                  quantityText: ing.quantityText ?? null,
                  unit: ing.unit ?? null,
                  equivalentText: ing.equivalentText ?? null,
                  isOptional: ing.isOptional ?? false,
                  note: ing.note ?? null,
                  sortOrder: ing.sortOrder ?? idx,
                })),
              }
            : undefined,
        steps:
          validated.steps.length > 0
            ? {
                create: validated.steps.map((st, idx) => ({
                  text: st.text,
                  sortOrder: st.sortOrder ?? idx,
                })),
              }
            : undefined,
        categories:
          validated.categoryIds.length > 0
            ? { create: validated.categoryIds.map((categoryId) => ({ categoryId })) }
            : undefined,
      },
      include: { categories: true, mainImage: true, ingredients: true, steps: true },
    });

    if (validated.galleryAssetIds && validated.galleryAssetIds.length > 0) {
      try {
        await db.recipeGalleryItem.createMany({
          data: validated.galleryAssetIds.map((assetId, sortOrder) => ({
            recipeId: created.id,
            assetId,
            sortOrder,
          })),
        });
      } catch (err) {
        console.error('Failed to create recipe gallery items:', err);
      }
    }

    RecipeService.revalidateAllRecipePaths(created.slug, created.id);

    await recordAuditLog({
      userId,
      action: 'RECIPE_CREATE',
      entityType: 'Recipe',
      entityId: created.id,
      summary: `Created recipe «${created.nameFa}» (${created.slug}) with ${validated.ingredients.length} ingredients`,
    });

    return created;
  }

  /**
   * Updates an existing recipe with optimistic concurrency conflict detection
   * and SlugRedirect creation on slug modifications.
   */
  static async updateRecipe(
    id: string,
    rawInput: Partial<RecipeInput>,
    expectedUpdatedAt?: string | Date,
    userId?: string
  ) {
    const validatedPartial = recipeInputSchema.partial().parse(rawInput);

    const existing = await db.recipe.findUniqueOrThrow({
      where: { id },
      include: { categories: true, ingredients: true, steps: true },
    });

    // Optimistic Concurrency Control
    if (expectedUpdatedAt && existing.updatedAt) {
      const existingTime = new Date(existing.updatedAt).getTime();
      const expectedTime = new Date(expectedUpdatedAt).getTime();
      if (Math.abs(existingTime - expectedTime) > 1000) {
        throw new ConcurrencyConflictError(
          'این دستور از زمان بارگذاری توسط کاربر دیگری تغییر یافته است. لطفاً صفحه را تازه‌سازی نمایید.'
        );
      }
    }

    const oldSlug = existing.slug;
    const newSlug = rawInput.slug ?? existing.slug;

    if (rawInput.slug && rawInput.slug !== oldSlug) {
      const conflict = await db.recipe.findUnique({ where: { slug: newSlug } });
      if (conflict && conflict.id !== id) {
        throw new Error(`دستور دیگری با شناسه لاتین «${newSlug}» ثبت شده است.`);
      }

      // Circular redirect loop prevention
      try {
        await db.slugRedirect.deleteMany({
          where: {
            entityType: 'RECIPE',
            oldSlug: newSlug,
          },
        });
      } catch {}

      // Create permanent 301 redirect entry
      await db.slugRedirect.create({
        data: {
          entityType: 'RECIPE',
          oldSlug,
          targetId: id,
        },
      });
    }

    const categoryIds = rawInput.categoryIds ?? (existing as any).categoryIds ?? existing.categories.map((c: any) => c.categoryId);
    const categories = await this.validateRecipeCategories(categoryIds);
    const categoryNames = categories.map((c) => c.name);

    const nameFa = rawInput.nameFa ?? existing.nameFa;
    const nameOriginal = rawInput.nameOriginal !== undefined ? rawInput.nameOriginal : existing.nameOriginal;
    const country = rawInput.country !== undefined ? rawInput.country : existing.country;
    const yieldText = rawInput.yieldText !== undefined ? rawInput.yieldText : existing.yieldText;
    const shortDescription = rawInput.shortDescription !== undefined ? rawInput.shortDescription : existing.shortDescription;
    const longDescription = rawInput.longDescription !== undefined ? rawInput.longDescription : existing.longDescription;
    const servingTypes = rawInput.servingTypes ?? existing.servingTypes;
    const ingredients = rawInput.ingredients ?? existing.ingredients ?? [];
    const steps = rawInput.steps ?? existing.steps ?? [];

    const ingredientNames = ingredients.map((i: any) => i.name);
    const ingredientNotes = ingredients.map((i: any) => i.note).filter(Boolean) as string[];

    const searchText = buildRecipeSearchText({
      nameFa,
      nameOriginal,
      country,
      yieldText,
      shortDescription,
      longDescription,
      ingredientNames,
      ingredientNotes,
      categoryNames,
    });

    const changedFields: string[] = [];
    if (rawInput.nameFa && rawInput.nameFa !== existing.nameFa) changedFields.push('nameFa');
    if (rawInput.slug && rawInput.slug !== existing.slug) changedFields.push('slug');
    if (rawInput.status && rawInput.status !== existing.status) changedFields.push('status');
    if (rawInput.servingTypes) changedFields.push('servingTypes');
    if (rawInput.ingredients) changedFields.push('ingredients');
    if (rawInput.steps) changedFields.push('steps');

    // Clean up old mainImage files and orphan asset if main image is being replaced
    if (rawInput.mainImageId !== undefined && rawInput.mainImageId !== existing.mainImageId) {
      if (existing.mainImageId) {
        try {
          const refs = await findMediaAssetReferences(existing.mainImageId);
          const otherRefs = refs.filter((r) => !(r.entityType === 'Recipe' && r.entityId === id));
          if (otherRefs.length === 0) {
            await deleteMediaAsset(existing.mainImageId);
          }
        } catch (cleanupErr) {
          console.warn('Non-critical: Failed to cleanup previous mainImage asset:', cleanupErr);
        }
      }
      const legacyImageUrl =
        (existing as any).imageUrl ||
        (typeof (existing as any).mainImage === 'string' ? (existing as any).mainImage : null);
      if (legacyImageUrl && typeof legacyImageUrl === 'string' && legacyImageUrl.includes('/uploads/')) {
        try {
          await deletePhysicalImageFile(legacyImageUrl);
        } catch {}
      }
    }

    const updated = await db.recipe.update({
      where: { id },
      data: {
        nameFa,
        nameOriginal,
        slug: newSlug,
        country,
        servingTypes,
        yieldText,
        shortDescription,
        longDescription,
        status: rawInput.status ?? existing.status,
        isFeatured: rawInput.isFeatured ?? existing.isFeatured,
        cardTheme: rawInput.cardTheme ?? existing.cardTheme,
        sortOrder: rawInput.sortOrder ?? existing.sortOrder,
        mainImageId: rawInput.mainImageId !== undefined ? rawInput.mainImageId : existing.mainImageId,
        focalPoint: rawInput.focalPoint !== undefined ? rawInput.focalPoint : (existing.focalPoint || 'center'),
        searchText,
        ...(rawInput.ingredients !== undefined
          ? {
              ingredients: {
                deleteMany: {},
                create: ingredients.map((ing: any, idx: number) => ({
                  name: ing.name,
                  quantityText: ing.quantityText ?? null,
                  unit: ing.unit ?? null,
                  equivalentText: ing.equivalentText ?? null,
                  isOptional: ing.isOptional ?? false,
                  note: ing.note ?? null,
                  sortOrder: ing.sortOrder ?? idx,
                })),
              },
            }
          : {}),
        ...(rawInput.steps !== undefined
          ? {
              steps: {
                deleteMany: {},
                create: steps.map((st: any, idx: number) => ({
                  text: typeof st === 'string' ? st : st.text,
                  sortOrder: typeof st === 'string' ? idx : (st.sortOrder ?? idx),
                })),
              },
            }
          : {}),
        ...(rawInput.categoryIds !== undefined
          ? {
              categories: {
                deleteMany: {},
                create: rawInput.categoryIds.map((categoryId) => ({ categoryId })),
              },
            }
          : {}),
      },
      include: { categories: true, mainImage: true, ingredients: true, steps: true },
    });

    if (rawInput.galleryAssetIds !== undefined) {
      try {
        await db.recipeGalleryItem.deleteMany({ where: { recipeId: id } });
        if (Array.isArray(rawInput.galleryAssetIds) && rawInput.galleryAssetIds.length > 0) {
          await db.recipeGalleryItem.createMany({
            data: rawInput.galleryAssetIds.map((assetId, sortOrder) => ({
              recipeId: id,
              assetId,
              sortOrder,
            })),
          });
        }
      } catch (err) {
        console.error('Failed to update recipe gallery items:', err);
      }
    }

    RecipeService.revalidateAllRecipePaths(newSlug, id);

    await recordAuditLog({
      userId,
      action: 'RECIPE_UPDATE',
      entityType: 'Recipe',
      entityId: id,
      summary: `Updated recipe «${updated.nameFa}» (changed: ${changedFields.join(', ') || 'none'})`,
    });

    return updated;
  }

  /**
   * Duplicates an existing recipe into a new draft.
   */
  static async duplicateRecipe(id: string, userId?: string) {
    const source = await db.recipe.findUniqueOrThrow({
      where: { id },
      include: { ingredients: true, steps: true, categories: true },
    });

    const allRecipes = await db.recipe.findMany({
      where: { slug: { startsWith: `${source.slug}-copy` } },
      select: { slug: true },
    });
    const existingSlugs = allRecipes.map((r) => r.slug);
    const newSlug = resolveSlugCollision(`${source.slug}-copy`, new Set(existingSlugs));

    const sourceIngredients = (source.ingredients || []).map((ing: any, idx: number) => ({
      name: ing.name,
      quantityText: ing.quantityText ?? null,
      unit: ing.unit ?? null,
      equivalentText: ing.equivalentText ?? null,
      isOptional: ing.isOptional ?? false,
      note: ing.note ?? null,
      sortOrder: ing.sortOrder ?? idx,
    }));
    const sourceSteps = (source.steps || []).map((st: any, idx: number) => ({
      text: typeof st === 'string' ? st : st.text,
      sortOrder: typeof st === 'string' ? idx : (st.sortOrder ?? idx),
    }));
    const sourceCategoryIds = (source.categories || []).map((c: any) => c.categoryId ?? c.id).filter(Boolean);

    const duplicated = await db.recipe.create({
      data: {
        nameFa: `${source.nameFa} (کپی)`,
        nameOriginal: source.nameOriginal,
        slug: newSlug,
        country: source.country,
        servingTypes: source.servingTypes || ['COLD'],
        yieldText: source.yieldText,
        shortDescription: source.shortDescription,
        longDescription: source.longDescription,
        status: 'DRAFT',
        isFeatured: false,
        cardTheme: source.cardTheme || 'AUTO',
        sortOrder: source.sortOrder ?? 0,
        mainImageId: source.mainImageId,
        focalPoint: source.focalPoint || 'center',
        searchText: source.searchText,
        ingredients: sourceIngredients.length > 0 ? { create: sourceIngredients } : undefined,
        steps: sourceSteps.length > 0 ? { create: sourceSteps } : undefined,
        categories:
          sourceCategoryIds.length > 0
            ? { create: sourceCategoryIds.map((categoryId: string) => ({ categoryId })) }
            : undefined,
      },
      include: { categories: true, mainImage: true, ingredients: true, steps: true },
    });

    RecipeService.revalidateAllRecipePaths(duplicated.slug, duplicated.id);

    await recordAuditLog({
      userId,
      action: 'RECIPE_DUPLICATE',
      entityType: 'Recipe',
      entityId: duplicated.id,
      summary: `Duplicated recipe «${source.nameFa}» into new draft «${duplicated.nameFa}» (${duplicated.slug})`,
    });

    return duplicated;
  }

  /**
   * Hard-deletes a recipe.
   */
  static async deleteRecipe(id: string, userId?: string) {
    const existing = await db.recipe.findUniqueOrThrow({ where: { id } });

    const deleted = await db.recipe.delete({ where: { id } });

    RecipeService.revalidateAllRecipePaths(existing.slug, id);

    await recordAuditLog({
      userId,
      action: 'RECIPE_DELETE',
      entityType: 'Recipe',
      entityId: id,
      summary: `Deleted recipe «${existing.nameFa}» (${existing.slug})`,
    });

    return deleted;
  }

  /**
   * Bulk deletes multiple recipes in a single operation.
   */
  static async bulkDeleteRecipes(ids: string[], userId?: string) {
    if (!ids || ids.length === 0) return { count: 0 };
    const res = await db.recipe.deleteMany({
      where: { id: { in: ids } },
    });
    const deletedCount = res?.count ?? 0;

    RecipeService.revalidateAllRecipePaths();

    await recordAuditLog({
      userId,
      action: 'RECIPE_BULK_DELETE',
      entityType: 'Recipe',
      entityId: ids.join(','),
      summary: `حذف دسته‌ای ${deletedCount} دستور پخت`,
    });

    return { count: deletedCount };
  }

  /**
   * Bulk updates recipe statuses in a single operation.
   */
  static async bulkUpdateRecipeStatus(
    ids: string[],
    status: 'PUBLISHED' | 'ARCHIVED' | 'DRAFT',
    userId?: string
  ) {
    if (!ids || ids.length === 0) return { count: 0 };
    const res = await db.recipe.updateMany({
      where: { id: { in: ids } },
      data: { status },
    });
    const updatedCount = res?.count ?? 0;

    RecipeService.revalidateAllRecipePaths();

    await recordAuditLog({
      userId,
      action: 'RECIPE_BULK_STATUS_CHANGE',
      entityType: 'Recipe',
      entityId: ids.join(','),
      summary: `تغییر وضعیت دسته‌ای ${updatedCount} دستور پخت به ${status}`,
    });

    return { count: updatedCount };
  }
}

/**
 * Product Domain Service (Phase 4, Task 2 & 5)
 * Manages Product CRUD, order options, slug redirect maintenance,
 * category isolation (PRODUCT only), search text indexing, and optimistic concurrency.
 */

import { revalidatePath, revalidateTag } from 'next/cache';
import { db } from '@/server/db/client';
import { ProductInput, productInputSchema } from '@/server/validation';
import { buildProductSearchText } from '@/server/services/search-text';
import { recordAuditLog } from '@/server/services/audit-log-service';
import { resolveSlugCollision, normalizeSearchText } from '@/lib/domain-utils';
import { uiStringsFa } from '@/content/ui-strings.fa';
import { deletePhysicalImageFile, deleteMediaAsset } from '@/server/services/media-service';
import { findMediaAssetReferences } from '@/server/services/media-reference-tracker';
import {
  normalizePrismaCreateData,
  normalizePrismaUpdateData,
  type NormalizePrismaOptions,
} from '@/server/db/prisma-normalizer';

const PRODUCT_PRISMA_OPTIONS: NormalizePrismaOptions<ProductInput & { searchText?: string }> = {
  nullableStringKeys: [
    'nameOriginal',
    'shortDescription',
    'description',
    'foodNature',
    'vitamins',
    'harvestSeason',
    'harvestPlace',
    'color',
    'usageWarning',
    'sucrose',
    'proline',
    'mainImageId',
  ],
  omitKeys: ['galleryAssetIds'],
  relations: {
    benefits: {
      kind: 'nested',
      mapItem: (b: any, idx: number) => ({
        text: typeof b === 'string' ? b.trim() : String(b?.text || '').trim(),
        sortOrder: b?.sortOrder ?? idx,
      }),
    },
    options: {
      kind: 'nested',
      mapItem: (opt: any, idx: number) => ({
        label: String(opt.label || '').trim(),
        isAvailable: opt.isAvailable ?? true,
        sortOrder: opt.sortOrder ?? idx,
      }),
    },
    categoryIds: {
      kind: 'join',
      targetKey: 'categories',
      foreignKey: 'categoryId',
    },
  },
};

export class ConcurrencyConflictError extends Error {
  constructor(message = 'این مورد از زمان باز شدن توسط کاربر دیگری ویرایش شده است.') {
    super(message);
    this.name = 'ConcurrencyConflictError';
  }
}

export interface ProductListFilters {
  search?: string;
  status?: string;
  categorySlug?: string;
  isAvailable?: boolean;
  skip?: number;
  take?: number;
}

export class ProductService {
  /**
   * Forcefully purges Next.js caches across homepage, listings, layouts, and dynamic detail pages.
   */
  static revalidateAllProductPaths(slug?: string, id?: string) {
    try {
      revalidateTag('products', 'max');
      if (id) {
        revalidateTag(`product-${id}`, 'max');
      }
      revalidatePath('/', 'layout');
      revalidatePath('/products', 'layout');
      revalidatePath('/recipes', 'layout');
      revalidatePath('/bk-portal/products', 'layout');
      revalidatePath('/');
      revalidatePath('/products');
      revalidatePath('/recipes');
      revalidatePath('/bk-portal/products');
      if (slug) {
        revalidatePath(`/products/${slug}`);
      }
    } catch {}
  }

  /**
   * Validates that all categoryIds belong strictly to PRODUCT categories.
   */
  static async validateProductCategories(categoryIds: string[], requireActive = false): Promise<{ id: string; name: string }[]> {
    if (!categoryIds || categoryIds.length === 0) return [];

    const categories = await db.category.findMany({
      where: { id: { in: categoryIds } },
    });

    for (const cat of categories) {
      if (cat.type !== 'PRODUCT') {
        throw new Error(
          `${uiStringsFa.validation.categoryTypeMismatch}: دسته‌بندی «${cat.name}» از نوع محصول نیست.`
        );
      }
      if (requireActive && cat.status === 'ARCHIVED') {
        throw new Error(`دسته‌بندی «${cat.name}» بایگانی شده است و نمی‌تواند به محصول جدید تخصیص یابد.`);
      }
    }

    return categories.map((c: any) => ({ id: c.id, name: c.name }));
  }

  /**
   * Lists products with comprehensive filtering and option count calculation.
   */
  static async listProducts(filters: ProductListFilters = {}) {
    const where: any = {};

    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.isAvailable !== undefined) {
      where.isAvailable = filters.isAvailable;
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

    const items = await db.product.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
      skip: filters.skip,
      take: filters.take,
      include: {
        categories: true,
        mainImage: true,
        options: true,
        _count: {
          select: { options: true },
        },
      },
    });

    const totalCount = await db.product.count({ where });

    return {
      items: items.map((p: any) => ({
        ...p,
        optionCount: Array.isArray(p.options)
          ? p.options.length
          : (p._count?.options ?? 0),
      })),
      totalCount,
    };
  }

  /**
   * Gets single product by ID with full relations.
   */
  static async getProductById(id: string) {
    return await db.product.findUnique({
      where: { id },
      include: {
        categories: true,
        benefits: { orderBy: { sortOrder: 'asc' } },
        options: { orderBy: { sortOrder: 'asc' } },
        mainImage: true,
        gallery: { include: { asset: true }, orderBy: { sortOrder: 'asc' } },
      },
    });
  }

  /**
   * Creates a new product, validating categories, checking slug uniqueness,
   * building searchText, and recording an audit entry.
   */
  static async createProduct(rawInput: ProductInput, userId?: string) {
    const validated = productInputSchema.parse(rawInput);

    // Enforce category constraint: PRODUCT categories only (active only for new creations)
    const categories = await this.validateProductCategories(validated.categoryIds, true);
    const categoryNames = categories.map((c) => c.name);

    // Slug uniqueness check
    const existingSlug = await db.product.findUnique({ where: { slug: validated.slug } });
    if (existingSlug) {
      throw new Error(`محصولی با شناسه لاتین «${validated.slug}» از قبل وجود دارد.`);
    }

    // Compute normalized search text
    const searchText = buildProductSearchText({
      nameFa: validated.nameFa,
      nameOriginal: validated.nameOriginal,
      foodNature: validated.foodNature,
      vitamins: validated.vitamins,
      harvestSeason: validated.harvestSeason,
      harvestPlace: validated.harvestPlace,
      color: validated.color,
      usageWarning: validated.usageWarning,
      benefits: validated.benefits,
      categoryNames,
    });

    const created = await db.$transaction(async (tx: any) => {
      try {
        await tx.slugRedirect.deleteMany({
          where: {
            entityType: 'PRODUCT',
            oldSlug: validated.slug,
          },
        });
      } catch {}

      const prod = await tx.product.create({
        data: {
          nameFa: validated.nameFa,
          nameOriginal: validated.nameOriginal || null,
          slug: validated.slug,
          status: validated.status,
          isAvailable: validated.isAvailable,
          isFeatured: validated.isFeatured,
          cardTheme: validated.cardTheme,
          sortOrder: validated.sortOrder,
          shortDescription: validated.shortDescription || null,
          description: validated.description || null,
          foodNature: validated.foodNature || null,
          vitamins: validated.vitamins || null,
          harvestSeason: validated.harvestSeason || null,
          harvestPlace: validated.harvestPlace || null,
          color: validated.color || null,
          usageWarning: validated.usageWarning || null,
          sucrose: validated.sucrose || null,
          proline: validated.proline || null,
          mainImageId: validated.mainImageId || null,
          focalPoint: validated.focalPoint || 'center',
          searchText,
          benefits:
            validated.benefits.length > 0
              ? { create: validated.benefits.map((text, sortOrder) => ({ text, sortOrder })) }
              : undefined,
          options:
            validated.options.length > 0
              ? {
                  create: validated.options.map((opt, idx) => ({
                    ...(opt.id ? { id: opt.id } : {}),
                    label: opt.label,
                    isAvailable: opt.isAvailable,
                    sortOrder: opt.sortOrder ?? idx,
                  })),
                }
              : undefined,
          categories:
            validated.categoryIds.length > 0
              ? { create: validated.categoryIds.map((categoryId) => ({ categoryId })) }
              : undefined,
        },
        include: { categories: true, mainImage: true, benefits: true, options: true },
      });

      if (validated.galleryAssetIds && validated.galleryAssetIds.length > 0) {
        await tx.productGalleryItem.createMany({
          data: validated.galleryAssetIds.map((assetId, sortOrder) => ({
            productId: prod.id,
            assetId,
            sortOrder,
          })),
        });
      }

      return prod;
    });

    ProductService.revalidateAllProductPaths(created.slug, created.id);

    await recordAuditLog({
      userId,
      action: 'PRODUCT_CREATE',
      entityType: 'Product',
      entityId: created.id,
      summary: `Created product «${created.nameFa}» (${created.slug}) with ${validated.options.length} options`,
    });

    return created;
  }

  /**
   * Updates an existing product with optimistic concurrency conflict detection
   * and automatic SlugRedirect generation upon slug changes.
   */
  static async updateProduct(
    id: string,
    rawInput: Partial<ProductInput>,
    expectedUpdatedAt?: string | Date,
    userId?: string
  ) {
    const validatedPartial = productInputSchema.partial().parse(rawInput);

    const existing = await db.product.findUniqueOrThrow({
      where: { id },
      include: { categories: true, benefits: true, options: true },
    });

    // Optimistic Concurrency Control
    if (expectedUpdatedAt && existing.updatedAt) {
      const existingTime = new Date(existing.updatedAt).getTime();
      const expectedTime = new Date(expectedUpdatedAt).getTime();
      if (existingTime !== expectedTime) {
        throw new ConcurrencyConflictError(
          'این محصول از زمان بارگذاری توسط کاربر دیگری تغییر یافته است. لطفاً صفحه را تازه‌سازی نمایید.'
        );
      }
    }

    // Slug Redirect Maintenance
    const oldSlug = existing.slug;
    const newSlug = rawInput.slug ?? existing.slug;

    const categoryIds = rawInput.categoryIds ?? existing.categories.map((c: any) => c.categoryId);
    const categories = await this.validateProductCategories(categoryIds);
    const categoryNames = categories.map((c) => c.name);

    const nameFa = rawInput.nameFa ?? existing.nameFa;
    const nameOriginal = rawInput.nameOriginal !== undefined ? rawInput.nameOriginal : existing.nameOriginal;
    const foodNature = rawInput.foodNature !== undefined ? rawInput.foodNature : existing.foodNature;
    const vitamins = rawInput.vitamins !== undefined ? rawInput.vitamins : existing.vitamins;
    const harvestSeason = rawInput.harvestSeason !== undefined ? rawInput.harvestSeason : existing.harvestSeason;
    const harvestPlace = rawInput.harvestPlace !== undefined ? rawInput.harvestPlace : existing.harvestPlace;
    const color = rawInput.color !== undefined ? rawInput.color : existing.color;
    const usageWarning = rawInput.usageWarning !== undefined ? rawInput.usageWarning : existing.usageWarning;
    const sucrose = rawInput.sucrose !== undefined ? rawInput.sucrose : existing.sucrose;
    const proline = rawInput.proline !== undefined ? rawInput.proline : existing.proline;
    const benefits = rawInput.benefits ?? ((existing as any).benefits || []).map((b: any) => typeof b === 'string' ? b : b.text);
    const options = rawInput.options ?? ((existing as any).options || []);

    const searchText = buildProductSearchText({
      nameFa,
      nameOriginal,
      foodNature,
      vitamins,
      harvestSeason,
      harvestPlace,
      color,
      usageWarning,
      benefits,
      categoryNames,
    });

    // Changed field detection for audit log
    const changedFields: string[] = [];
    if (rawInput.nameFa && rawInput.nameFa !== existing.nameFa) changedFields.push('nameFa');
    if (rawInput.slug && rawInput.slug !== existing.slug) changedFields.push('slug');
    if (rawInput.status && rawInput.status !== existing.status) changedFields.push('status');
    if (rawInput.isAvailable !== undefined && rawInput.isAvailable !== existing.isAvailable) changedFields.push('isAvailable');
    if (rawInput.sucrose !== undefined && rawInput.sucrose !== existing.sucrose) changedFields.push('sucrose');
    if (rawInput.proline !== undefined && rawInput.proline !== existing.proline) changedFields.push('proline');
    if (rawInput.options) changedFields.push('options');
    if (rawInput.benefits) changedFields.push('benefits');
    if (rawInput.galleryAssetIds) changedFields.push('gallery');

    let updated: any;
    try {
      updated = await db.$transaction(async (tx: any) => {
        if (rawInput.slug && rawInput.slug !== oldSlug) {
          const conflict = await tx.product.findUnique({ where: { slug: newSlug } });
          if (conflict && conflict.id !== id) {
            throw new Error(`محصول دیگری با شناسه لاتین «${newSlug}» ثبت شده است.`);
          }

          try {
            await tx.slugRedirect.deleteMany({
              where: {
                entityType: 'PRODUCT',
                oldSlug: newSlug,
              },
            });
          } catch {}

          await tx.slugRedirect.create({
            data: {
              entityType: 'PRODUCT',
              oldSlug,
              targetId: id,
            },
          });
        }

        const prod = await tx.product.update({
          where: {
            id,
            ...(existing.updatedAt ? { updatedAt: existing.updatedAt } : {}),
          },
          data: {
            nameFa,
            nameOriginal,
            slug: newSlug,
            status: rawInput.status ?? existing.status,
            isAvailable: rawInput.isAvailable ?? existing.isAvailable,
            isFeatured: rawInput.isFeatured ?? existing.isFeatured,
            cardTheme: rawInput.cardTheme ?? existing.cardTheme,
            sortOrder: rawInput.sortOrder ?? existing.sortOrder,
            shortDescription: rawInput.shortDescription !== undefined ? rawInput.shortDescription : existing.shortDescription,
            description: rawInput.description !== undefined ? rawInput.description : existing.description,
            foodNature,
            vitamins,
            harvestSeason,
            harvestPlace,
            color,
            usageWarning,
            sucrose,
            proline,
            mainImageId: rawInput.mainImageId !== undefined ? rawInput.mainImageId : existing.mainImageId,
            focalPoint: rawInput.focalPoint !== undefined ? rawInput.focalPoint : (existing.focalPoint || 'center'),
            searchText,
            ...(rawInput.benefits !== undefined
              ? {
                  benefits: {
                    deleteMany: {},
                    create: benefits.map((text: string, sortOrder: number) => ({ text, sortOrder })),
                  },
                }
              : {}),
            ...(rawInput.options !== undefined
              ? {
                  options: {
                    deleteMany: {},
                    create: options.map((opt: any, idx: number) => ({
                      ...(opt.id ? { id: opt.id } : {}),
                      label: opt.label,
                      isAvailable: opt.isAvailable ?? true,
                      sortOrder: opt.sortOrder ?? idx,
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
          include: { categories: true, mainImage: true, benefits: true, options: true },
        });

        if (rawInput.galleryAssetIds !== undefined) {
          await tx.productGalleryItem.deleteMany({ where: { productId: id } });
          if (Array.isArray(rawInput.galleryAssetIds) && rawInput.galleryAssetIds.length > 0) {
            await tx.productGalleryItem.createMany({
              data: rawInput.galleryAssetIds.map((assetId, sortOrder) => ({
                productId: id,
                assetId,
                sortOrder,
              })),
            });
          }
        }

        return prod;
      });
    } catch (err: any) {
      if (err?.code === 'P2025') {
        throw new ConcurrencyConflictError(
          'این محصول از زمان بارگذاری توسط کاربر دیگری تغییر یافته است. لطفاً صفحه را تازه‌سازی نمایید.'
        );
      }
      throw err;
    }

    // Clean up old mainImage files and orphan asset ONLY AFTER DB transaction succeeds
    if (rawInput.mainImageId !== undefined && rawInput.mainImageId !== existing.mainImageId) {
      if (existing.mainImageId) {
        try {
          const refs = await findMediaAssetReferences(existing.mainImageId);
          const otherRefs = refs.filter((r) => !(r.entityType === 'Product' && r.entityId === id));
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

    ProductService.revalidateAllProductPaths(newSlug, id);

    await recordAuditLog({
      userId,
      action: 'PRODUCT_UPDATE',
      entityType: 'Product',
      entityId: id,
      summary: `Updated product «${updated.nameFa}» (changed: ${changedFields.join(', ') || 'none'})`,
    });

    return updated;
  }

  /**
   * Quick toggle of product availability from list view.
   */
  static async toggleProductAvailability(id: string, isAvailable: boolean, userId?: string) {
    const existing = await db.product.findUniqueOrThrow({ where: { id } });

    const updated = await db.product.update({
      where: { id },
      data: { isAvailable },
    });

    ProductService.revalidateAllProductPaths(existing.slug, id);

    await recordAuditLog({
      userId,
      action: 'PRODUCT_AVAILABILITY_CHANGE',
      entityType: 'Product',
      entityId: id,
      summary: `Changed product «${existing.nameFa}» availability to ${isAvailable ? 'موجود' : 'ناموجود'}`,
    });

    return updated;
  }

  /**
   * Duplicates an existing product, copying order options and benefits in DRAFT mode.
   */
  static async duplicateProduct(id: string, userId?: string) {
    const source = await db.product.findUniqueOrThrow({
      where: { id },
      include: { options: true, benefits: true, categories: true },
    });

    const allProducts = await db.product.findMany({
      where: { slug: { startsWith: `${source.slug}-copy` } },
      select: { slug: true },
    });
    const existingSlugs = allProducts.map((p) => p.slug);
    const newSlug = resolveSlugCollision(`${source.slug}-copy`, new Set(existingSlugs));

    const sourceBenefits = (source.benefits || []).map((b: any, idx: number) => ({
      text: typeof b === 'string' ? b : b.text,
      sortOrder: typeof b === 'string' ? idx : (b.sortOrder ?? idx),
    }));
    const sourceOptions = (source.options || []).map((o: any, idx: number) => ({
      label: o.label,
      isAvailable: o.isAvailable ?? true,
      sortOrder: o.sortOrder ?? idx,
    }));
    const sourceCategoryIds = (source.categories || []).map((c: any) => c.categoryId ?? c.id).filter(Boolean);

    const duplicated = await db.product.create({
      data: {
        nameFa: `${source.nameFa} (کپی)`,
        nameOriginal: source.nameOriginal,
        slug: newSlug,
        status: 'DRAFT',
        isAvailable: source.isAvailable,
        isFeatured: false,
        cardTheme: source.cardTheme || 'AUTO',
        sortOrder: source.sortOrder ?? 0,
        shortDescription: source.shortDescription,
        description: source.description,
        foodNature: source.foodNature,
        vitamins: source.vitamins,
        harvestSeason: source.harvestSeason,
        harvestPlace: source.harvestPlace,
        color: source.color,
        usageWarning: source.usageWarning,
        sucrose: source.sucrose,
        proline: source.proline,
        mainImageId: source.mainImageId,
        focalPoint: source.focalPoint || 'center',
        searchText: source.searchText,
        benefits: sourceBenefits.length > 0 ? { create: sourceBenefits } : undefined,
        options: sourceOptions.length > 0 ? { create: sourceOptions } : undefined,
        categories:
          sourceCategoryIds.length > 0
            ? { create: sourceCategoryIds.map((categoryId: string) => ({ categoryId })) }
            : undefined,
      },
      include: { categories: true, mainImage: true, benefits: true, options: true },
    });

    ProductService.revalidateAllProductPaths(duplicated.slug, duplicated.id);

    await recordAuditLog({
      userId,
      action: 'PRODUCT_DUPLICATE',
      entityType: 'Product',
      entityId: duplicated.id,
      summary: `Duplicated product «${source.nameFa}» into new draft «${duplicated.nameFa}» (${duplicated.slug})`,
    });

    return duplicated;
  }

  /**
   * Hard-deletes a product after confirmation.
   */
  static async deleteProduct(id: string, userId?: string) {
    const existing = await db.product.findUniqueOrThrow({ where: { id } });

    const deleted = await db.product.delete({ where: { id } });

    ProductService.revalidateAllProductPaths(existing.slug, id);

    await recordAuditLog({
      userId,
      action: 'PRODUCT_DELETE',
      entityType: 'Product',
      entityId: id,
      summary: `Deleted product «${existing.nameFa}» (${existing.slug})`,
    });

    return deleted;
  }

  /**
   * Bulk deletes multiple products in a single operation.
   */
  static async bulkDeleteProducts(ids: string[], userId?: string) {
    if (!ids || ids.length === 0) return { count: 0 };
    const res = await db.product.deleteMany({
      where: { id: { in: ids } },
    });
    const deletedCount = res?.count ?? 0;

    ProductService.revalidateAllProductPaths();

    await recordAuditLog({
      userId,
      action: 'PRODUCT_BULK_DELETE',
      entityType: 'Product',
      entityId: ids.join(','),
      summary: `حذف دسته‌ای ${deletedCount} محصول`,
    });

    return { count: deletedCount };
  }

  /**
   * Bulk updates product availability in a single operation.
   */
  static async bulkToggleProductAvailability(ids: string[], isAvailable: boolean, userId?: string) {
    if (!ids || ids.length === 0) return { count: 0 };
    const res = await db.product.updateMany({
      where: { id: { in: ids } },
      data: { isAvailable },
    });
    const updatedCount = res?.count ?? 0;

    ProductService.revalidateAllProductPaths();

    await recordAuditLog({
      userId,
      action: 'PRODUCT_BULK_AVAILABILITY_CHANGE',
      entityType: 'Product',
      entityId: ids.join(','),
      summary: `تغییر وضعیت موجودی دسته‌ای ${updatedCount} محصول به ${isAvailable ? 'موجود' : 'ناموجود'}`,
    });

    return { count: updatedCount };
  }
}

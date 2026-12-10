/**
 * Product Server Actions (Phase 4, Task 2)
 * Admin-protected actions for product CRUD, order options, and availability toggle.
 */

'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/server/auth/require-admin';
import { ProductService } from '@/server/services/product-service';
import { ProductInput, productInputSchema, pickProvidedKeys } from '@/server/validation';

const idSchema = z.string().trim().min(1).max(100);
const idsSchema = z.array(idSchema).min(1).max(100);
const productUpdateInputSchema = productInputSchema.partial();

function revalidateProductPaths(slug?: string) {
  try {
    revalidatePath('/', 'layout');
    revalidatePath('/products', 'layout');
    revalidatePath('/recipes', 'layout');
    revalidatePath('/admin/products', 'layout');
    revalidatePath('/');
    revalidatePath('/products');
    revalidatePath('/recipes');
    revalidatePath('/admin/products');
    if (slug) {
      revalidatePath(`/products/${slug}`);
    }
  } catch {}
}

export async function createProductAction(input: ProductInput) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const validated = productInputSchema.parse(input);
    const product = await ProductService.createProduct(validated, user.id);
    revalidateProductPaths(product?.slug);
    return { success: true, data: product };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در ایجاد محصول' };
  }
}

export async function updateProductAction(params: {
  id: string;
  input: Partial<ProductInput>;
  expectedUpdatedAt?: string | Date;
}) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const validId = idSchema.parse(params?.id);
    const validInput = pickProvidedKeys(productUpdateInputSchema.parse(params?.input), params?.input);
    const product = await ProductService.updateProduct(
      validId,
      validInput,
      params.expectedUpdatedAt,
      user.id
    );
    revalidateProductPaths(product?.slug);
    return { success: true, data: product };
  } catch (err: any) {
    const isConflict = err.name === 'ConcurrencyConflictError' || err?.message?.includes('دیگری ویرایش شده است');
    return { success: false, error: err.message || 'خطا در به‌روزرسانی محصول', isConflict };
  }
}

export async function toggleProductAvailabilityAction(params: {
  id: string;
  isAvailable: boolean;
}) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const valid = z.object({ id: idSchema, isAvailable: z.boolean() }).parse(params);
    const product = await ProductService.toggleProductAvailability(
      valid.id,
      valid.isAvailable,
      user.id
    );
    revalidateProductPaths(product?.slug);
    return { success: true, data: product };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در تغییر وضعیت موجودی' };
  }
}

export async function duplicateProductAction(id: string) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const validId = idSchema.parse(id);
    const duplicated = await ProductService.duplicateProduct(validId, user.id);
    revalidateProductPaths(duplicated?.slug);
    return { success: true, data: duplicated };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در کپی محصول' };
  }
}

export async function bulkDeleteProductsAction(ids: string[]) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const validIds = idsSchema.parse(ids);
    const res = await ProductService.bulkDeleteProducts(validIds, user.id);
    revalidateProductPaths();
    return { success: true, data: res };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در حذف دسته‌ای محصولات' };
  }
}

export async function bulkToggleProductAvailabilityAction(params: {
  ids: string[];
  isAvailable: boolean;
}) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const valid = z.object({ ids: idsSchema, isAvailable: z.boolean() }).parse(params);
    const res = await ProductService.bulkToggleProductAvailability(
      valid.ids,
      valid.isAvailable,
      user.id
    );
    revalidateProductPaths();
    return { success: true, data: res };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در به‌روزرسانی دسته‌ای موجودی' };
  }
}

export async function deleteProductAction(id: string) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const validId = idSchema.parse(id);
    const deleted = await ProductService.deleteProduct(validId, user.id);
    revalidateProductPaths(deleted?.slug);
    return { success: true, data: deleted };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در حذف محصول' };
  }
}

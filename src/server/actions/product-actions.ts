/**
 * Product Server Actions (Phase 4, Task 2)
 * Admin-protected actions for product CRUD, order options, and availability toggle.
 */

'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/server/auth/require-admin';
import { ProductService } from '@/server/services/product-service';
import { ProductInput } from '@/server/validation';
import { actionFailure, actionSuccess } from '@/server/errors/normalize-error';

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
    const product = await ProductService.createProduct(input, user.id);
    revalidateProductPaths(product?.slug);
    return actionSuccess(product);
  } catch (err: unknown) {
    return actionFailure(err, 'خطا در ایجاد محصول');
  }
}

export async function updateProductAction(params: {
  id: string;
  input: Partial<ProductInput>;
  expectedUpdatedAt?: string | Date;
}) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const product = await ProductService.updateProduct(
      params.id,
      params.input,
      params.expectedUpdatedAt,
      user.id
    );
    revalidateProductPaths(product?.slug);
    return actionSuccess(product);
  } catch (err: unknown) {
    return actionFailure(err, 'خطا در به‌روزرسانی محصول');
  }
}

export async function toggleProductAvailabilityAction(params: {
  id: string;
  isAvailable: boolean;
}) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const product = await ProductService.toggleProductAvailability(
      params.id,
      params.isAvailable,
      user.id
    );
    revalidateProductPaths(product?.slug);
    return actionSuccess(product);
  } catch (err: unknown) {
    return actionFailure(err, 'خطا در تغییر وضعیت موجودی');
  }
}

export async function duplicateProductAction(id: string) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const duplicated = await ProductService.duplicateProduct(id, user.id);
    revalidateProductPaths(duplicated?.slug);
    return actionSuccess(duplicated);
  } catch (err: unknown) {
    return actionFailure(err, 'خطا در کپی محصول');
  }
}

export async function bulkDeleteProductsAction(ids: string[]) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const res = await ProductService.bulkDeleteProducts(ids, user.id);
    revalidateProductPaths();
    return actionSuccess(res);
  } catch (err: unknown) {
    return actionFailure(err, 'خطا در حذف دسته‌ای محصولات');
  }
}

export async function bulkToggleProductAvailabilityAction(params: {
  ids: string[];
  isAvailable: boolean;
}) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const res = await ProductService.bulkToggleProductAvailability(
      params.ids,
      params.isAvailable,
      user.id
    );
    revalidateProductPaths();
    return actionSuccess(res);
  } catch (err: unknown) {
    return actionFailure(err, 'خطا در به‌روزرسانی دسته‌ای موجودی');
  }
}

export async function deleteProductAction(id: string) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const deleted = await ProductService.deleteProduct(id, user.id);
    revalidateProductPaths(deleted?.slug);
    return actionSuccess(deleted);
  } catch (err: unknown) {
    return actionFailure(err, 'خطا در حذف محصول');
  }
}

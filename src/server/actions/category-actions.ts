/**
 * Category Server Actions (Phase 4, Task 1)
 * Admin-protected actions for category lifecycle.
 */

'use server';

import { z } from 'zod';
import { requireAdmin } from '@/server/auth/require-admin';
import { CategoryService } from '@/server/services/category-service';
import { CategoryInput, categoryInputSchema, pickProvidedKeys } from '@/server/validation';

const idSchema = z.string().trim().min(1).max(100);
const categoryUpdateSchema = categoryInputSchema.partial();

export async function createCategoryAction(input: CategoryInput) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const validated = categoryInputSchema.parse(input);
    const category = await CategoryService.createCategory(validated, user.id);
    return { success: true, data: category };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در ایجاد دسته‌بندی' };
  }
}

export async function updateCategoryAction(params: { id: string; input: Partial<CategoryInput> }) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const validId = idSchema.parse(params?.id);
    const validInput = pickProvidedKeys(categoryUpdateSchema.parse(params?.input), params?.input);
    const category = await CategoryService.updateCategory(validId, validInput, user.id);
    return { success: true, data: category };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در ویرایش دسته‌بندی' };
  }
}

export async function toggleCategoryStatusAction(params: { id: string; status: 'ACTIVE' | 'ARCHIVED' }) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const valid = z.object({ id: idSchema, status: z.enum(['ACTIVE', 'ARCHIVED']) }).parse(params);
    const category = await CategoryService.toggleCategoryStatus(valid.id, valid.status, user.id);
    return { success: true, data: category };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در تغییر وضعیت دسته‌بندی' };
  }
}

export async function deleteCategoryAction(id: string) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const validId = idSchema.parse(id);
    const category = await CategoryService.deleteCategory(validId, user.id);
    return { success: true, data: category };
  } catch (err: any) {
    return { success: false, error: err.message || 'خطا در حذف دسته‌بندی' };
  }
}

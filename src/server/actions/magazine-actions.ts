'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/server/auth/require-admin';

const articleIdSchema = z.string().trim().min(1).max(100);
const articleStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
import {
  createMagazineArticleSchema,
  updateMagazineArticleSchema,
  reorderMagazineArticlesSchema,
} from '@/server/validation/magazine-schemas';
import {
  createMagazineArticle,
  updateMagazineArticle,
  deleteMagazineArticle,
  reorderMagazineArticles,
  toggleMagazineArticleStatus,
} from '@/server/services/magazine-service';
import { actionFailure, actionSuccess } from '@/server/errors/normalize-error';

export async function createMagazineArticleAction(rawInput: unknown) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const validated = createMagazineArticleSchema.parse(rawInput);
    const data = await createMagazineArticle(validated, admin.user.id);

    revalidatePath('/magazine');
    revalidatePath(`/magazine/${data.slug}`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/');
    return actionSuccess(data);
  } catch (err: unknown) {
    console.error('createMagazineArticleAction error:', err);
    return actionFailure(err, 'خطا در ثبت مقاله مجله علمی.');
  }
}

export async function updateMagazineArticleAction(id: string, rawInput: unknown) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const rawObj = rawInput && typeof rawInput === 'object' ? rawInput : {};
    const validated = updateMagazineArticleSchema.parse({ ...rawObj, id });
    const data = await updateMagazineArticle(id, validated, admin.user.id);

    revalidatePath('/magazine');
    revalidatePath(`/magazine/${data.slug}`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/');
    return actionSuccess(data);
  } catch (err: unknown) {
    console.error('updateMagazineArticleAction error:', err);
    return actionFailure(err, 'خطا در ویرایش مقاله مجله علمی.');
  }
}

export async function deleteMagazineArticleAction(id: string) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const validId = articleIdSchema.parse(id);
    const data = await deleteMagazineArticle(validId, admin.user.id);

    revalidatePath('/magazine');
    revalidatePath('/sitemap.xml');
    revalidatePath('/');
    return actionSuccess(data);
  } catch (err: unknown) {
    console.error('deleteMagazineArticleAction error:', err);
    return actionFailure(err, 'خطا در حذف مقاله مجله علمی.');
  }
}

export async function toggleMagazineArticleStatusAction(
  id: string,
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const valid = z.object({ id: articleIdSchema, status: articleStatusSchema }).parse({ id, status });
    const data = await toggleMagazineArticleStatus(valid.id, valid.status, admin.user.id);

    revalidatePath('/magazine');
    revalidatePath('/sitemap.xml');
    revalidatePath('/');
    return actionSuccess(data);
  } catch (err: unknown) {
    console.error('toggleMagazineArticleStatusAction error:', err);
    return actionFailure(err, 'خطا در تغییر وضعیت مقاله.');
  }
}

export async function reorderMagazineArticlesAction(rawInput: unknown) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const validated = reorderMagazineArticlesSchema.parse(rawInput);
    await reorderMagazineArticles(validated.items, admin.user.id);

    revalidatePath('/magazine');
    revalidatePath('/');
    return actionSuccess();
  } catch (err: unknown) {
    console.error('reorderMagazineArticlesAction error:', err);
    return actionFailure(err, 'خطا در مرتب‌سازی مقالات مجله علمی.');
  }
}

'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/server/auth/require-admin';

const faqIdSchema = z.string().trim().min(1).max(100);
import {
  createFaqSchema,
  updateFaqSchema,
  reorderFaqsSchema,
} from '@/server/validation/faq-schemas';
import {
  createFaqItem,
  updateFaqItem,
  deleteFaqItem,
  reorderFaqItems,
  toggleFaqPublishStatus,
} from '@/server/services/faq-service';
import { actionFailure, actionSuccess } from '@/server/errors/normalize-error';

export async function createFaqAction(rawInput: unknown) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const validated = createFaqSchema.parse(rawInput);
    const data = await createFaqItem(validated, admin.user.id);

    revalidatePath('/faq');
    revalidatePath('/');
    return actionSuccess(data);
  } catch (err: unknown) {
    console.error('createFaqAction error:', err);
    return actionFailure(err, 'خطا در ایجاد پرسش متداول.');
  }
}

export async function updateFaqAction(id: string, rawInput: unknown) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const rawObj = rawInput && typeof rawInput === 'object' ? rawInput : {};
    const validated = updateFaqSchema.parse({ ...rawObj, id });
    const data = await updateFaqItem(id, validated, admin.user.id);

    revalidatePath('/faq');
    revalidatePath('/');
    return actionSuccess(data);
  } catch (err: unknown) {
    console.error('updateFaqAction error:', err);
    return actionFailure(err, 'خطا در ویرایش پرسش متداول.');
  }
}

export async function deleteFaqAction(id: string) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const validId = faqIdSchema.parse(id);
    const data = await deleteFaqItem(validId, admin.user.id);

    revalidatePath('/faq');
    revalidatePath('/');
    return actionSuccess(data);
  } catch (err: unknown) {
    console.error('deleteFaqAction error:', err);
    return actionFailure(err, 'خطا در حذف پرسش متداول.');
  }
}

export async function reorderFaqsAction(rawInput: unknown) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const validated = reorderFaqsSchema.parse(rawInput);
    await reorderFaqItems(validated.items, admin.user.id);

    revalidatePath('/faq');
    revalidatePath('/');
    return actionSuccess();
  } catch (err: unknown) {
    console.error('reorderFaqsAction error:', err);
    return actionFailure(err, 'خطا در مرتب‌سازی پرسش‌های متداول.');
  }
}

export async function toggleFaqPublishAction(id: string, isPublished: boolean) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const valid = z.object({ id: faqIdSchema, isPublished: z.boolean() }).parse({ id, isPublished });
    const data = await toggleFaqPublishStatus(valid.id, valid.isPublished, admin.user.id);

    revalidatePath('/faq');
    revalidatePath('/');
    return actionSuccess(data);
  } catch (err: unknown) {
    console.error('toggleFaqPublishAction error:', err);
    return actionFailure(err, 'خطا در تغییر وضعیت انتشار.');
  }
}

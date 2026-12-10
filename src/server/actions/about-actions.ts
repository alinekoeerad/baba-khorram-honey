'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/server/auth/require-admin';
import {
  aboutPageContentSchema,
  DEFAULT_ABOUT_CONTENT,
  type AboutPageContent,
} from '@/lib/about-content';
import { updateAboutPageContent } from '@/server/services/about-service';
import { getSafeActionErrorMessage } from '@/server/actions/admin-action-wrapper';

export async function updateAboutPageAction(rawInput: unknown) {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const validated: AboutPageContent = aboutPageContentSchema.parse(rawInput);
    const saved = await updateAboutPageContent(validated, admin.user.id);

    revalidatePath('/about');
    revalidatePath('/admin/about');
    return { success: true as const, data: saved };
  } catch (err: unknown) {
    console.error('updateAboutPageAction error:', err);
    return {
      success: false as const,
      error: getSafeActionErrorMessage(err, 'خطا در ذخیره محتوای صفحه درباره ما.'),
    };
  }
}

export async function resetAboutPageAction() {
  try {
    const admin = await requireAdmin({ allowRedirect: false });
    const saved = await updateAboutPageContent(DEFAULT_ABOUT_CONTENT, admin.user.id);

    revalidatePath('/about');
    revalidatePath('/admin/about');
    return { success: true as const, data: saved };
  } catch (err: unknown) {
    console.error('resetAboutPageAction error:', err);
    return {
      success: false as const,
      error: getSafeActionErrorMessage(err, 'خطا در بازگردانی محتوای پیش‌فرض درباره ما.'),
    };
  }
}

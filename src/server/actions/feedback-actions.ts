/**
 * Feedback Server Actions
 * Handles public submissions with rate limiting & honeypot,
 * and admin management actions (list, update status, delete).
 */

'use server';

import crypto from 'crypto';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { db } from '@/server/db/client';
import { requireAdmin } from '@/server/auth/require-admin';
import { checkRateLimit, getClientIpFromHeaders } from '@/lib/rate-limit';
import { validateAndNormalizeIranianMobile, normalizeDigits, getCurrentPersianYear } from '@/lib/domain-utils';
import { recordAuditLog } from '@/server/services/audit-log-service';
import { getSafeActionErrorMessage } from '@/server/actions/admin-action-wrapper';
import {
  feedbackSubmissionSchema,
  feedbackStatusUpdateSchema,
  FeedbackSubmissionInput,
  FeedbackStatusUpdateInput,
} from '@/server/validation/feedback-schemas';

/**
 * Public action: Submit feedback or suggestion
 */
export async function submitFeedbackAction(input: FeedbackSubmissionInput) {
  try {
    // 1. Honeypot check
    if (input.honeypot && input.honeypot.trim().length > 0) {
      // Silently accept without saving to mislead automated bots
      return {
        success: true,
        trackingCode: `FB-${getCurrentPersianYear()}-` + crypto.randomBytes(3).toString('hex').toUpperCase(),
      };
    }

    // 2. Validate input
    const parseResult = feedbackSubmissionSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || 'اطلاعات وارد شده معتبر نیست.',
      };
    }

    const validData = parseResult.data;

    // 3. Rate limiting per IP (5 submissions per hour)
    let ip = '127.0.0.1';
    try {
      const headersList = await headers();
      ip = getClientIpFromHeaders(headersList);
    } catch {}

    const rateLimitKey = `feedback:${ip}`;
    const rateLimitCheck = checkRateLimit(rateLimitKey, {
      windowMs: 60 * 60 * 1000, // 1 hour
      maxAttempts: 5,
    });

    if (!rateLimitCheck.success) {
      return {
        success: false,
        error: `تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً پس از ${Math.ceil((rateLimitCheck.retryAfterSec || 60) / 60)} دقیقه مجدداً تلاش نمایید.`,
      };
    }

    // 4 & 5. Generate unique tracking code & store with unique-collision retry
    let created: { trackingCode: string } | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const randomSuffix = crypto.randomBytes(5).toString('hex').toUpperCase();
      const trackingCode = `FB-${getCurrentPersianYear()}-${randomSuffix}`;
      try {
        created = await db.feedback.create({
          data: {
            trackingCode,
            name: validData.name,
            phone: validData.phone,
            type: validData.type,
            message: validData.message,
            status: 'UNREAD',
            ip,
          },
        });
        break;
      } catch (createErr: any) {
        const msg = String(createErr?.message || '');
        const isUniqueCollision =
          createErr?.code === 'P2002' || msg.includes('unique') || msg.includes('already exists');
        if (!isUniqueCollision || attempt === 2) {
          throw createErr;
        }
      }
    }

    if (!created) {
      return {
        success: false,
        error: 'خطا در ثبت پیام. لطفاً دوباره تلاش نمایید.',
      };
    }

    return {
      success: true,
      trackingCode: created.trackingCode,
    };
  } catch (err) {
    return {
      success: false,
      error: getSafeActionErrorMessage(err, 'خطا در ثبت پیام. لطفاً دوباره تلاش نمایید.'),
    };
  }
}

/**
 * Admin action: Query feedbacks
 */
export async function getAdminFeedbacksAction(filter?: {
  status?: string;
  type?: string;
  skip?: number;
  take?: number;
}) {
  await requireAdmin({ allowRedirect: false });

  const where: any = {};
  if (filter?.status && filter.status !== 'ALL') {
    where.status = filter.status;
  }
  if (filter?.type && filter.type !== 'ALL') {
    where.type = filter.type;
  }

  const skip = Math.max(0, Math.floor(filter?.skip ?? 0));
  const take = Math.min(Math.max(1, Math.floor(filter?.take ?? 100)), 250);

  const feedbacks = await db.feedback.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip,
    take,
  });

  const unreadCount = await db.feedback.count({
    where: { status: 'UNREAD' },
  });

  return {
    success: true,
    feedbacks,
    unreadCount,
  };
}

/**
 * Admin action: Update feedback status and internal notes
 */
export async function updateFeedbackStatusAction(input: FeedbackStatusUpdateInput) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });

    const parseResult = feedbackStatusUpdateSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || 'اطلاعات وارد شده نامعتبر است.',
      };
    }

    const { id, status, adminNote, publicReply } = parseResult.data;

    const updated = await db.feedback.update({
      where: { id },
      data: {
        status,
        adminNote: adminNote !== undefined ? adminNote : undefined,
        publicReply: publicReply !== undefined ? publicReply : undefined,
      },
    });

    await recordAuditLog({
      userId: user.id,
      action: 'FEEDBACK_UPDATE',
      entityType: 'Feedback',
      entityId: id,
      summary: `Feedback «${updated.trackingCode}» status updated to ${status} by admin «${user.name || user.email}»`,
    });

    revalidatePath('/bk-portal/feedbacks');

    return {
      success: true,
      feedback: updated,
    };
  } catch (err) {
    return {
      success: false,
      error: getSafeActionErrorMessage(err, 'خطا در به‌روزرسانی وضعیت پیام.'),
    };
  }
}

/**
 * Public action: Track feedback status and read admin's public reply
 */
export async function trackFeedbackAction(input: import('@/server/validation/feedback-schemas').TrackFeedbackInput) {
  try {
    let ip = '127.0.0.1';
    try {
      const headersList = await headers();
      ip = getClientIpFromHeaders(headersList);
    } catch {}

    const rateLimitKey = `feedback-track:${ip}`;
    const rateLimitCheck = checkRateLimit(rateLimitKey, {
      windowMs: 10 * 60 * 1000,
      maxAttempts: 20,
    });

    if (!rateLimitCheck.success) {
      return {
        success: false,
        error: 'تعداد تلاش‌های پیگیری بیش از حد مجاز است. لطفاً چند دقیقه بعد امتحان فرمایید.',
      };
    }

    const { trackFeedbackSchema } = await import('@/server/validation/feedback-schemas');
    const parseResult = trackFeedbackSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || 'کد پیگیری یا شماره تماس نامعتبر است.',
      };
    }

    const normalizeFeedbackPhone = (value: string) => {
      const mobile = validateAndNormalizeIranianMobile(value);
      if (mobile.isValid && mobile.normalized) return mobile.normalized;
      return normalizeDigits(value)
        .replace(/[\s\-()]/g, '')
        .replace(/^0098/, '0')
        .replace(/^\+98/, '0')
        .replace(/^98(?=\d{10}$)/, '0')
        .replace(/^9(?=\d{9}$)/, '09');
    };

    const { trackingCode, phone } = parseResult.data;
    const rawPhone = normalizeFeedbackPhone(phone);

    const record = await db.feedback.findFirst({
      where: { trackingCode },
    });

    const genericNotFoundError =
      'پیامی با این مشخصات یافت نشد. لطفاً کد پیگیری و شماره همراه را بررسی نمایید.';

    if (!record) {
      return {
        success: false,
        error: genericNotFoundError,
      };
    }

    const recordPhone = normalizeFeedbackPhone(record.phone);
    if (recordPhone !== rawPhone) {
      return {
        success: false,
        error: genericNotFoundError,
      };
    }

    return {
      success: true,
      data: {
        trackingCode: record.trackingCode,
        status: record.status,
        type: record.type,
        createdAt: record.createdAt,
        publicReply: record.publicReply || null,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: getSafeActionErrorMessage(err, 'خطا در پیگیری پیام. لطفاً دوباره تلاش نمایید.'),
    };
  }
}

/**
 * Admin action: Delete feedback
 */
export async function deleteFeedbackAction(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });

    const deleted = await db.feedback.delete({
      where: { id },
    });

    await recordAuditLog({
      userId: user.id,
      action: 'FEEDBACK_DELETE',
      entityType: 'Feedback',
      entityId: id,
      summary: `Feedback «${deleted.trackingCode}» removed by admin «${user.name || user.email}»`,
    });

    revalidatePath('/bk-portal/feedbacks');

    return {
      success: true,
    };
  } catch (err: any) {
    return {
      success: false,
      error: getSafeActionErrorMessage(err, 'خطا در حذف پیام'),
    };
  }
}

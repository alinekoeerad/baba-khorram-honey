'use server';

/**
 * Settings & Contact Channels Server Actions (Phase 5, Task 1)
 * Admin-protected actions for site configuration and channel management.
 */

import { z } from 'zod';
import { requireAdmin } from '@/server/auth/require-admin';
import { SettingsService, type SiteSettingsData, type ContactChannelData } from '@/server/services/settings-service';
import { getSafeActionErrorMessage } from '@/server/actions/admin-action-wrapper';

const BOT_TOKEN_REGEX = /^[A-Za-z0-9:_-]{10,200}$/;

const idSchema = z.string().trim().min(1).max(100);

const channelTypeEnum = z.enum([
  'PHONE',
  'WHATSAPP',
  'TELEGRAM',
  'EITAA',
  'RUBIKA',
  'BALE',
  'INSTAGRAM',
  'YOUTUBE',
]);

const updateSiteSettingsSchema = z.object({
  siteNameFa: z.string().trim().min(1).max(120).optional(),
  siteNameEn: z.string().trim().max(120).optional().nullable(),
  tagline: z.string().trim().max(200).optional().nullable(),
  logoId: z.string().trim().max(100).optional().nullable(),
  footerLogoId: z.string().trim().max(100).optional().nullable(),
  ogImageId: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  workingHours: z.string().trim().max(200).optional().nullable(),
  latitude: z.union([z.number(), z.string().max(30)]).optional().nullable(),
  longitude: z.union([z.number(), z.string().max(30)]).optional().nullable(),
  mapZoom: z.union([z.number(), z.string().max(10)]).optional().nullable(),
  copyrightText: z.string().trim().max(300).optional().nullable(),
  seoTitle: z.string().trim().max(150).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
  cartEnabled: z.boolean().optional(),
  cartNotice: z.string().trim().max(500).optional(),
  orderIntroText: z.string().trim().max(200).optional().nullable(),
  orderOutroText: z.string().trim().max(200).optional().nullable(),
  baleBotToken: z.string().trim().max(200).optional().nullable(),
  baleChatId: z.string().trim().max(100).optional().nullable(),
  eitaaBotToken: z.string().trim().max(200).optional().nullable(),
  eitaaChatId: z.string().trim().max(100).optional().nullable(),
});

const createContactChannelSchema = z.object({
  type: channelTypeEnum,
  value: z.string().trim().min(1).max(200),
  label: z.string().trim().max(100).optional().nullable(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  showInContactBar: z.boolean().optional(),
  showInFooter: z.boolean().optional(),
  showInContactPage: z.boolean().optional(),
  acceptsOrders: z.boolean().optional(),
});

const updateContactChannelSchema = createContactChannelSchema.partial();

const testMessengerSchema = z.object({
  platform: z.enum(['BALE', 'EITAA']),
  token: z.string().trim().max(200).optional().nullable(),
  chatId: z.string().trim().max(100).optional().nullable(),
});

export async function updateSiteSettingsAction(input: Partial<SiteSettingsData>) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const parsed = updateSiteSettingsSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || 'اطلاعات تنظیمات نامعتبر است.' };
    }
    const settings = await SettingsService.updateSettings(parsed.data as Partial<SiteSettingsData>, user.id);
    const { baleBotToken: _b, eitaaBotToken: _e, ...safeSettings } = settings;
    return { success: true, data: safeSettings };
  } catch (err: any) {
    return { success: false, error: getSafeActionErrorMessage(err, 'خطا در ذخیره‌سازی تنظیمات.') };
  }
}

export async function createContactChannelAction(input: ContactChannelData) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const parsed = createContactChannelSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || 'اطلاعات کانال ارتباطی نامعتبر است.' };
    }
    const channel = await SettingsService.createChannel(parsed.data, user.id);
    return { success: true, data: channel };
  } catch (err: any) {
    return { success: false, error: getSafeActionErrorMessage(err, 'خطا در ایجاد کانال ارتباطی.') };
  }
}

export async function updateContactChannelAction(id: string, input: Partial<ContactChannelData>) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const parsedId = idSchema.safeParse(id);
    const parsedInput = updateContactChannelSchema.safeParse(input);
    if (!parsedId.success || !parsedInput.success) {
      return { success: false, error: 'اطلاعات کانال ارتباطی نامعتبر است.' };
    }
    const channel = await SettingsService.updateChannel(parsedId.data, parsedInput.data, user.id);
    return { success: true, data: channel };
  } catch (err: any) {
    return { success: false, error: getSafeActionErrorMessage(err, 'خطا در ویرایش کانال ارتباطی.') };
  }
}

export async function deleteContactChannelAction(id: string) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
      return { success: false, error: 'شناسه کانال نامعتبر است.' };
    }
    await SettingsService.deleteChannel(parsedId.data, user.id);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: getSafeActionErrorMessage(err, 'خطا در حذف کانال ارتباطی.') };
  }
}

export async function testMessengerConnectionAction(data: {
  platform: 'BALE' | 'EITAA';
  token?: string | null;
  chatId?: string | null;
}) {
  try {
    await requireAdmin({ allowRedirect: false });

    const parsed = testMessengerSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: 'پارامترهای اتصال ربات نامعتبر است.' };
    }

    const settings = await SettingsService.getSettings();
    let token = parsed.data.token?.trim();
    let chatId = parsed.data.chatId?.trim();

    if (parsed.data.platform === 'BALE') {
      token = token || settings.baleBotToken?.trim() || process.env.BALE_BOT_TOKEN?.trim();
      chatId = chatId || settings.baleChatId?.trim() || process.env.BALE_CHAT_ID?.trim();

      if (!token) {
        return { success: false, error: 'توکن ربات بله (Bale Bot Token) مشخص نشده است.' };
      }
      if (!BOT_TOKEN_REGEX.test(token)) {
        return { success: false, error: 'فرمت توکن ربات بله نامعتبر است.' };
      }
      if (!chatId) {
        return { success: false, error: 'شناسه چت یا کانال مدیر در بله (Chat ID) مشخص نشده است.' };
      }

      const res = await fetch(`https://tapi.bale.ai/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: '🍯 تست اتصال ربات عسل باباخُرم\nارتباط با وب‌سایت در وضعیت فعال قرار دارد.',
        }),
        signal: AbortSignal.timeout(4000),
      });

      const resData = await res.json().catch(() => null);

      if (res.ok && resData?.ok) {
        return {
          success: true,
          message: 'پیام تست با موفقیت از طریق ربات بله ارسال شد.',
        };
      } else {
        const errorMsg = resData?.description || resData?.error_code || res.statusText || 'خطا در ارتباط با سرور بله';
        return {
          success: false,
          error: `خطا در اتصال به ربات بله: ${errorMsg}`,
        };
      }
    } else if (parsed.data.platform === 'EITAA') {
      token = token || settings.eitaaBotToken?.trim() || process.env.EITAA_BOT_TOKEN?.trim();
      chatId = chatId || settings.eitaaChatId?.trim() || process.env.EITAA_CHAT_ID?.trim();

      if (!token) {
        return { success: false, error: 'توکن ربات ایتا (Eitaa Bot Token) مشخص نشده است.' };
      }
      if (!BOT_TOKEN_REGEX.test(token)) {
        return { success: false, error: 'فرمت توکن ربات ایتا نامعتبر است.' };
      }
      if (!chatId) {
        return { success: false, error: 'شناسه چت مدیر در ایتا (Chat ID) مشخص نشده است.' };
      }

      const res = await fetch(`https://eitaayar.ir/api/${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: '🍯 تست اتصال ربات عسل باباخُرم\nارتباط با وب‌سایت در وضعیت فعال قرار دارد.',
        }),
        signal: AbortSignal.timeout(4000),
      });

      const resData = await res.json().catch(() => null);

      if (res.ok && (resData?.status === 'success' || resData?.ok)) {
        return {
          success: true,
          message: 'پیام تست با موفقیت از طریق ربات ایتا ارسال شد.',
        };
      } else {
        const errorMsg = resData?.message || resData?.description || res.statusText || 'خطا در ارتباط با سرور ایتا';
        return {
          success: false,
          error: `خطا در اتصال به ربات ایتا: ${errorMsg}`,
        };
      }
    }

    return { success: false, error: 'پلتفرم نامعتبر است.' };
  } catch (err: any) {
    return { success: false, error: getSafeActionErrorMessage(err, 'خطای شبکه در تست اتصال ربات.') };
  }
}

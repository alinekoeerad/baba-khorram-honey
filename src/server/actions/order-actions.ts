'use server';

/**
 * Server Action: buildOrder (Phase 9 Task 6 & Addendum A5)
 *
 * Rules:
 * - Server is the ONLY trusted source of message text.
 * - Revalidates all items, availability, channel status, and cartEnabled.
 * - Sanitizes all customer input and strips control characters.
 * - Formats message (Full for messengers, Compact for SMS).
 * - Generates encrypted OrderShareLink (AES-256-GCM) with 30-min expiry when requested.
 * - Strictly NO logging of customer personal data or message text.
 * - Rate-limited by IP.
 */

import { z } from 'zod';
import crypto from 'crypto';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { db, OrderRecord } from '@/server/db/client';
import { requireAdmin } from '@/server/auth/require-admin';
import { recordAuditLog } from '@/server/services/audit-log-service';
import { checkRateLimit, getClientIpFromHeaders } from '@/lib/rate-limit';
import { validateAndNormalizeIranianMobile, normalizeDigits, parseLocalizedInt } from '@/lib/domain-utils';
import {
  generateOrderReferenceCode,
  buildFullOrderMessage,
  buildCompactOrderMessage,
  buildChannelOrderLink,
  sanitizePlainText,
  notifyAdminOfOrder,
  OrderItemLine,
} from '@/server/services/order-service';
import { encryptOrderPayload } from '@/server/auth/order-encryption';
import type { ChannelType } from '@prisma/client';

const ChannelTypeSchema = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() ? val.trim().toUpperCase() : undefined),
  z
    .enum(['PHONE', 'WHATSAPP', 'TELEGRAM', 'EITAA', 'RUBIKA', 'BALE', 'INSTAGRAM', 'YOUTUBE'])
    .optional()
);

const ORDER_IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const ORDER_IDEMPOTENCY_MAX_ENTRIES = 1000;
const orderIdempotencyStore = new Map<string, { result: BuildOrderResult; expiresAt: number }>();
const pendingIdempotencyKeys = new Set<string>();

class OrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderValidationError';
  }
}

const ALLOWED_ORDER_TRANSITIONS: Record<'NEW' | 'CONTACTED' | 'SHIPPED' | 'CANCELLED', readonly string[]> = {
  NEW: ['NEW', 'CONTACTED', 'SHIPPED', 'CANCELLED'],
  CONTACTED: ['CONTACTED', 'SHIPPED', 'CANCELLED'],
  SHIPPED: ['SHIPPED'],
  CANCELLED: ['CANCELLED'],
};

const BuildOrderInputSchema = z.object({
  lines: z
    .array(
      z.object({
        optionId: z.string().min(1),
        productId: z.string().min(1),
        qty: z.preprocess(
          (val) => parseLocalizedInt(val),
          z.number().int().min(1).max(50)
        ),
      })
    )
    .min(1, 'سبد خرید خالی است.')
    .max(30, 'حداکثر ۳۰ قلم کالا مجاز است.')
    .refine(
      (lines) => new Set(lines.map((l) => l.optionId)).size === lines.length,
      { message: 'گزینه‌های تکراری در سبد خرید مجاز نیستند.' }
    ),

  customer: z
    .object({
      fullName: z.string().max(100).optional(),
      firstName: z.string().max(50).optional(),
      lastName: z.string().max(50).optional(),
      mobile: z.preprocess(
        (val) => normalizeDigits(String(val || '')).replace(/[\s-]/g, ''),
        z.string().min(1, 'شماره تماس الزامی است.').max(20)
      ),
      province: z.string().max(50).optional(),
      city: z.string().max(50).optional(),
      address: z.string().max(500).optional(),
      postalCode: z.preprocess(
        (val) => (val ? normalizeDigits(String(val)).replace(/[\s-]/g, '') : val),
        z.string().max(10).optional()
      ),
      notes: z.string().max(300).optional(),
      preferredContactMethod: ChannelTypeSchema,
    })
    .refine(
      (c) =>
        Boolean(
          (c.fullName && c.fullName.trim().length > 0) ||
          (c.firstName && c.firstName.trim().length > 0)
        ),
      {
        message: 'نام و نام خانوادگی الزامی است.',
        path: ['fullName'],
      }
    ),

  channelId: z.string().optional().nullable(),
  preferredContactMethod: ChannelTypeSchema,
  createShareLink: z.boolean().default(false),
  idempotencyKey: z
    .string()
    .trim()
    .min(32, 'کلید یکتای درخواست نامعتبر است.')
    .max(120)
    .optional(),
});

export type BuildOrderInput = z.infer<typeof BuildOrderInputSchema>;

export interface BuildOrderResult {
  success: boolean;
  orderCode?: string;
  messageText?: string;
  fullMessageText?: string;
  directUrl?: string;
  isPrefillSupported?: boolean;
  instructionsFa?: string;
  shareUrl?: string;
  shareCode?: string;
  channelType?: ChannelType;
  channelValue?: string;
  error?: string;
}


export async function buildOrderAction(
  rawInput: BuildOrderInput
): Promise<BuildOrderResult> {
  try {
    // 1. Rate Limiting Check (20 order builds / 15 min per IP)
    let clientIp = '127.0.0.1';
    try {
      const headersList = await headers();
      clientIp = getClientIpFromHeaders(headersList);
    } catch {
      // Request scope not available (e.g. test environment)
    }

    const rateResult = checkRateLimit(`rate_build_order_${clientIp}`, {
      windowMs: 15 * 60 * 1000,
      maxAttempts: 20,
    });

    if (!rateResult.success) {
      return {
        success: false,
        error: 'تعداد درخواست‌های ثبت سفارش بیش از حد مجاز است. لطفاً کمی بعد امتحان فرمایید.',
      };
    }

    // 2. Validate Input Schema
    const parsed = BuildOrderInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || 'اطلاعات ارسالی نامعتبر است.';
      return {
        success: false,
        error: firstError,
      };
    }

    const { lines, customer, channelId, preferredContactMethod, idempotencyKey } = parsed.data;

    // 3. Validate Iranian Mobile (pure check before idempotency & transaction)
    const mobileValidation = validateAndNormalizeIranianMobile(customer.mobile);
    if (!mobileValidation.isValid || !mobileValidation.normalized) {
      return {
        success: false,
        error: mobileValidation.error || 'شماره موبایل وارد شده معتبر نیست.',
      };
    }

    // 3b. Idempotency check scoped to (idempotencyKey + clientIp + normalizedMobile + payloadHash)
    const idempStoreKey = idempotencyKey
      ? crypto
          .createHash('sha256')
          .update(
            JSON.stringify({
              idempotencyKey,
              clientIp,
              mobile: mobileValidation.normalized,
              lines: lines.map((l) => ({ o: l.optionId, p: l.productId, q: l.qty })),
              channelId: channelId || null,
              preferredContactMethod: preferredContactMethod || customer.preferredContactMethod || null,
            })
          )
          .digest('hex')
      : null;

    if (idempStoreKey) {
      const now = Date.now();
      for (const [k, entry] of orderIdempotencyStore.entries()) {
        if (entry.expiresAt <= now) {
          orderIdempotencyStore.delete(k);
        }
      }
      const cached = orderIdempotencyStore.get(idempStoreKey);
      if (cached && cached.expiresAt > now) {
        return cached.result;
      }
      if (pendingIdempotencyKeys.has(idempStoreKey)) {
        return {
          success: false,
          error: 'درخواست سفارش شما در حال پردازش است. لطفاً چند لحظه صبر کنید.',
        };
      }
      pendingIdempotencyKeys.add(idempStoreKey);
    }

    try {

    // 4. Sanitize Customer Data
    let firstName = customer.firstName || '';
    let lastName = customer.lastName || '';
    if (!firstName && customer.fullName) {
      const parts = customer.fullName.trim().split(/\s+/);
      firstName = parts[0] || '';
      lastName = parts.slice(1).join(' ') || '';
    }

    const preferredMethod = customer.preferredContactMethod || preferredContactMethod || 'PHONE';

    const sanitizedCustomer = {
      firstName: sanitizePlainText(firstName, 50),
      lastName: sanitizePlainText(lastName, 50),
      mobile: mobileValidation.normalized,
      province: sanitizePlainText(customer.province, 50),
      city: sanitizePlainText(customer.city, 50),
      address: sanitizePlainText(customer.address, 500),
      postalCode: sanitizePlainText(customer.postalCode, 10),
      notes: sanitizePlainText(customer.notes, 300),
      preferredContactMethod: sanitizePlainText(preferredMethod, 50),
    };

    const customerDisplayName = sanitizePlainText(
      customer.fullName || `${sanitizedCustomer.firstName} ${sanitizedCustomer.lastName}`,
      100
    );

    const isAllowedDefaultOptionId = (optionId: string, productId: string) =>
      optionId === `opt_${productId}_1kg` ||
      optionId === `opt_${productId}_500g` ||
      optionId === `${productId}_1000g` ||
      optionId === `${productId}_500g`;

    // 5. Atomic DB Transaction: settings + channel + availability + order + share link
    let orderCode = generateOrderReferenceCode();
    let fullMessageText = '';
    let messageText = '';
    let linkResult: ReturnType<typeof buildChannelOrderLink> | null = null;
    let resolvedChannel: any = null;
    let shareUrl: string | undefined = undefined;
    let shareCode: string | undefined = undefined;
    let saved = false;
    let lastSaveError: unknown = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) {
        orderCode = generateOrderReferenceCode();
      }

      try {
        const txResult = await db.$transaction(async (tx: any) => {
          const settings = await tx.siteSettings.findUnique({ where: { id: 1 } });
          if (!settings?.cartEnabled) {
            throw new OrderValidationError('امکان ثبت سفارش اینترنتی در حال حاضر غیرفعال است.');
          }

          let channel: any = null;
          if (channelId && channelId !== 'GENERAL_FALLBACK') {
            channel = await tx.contactChannel.findUnique({
              where: { id: channelId },
            });
            if (!channel || !channel.isActive || !channel.acceptsOrders) {
              throw new OrderValidationError('کانال ارتباطی انتخاب‌شده در دسترس نیست یا سفارش نمی‌پذیرد.');
            }
          } else {
            try {
              const preferredType = (customer.preferredContactMethod || preferredContactMethod || 'PHONE').toUpperCase();
              if (typeof tx.contactChannel?.findFirst === 'function') {
                channel = await tx.contactChannel.findFirst({
                  where: {
                    type: preferredType as any,
                    isActive: true,
                    acceptsOrders: true,
                  },
                });
                if (!channel) {
                  channel = await tx.contactChannel.findFirst({
                    where: {
                      isActive: true,
                      acceptsOrders: true,
                    },
                  });
                }
              }
              if (!channel && typeof tx.contactChannel?.findMany === 'function') {
                const allActive = await tx.contactChannel.findMany({
                  where: { isActive: true, acceptsOrders: true },
                });
                channel = allActive.find((c: any) => c.type === preferredType) || allActive[0] || null;
              }
              // Fallback to any active PHONE channel (or any active channel) in DB if none has acceptsOrders=true
              if (!channel && typeof tx.contactChannel?.findFirst === 'function') {
                channel =
                  (await tx.contactChannel.findFirst({
                    where: { type: 'PHONE', isActive: true },
                  })) ||
                  (await tx.contactChannel.findFirst({
                    where: {
                      isActive: true,
                      type: { in: ['PHONE', 'WHATSAPP', 'TELEGRAM', 'EITAA', 'RUBIKA', 'BALE'] },
                    },
                  }));
              }
            } catch {
              // Non-blocking fallback
            }

            if (!channel || !channel.isActive) {
              throw new OrderValidationError(
                'در حال حاضر کانال ارتباطی فعالی برای ثبت سفارش تنظیم نشده است.'
              );
            }
          }

          const optionIds = lines.map((l) => l.optionId);
          const options: any[] = await tx.productOption.findMany({
            where: { id: { in: optionIds } },
            include: { product: true },
          });
          const optionMap = new Map<string, any>(options.map((o: any) => [o.id, o]));

          const missingFallbackProductIds = Array.from(
            new Set(
              lines
                .filter((l) => !optionMap.has(l.optionId) && isAllowedDefaultOptionId(l.optionId, l.productId))
                .map((l) => l.productId)
            )
          );

          const fallbackProductMap = new Map<string, any>();
          if (missingFallbackProductIds.length > 0) {
            const fallbackProducts: any[] = await tx.product.findMany({
              where: { id: { in: missingFallbackProductIds } },
              include: { options: true },
            });
            for (const p of fallbackProducts) {
              fallbackProductMap.set(p.id, p);
            }
          }

          const verifiedItems: OrderItemLine[] = [];
          for (const line of lines) {
            let opt: any = optionMap.get(line.optionId);
            if (opt) {
              const optProductId = opt.productId || opt.product?.id;
              if (optProductId && optProductId !== line.productId) {
                throw new OrderValidationError('گزینه انتخاب‌شده با محصول مطابقت ندارد.');
              }
            } else if (isAllowedDefaultOptionId(line.optionId, line.productId)) {
              const prod = fallbackProductMap.get(line.productId);
              const hasDbOptions = Array.isArray(prod?.options) && prod.options.length > 0;
              if (!hasDbOptions && prod && prod.status === 'PUBLISHED' && prod.isAvailable) {
                const label = line.optionId.includes('500g')
                  ? 'نیم کیلوگرم (ظرف شیشه‌ای)'
                  : 'یک کیلوگرم (ظرف شیشه‌ای)';
                opt = { id: line.optionId, label, isAvailable: true, productId: prod.id, product: prod };
              }
            }

            if (!opt) {
              throw new OrderValidationError('یکی از گزینه‌های سفارش یافت نشد.');
            }
            if (!opt.isAvailable) {
              throw new OrderValidationError(
                `گزینه‌ی «${opt.label}» ناموجود شده است. لطفاً سبد خرید خود را به‌روزرسانی کنید.`
              );
            }
            if (!opt.product || opt.product.status !== 'PUBLISHED' || !opt.product.isAvailable) {
              throw new OrderValidationError(
                `محصول «${opt.product?.nameFa || ''}» در حال حاضر در دسترس نیست.`
              );
            }

            verifiedItems.push({
              productNameFa: opt.product.nameFa,
              optionLabel: opt.label,
              qty: line.qty,
            });
          }

          const txFullMessageText = buildFullOrderMessage({
            referenceCode: orderCode,
            customer: sanitizedCustomer,
            items: verifiedItems,
            introText: settings.orderIntroText,
            outroText: settings.orderOutroText,
          });

          const isSms = channel.type === 'PHONE';
          const txMessageText = isSms
            ? buildCompactOrderMessage({
                referenceCode: orderCode,
                customer: sanitizedCustomer,
                items: verifiedItems,
              })
            : txFullMessageText;

          const txLinkResult = buildChannelOrderLink(channel.type, channel.value, txMessageText);

          await tx.order.create({
            data: {
              id: `ord_${orderCode}`,
              code: orderCode,
              customerName: customerDisplayName,
              customerMobile: sanitizedCustomer.mobile,
              customerCity: sanitizedCustomer.city || null,
              customerAddress: sanitizedCustomer.address || null,
              customerNotes: sanitizedCustomer.notes || null,
              preferredContact: (sanitizedCustomer.preferredContactMethod || 'PHONE') as ChannelType,
              lines: lines.map((l, idx) => {
                const v = verifiedItems[idx];
                return {
                  productId: l.productId,
                  productNameFa: v?.productNameFa || '',
                  optionId: l.optionId,
                  optionLabel: v?.optionLabel || '',
                  qty: l.qty,
                };
              }),
              totalPrice: null,
              messageText: txFullMessageText,
              status: 'NEW',
              channelType: channel.type,
              channelValue: channel.value,
              createdAt: new Date(),
            },
          });

          let txShareCode: string | undefined;
          let txShareUrl: string | undefined;
          try {
            const nowDate = new Date();
            if (typeof tx.orderShareLink?.deleteMany === 'function') {
              await tx.orderShareLink.deleteMany({
                where: { expiresAt: { lte: nowDate } },
              });
            }
            const activeCount =
              typeof tx.orderShareLink?.count === 'function'
                ? await tx.orderShareLink.count({ where: { expiresAt: { gt: nowDate } } })
                : 0;

            if (activeCount < 2000 && typeof tx.orderShareLink?.create === 'function') {
              txShareCode = crypto.randomBytes(9).toString('base64url');
              const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
              const encryptedPayload = encryptOrderPayload({
                orderCode,
                messageText: txFullMessageText,
                channelType: channel.type,
                channelValue: channel.value,
                directUrl: txLinkResult.directUrl,
              });

              await tx.orderShareLink.create({
                data: {
                  code: txShareCode,
                  payloadEncrypted: encryptedPayload,
                  channelType: channel.type as ChannelType,
                  expiresAt,
                },
              });

              const canonicalSiteUrl =
                process.env.NEXT_PUBLIC_SITE_URL ||
                process.env.SITE_URL ||
                'http://localhost:3000';
              txShareUrl = `${canonicalSiteUrl.replace(/\/+$/, '')}/o/${txShareCode}`;
            }
          } catch (linkErr) {
            txShareCode = undefined;
            txShareUrl = undefined;
            console.warn('Order share link generation warning:', linkErr);
          }

          return {
            channel,
            fullMessageText: txFullMessageText,
            messageText: txMessageText,
            linkResult: txLinkResult,
            shareCode: txShareCode,
            shareUrl: txShareUrl,
          };
        });

        resolvedChannel = txResult.channel;
        fullMessageText = txResult.fullMessageText;
        messageText = txResult.messageText;
        linkResult = txResult.linkResult;
        shareCode = txResult.shareCode;
        shareUrl = txResult.shareUrl;
        saved = true;
        break;
      } catch (saveErr: any) {
        if (saveErr instanceof OrderValidationError) {
          return {
            success: false,
            error: saveErr.message,
          };
        }
        lastSaveError = saveErr;
        const msg = String(saveErr?.message || '');
        const isUniqueCollision = saveErr?.code === 'P2002' || msg.includes('unique') || msg.includes('already exists');
        if (!isUniqueCollision) {
          break;
        }
      }
    }

    if (!saved || !linkResult || !resolvedChannel) {
      console.error(
        'Failed to persist order record in database:',
        lastSaveError instanceof Error ? lastSaveError.message : 'Unknown'
      );
      return {
        success: false,
        error: 'خطا در ذخیره‌سازی سفارش در سامانه. لطفاً دوباره تلاش فرمایید.',
      };
    }

    try {
      revalidatePath('/admin/orders');
      revalidatePath('/admin');
    } catch {}

    // 6. Notify business owner / admin via Eitaa, Bale, Telegram ONLY AFTER DB transaction commits
    try {
      await notifyAdminOfOrder(fullMessageText, resolvedChannel.type);
    } catch (notifyErr) {
      console.warn(
        'Order saved but admin messenger notification failed:',
        notifyErr instanceof Error ? notifyErr.message : 'Unknown'
      );
    }

    // Return result without logging customer PII
    const successResult: BuildOrderResult = {
      success: true,
      orderCode,
      messageText,
      fullMessageText,
      directUrl: linkResult.directUrl,
      isPrefillSupported: linkResult.isPrefillSupported,
      instructionsFa: linkResult.instructionsFa,
      channelType: resolvedChannel.type as ChannelType,
      channelValue: resolvedChannel.value,
      shareUrl,
      shareCode,
    };

    if (idempStoreKey) {
      if (orderIdempotencyStore.size >= ORDER_IDEMPOTENCY_MAX_ENTRIES) {
        const oldestKey = orderIdempotencyStore.keys().next().value;
        if (oldestKey) {
          orderIdempotencyStore.delete(oldestKey);
        }
      }
      orderIdempotencyStore.set(idempStoreKey, {
        result: successResult,
        expiresAt: Date.now() + ORDER_IDEMPOTENCY_TTL_MS,
      });
    }

    return successResult;
    } finally {
      if (idempStoreKey) {
        pendingIdempotencyKeys.delete(idempStoreKey);
      }
    }

  } catch (error) {
    console.error('buildOrderAction internal error:', error instanceof Error ? error.message : 'Unknown');
    return {
      success: false,
      error: 'خطای سیستمی در پردازش سفارش. لطفاً دوباره تلاش نمایید.',
    };
  }
}

const AdminOrdersFilterSchema = z
  .object({
    status: z.enum(['ALL', 'NEW', 'CONTACTED', 'SHIPPED', 'CANCELLED']).optional(),
    search: z.string().trim().max(100).optional(),
    skip: z.number().int().min(0).optional(),
    take: z.number().int().min(1).max(250).optional(),
  })
  .optional();

const OrderIdSchema = z.string().trim().min(1).max(100);
const OrderStatusSchema = z.enum(['NEW', 'CONTACTED', 'SHIPPED', 'CANCELLED']);

/**
 * Admin Action: Query orders with database-level status/search filter, pagination, and groupBy counts
 */
export async function getAdminOrdersAction(filter?: {
  status?: string;
  search?: string;
  skip?: number;
  take?: number;
}) {
  await requireAdmin({ allowRedirect: false });

  const parsedFilter = AdminOrdersFilterSchema.safeParse(filter);
  const safeFilter = parsedFilter.success ? parsedFilter.data : undefined;

  const where: any = {};
  if (safeFilter?.status && safeFilter.status !== 'ALL') {
    where.status = safeFilter.status;
  }
  if (safeFilter?.search?.trim()) {
    const q = safeFilter.search.trim();
    where.OR = [
      { code: { contains: q, mode: 'insensitive' } },
      { customerName: { contains: q, mode: 'insensitive' } },
      { customerMobile: { contains: q } },
      { customerAddress: { contains: q, mode: 'insensitive' } },
    ];
  }

  const take = safeFilter?.take ?? 100;
  const skip = safeFilter?.skip ?? 0;

  const [orders, statusGroups] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    db.order.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
  ]);

  const countByStatus = new Map<string, number>();
  let totalCount = 0;
  for (const g of statusGroups) {
    const c = g._count._all;
    countByStatus.set(g.status, c);
    totalCount += c;
  }

  return {
    success: true,
    orders,
    counts: {
      total: totalCount,
      new: countByStatus.get('NEW') ?? 0,
      contacted: countByStatus.get('CONTACTED') ?? 0,
      shipped: countByStatus.get('SHIPPED') ?? 0,
      cancelled: countByStatus.get('CANCELLED') ?? 0,
    },
  };
}

/**
 * Admin Action: Update status of an order (enforces valid state transitions)
 */
export async function updateOrderStatusAction(
  id: string,
  status: 'NEW' | 'CONTACTED' | 'SHIPPED' | 'CANCELLED'
) {
  const { user } = await requireAdmin({ allowRedirect: false });

  const parsedId = OrderIdSchema.safeParse(id);
  const parsedStatus = OrderStatusSchema.safeParse(status);
  if (!parsedId.success || !parsedStatus.success) {
    return { success: false, error: 'شناسه یا وضعیت سفارش نامعتبر است.' };
  }

  const existing = await db.order.findUnique({ where: { id: parsedId.data } });
  if (!existing) {
    return { success: false, error: 'سفارش یافت نشد.' };
  }

  const allowedNext = ALLOWED_ORDER_TRANSITIONS[existing.status];
  if (!allowedNext?.includes(parsedStatus.data)) {
    return { success: false, error: 'تغییر وضعیت از این حالت مجاز نیست.' };
  }

  const updated = await db.order.update({
    where: { id: parsedId.data },
    data: { status: parsedStatus.data },
  });

  try {
    await recordAuditLog({
      userId: user.id,
      action: 'UPDATE',
      entityType: 'ORDER',
      entityId: parsedId.data,
      summary: `تغییر وضعیت سفارش ${existing.code} به ${parsedStatus.data}`,
    });
  } catch { }

  try {
    revalidatePath('/admin/orders');
    revalidatePath('/admin');
  } catch { }

  const newOrdersCount = await db.order.count({ where: { status: 'NEW' } });

  return { success: true, order: updated, newOrdersCount };
}

/**
 * Admin Action: Delete an order record
 */
export async function deleteOrderAction(id: string) {
  const { user } = await requireAdmin({ allowRedirect: false });

  const parsedId = OrderIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { success: false, error: 'شناسه سفارش نامعتبر است.' };
  }

  const existing = await db.order.findUnique({ where: { id: parsedId.data } });
  if (!existing) {
    return { success: false, error: 'سفارش یافت نشد.' };
  }

  if (existing.status !== 'CANCELLED') {
    return {
      success: false,
      error: 'امکان حذف سفارش فعال وجود ندارد. ابتدا وضعیت سفارش را به لغوشده تغییر دهید.',
    };
  }

  await db.order.delete({ where: { id: parsedId.data } });

  try {
    await recordAuditLog({
      userId: user.id,
      action: 'DELETE',
      entityType: 'ORDER',
      entityId: parsedId.data,
      summary: `حذف سفارش ${existing.code}`,
    });
  } catch { }

  try {
    revalidatePath('/admin/orders');
    revalidatePath('/admin');
  } catch { }

  const newOrdersCount = await db.order.count({ where: { status: 'NEW' } });

  return { success: true, newOrdersCount };
}

/**
 * Admin Action: Get count of new pending orders (for silent live notification badge)
 */
export async function getNewOrdersCountAction() {
  try {
    await requireAdmin({ allowRedirect: false });
    const count = await db.order.count({
      where: { status: 'NEW' },
    });
    return { success: true, count };
  } catch {
    return { success: false, count: 0 };
  }
}

/**
 * Admin Action: Resend notification bot webhook for an order
 */
export async function resendOrderNotificationAction(orderId: string) {
  try {
    const { user } = await requireAdmin({ allowRedirect: false });
    const parsedId = OrderIdSchema.safeParse(orderId);
    if (!parsedId.success) {
      return { success: false, error: 'شناسه سفارش نامعتبر است.' };
    }

    const rateCheck = checkRateLimit(`resend_order_notify:${parsedId.data}`, {
      windowMs: 60 * 1000,
      maxAttempts: 3,
    });
    if (!rateCheck.success) {
      return {
        success: false,
        error: 'تعداد درخواست‌های ارسال مجدد اعلان برای این سفارش بیش از حد مجاز است. لطفاً یک دقیقه دیگر تلاش کنید.',
      };
    }

    const order = await db.order.findUnique({ where: { id: parsedId.data } });
    if (!order) {
      return { success: false, error: 'سفارش یافت نشد.' };
    }

    const result = await notifyAdminOfOrder(
      order.messageText || `سفارش جدید: ${order.code} - ${order.customerName} (${order.customerMobile})`,
      order.channelType || 'WEB'
    );

    await recordAuditLog({
      userId: user.id,
      action: 'RESEND_NOTIFICATION',
      entityType: 'ORDER',
      entityId: order.id,
      summary: `ارسال مجدد اعلان ربات برای سفارش ${order.code} (نتیجه: ${result.dispatched ? 'موفق' : 'ناموفق'})`,
    });

    return {
      success: true,
      dispatched: result.dispatched,
      services: result.services,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'خطا در ارسال اعلان' };
  }
}


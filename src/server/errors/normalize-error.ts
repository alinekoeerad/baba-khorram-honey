/**
 * Unified Backend Error Normalizer for Admin Server Actions & API Routes
 * Converts ZodError, Prisma errors, AuthError, and ConcurrencyConflictError
 * into a structured, user-friendly Persian response without leaking raw DB dumps.
 */

import { ZodError } from 'zod';

export type AdminErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNIQUE_CONSTRAINT'
  | 'FOREIGN_KEY_ERROR'
  | 'NOT_FOUND'
  | 'VALUE_TOO_LONG'
  | 'PRISMA_VALIDATION'
  | 'CONFLICT'
  | 'AUTH_ERROR'
  | 'INTERNAL_ERROR';

export interface NormalizedActionError {
  code: AdminErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
  technicalDetails?: string;
  status: number;
  isConflict?: boolean;
}

export interface ActionSuccessResponse<T = undefined> {
  success: true;
  data: T;
  error?: undefined;
  errorCode?: undefined;
  fieldErrors?: undefined;
  technicalDetails?: undefined;
  status?: number;
  isConflict?: undefined;
}

export function actionSuccess(): ActionSuccessResponse<undefined>;
export function actionSuccess<T>(data: T): ActionSuccessResponse<T>;
export function actionSuccess<T>(data?: T): ActionSuccessResponse<T | undefined> {
  return {
    success: true,
    data,
  };
}

export interface ActionFailureResponse {
  success: false;
  error: string;
  errorCode: AdminErrorCode;
  fieldErrors?: Record<string, string[]>;
  technicalDetails?: string;
  status: number;
  isConflict?: boolean;
}

function formatTechnicalDetails(err: unknown): string | undefined {
  if (process.env.NODE_ENV === 'production') return undefined;
  if (!err) return undefined;
  if (typeof err === 'string') return err.slice(0, 2000);
  if (err instanceof Error) {
    const code = (err as any).code ? `[${(err as any).code}] ` : '';
    const msg = `${code}${err.name}: ${err.message}`;
    return msg.slice(0, 2000);
  }
  try {
    return JSON.stringify(err).slice(0, 2000);
  } catch {
    return String(err).slice(0, 2000);
  }
}

function isRawDatabaseMessage(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('prisma') ||
    lower.includes('invocation') ||
    lower.includes('invalid `') ||
    lower.includes('expected ') ||
    lower.includes('select ') ||
    lower.includes('insert ') ||
    lower.includes('update ') ||
    lower.includes('delete ') ||
    lower.includes('postgres') ||
    lower.includes('econnrefused') ||
    lower.includes('connectorerror')
  );
}

export function normalizeServerError(
  err: unknown,
  fallbackMessage = 'خطای غیرمنتظره‌ای در پردازش درخواست رخ داد.'
): NormalizedActionError {
  // 1. Zod Validation Error
  if (err instanceof ZodError || (err as any)?.name === 'ZodError') {
    const issues = (err as ZodError).issues || [];
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of issues) {
      const key = issue.path.join('.') || 'root';
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }

    const firstIssue = issues[0]?.message;
    return {
      code: 'VALIDATION_ERROR',
      message: firstIssue
        ? `اطلاعات وارد شده نامعتبر است: ${firstIssue}`
        : 'اطلاعات وارد شده نامعتبر است. لطفاً فیلدهای فرم را بررسی نمایید.',
      fieldErrors,
      technicalDetails: formatTechnicalDetails(err),
      status: 400,
    };
  }

  // 2. Authentication / Authorization Error
  if ((err as any)?.name === 'AuthError') {
    return {
      code: 'AUTH_ERROR',
      message: (err as Error).message || 'دسترسی غیرمجاز یا نشست منقضی شده است.',
      status: (err as any)?.status || 401,
    };
  }

  // 3. Optimistic Concurrency Conflict
  if (
    (err as any)?.name === 'ConcurrencyConflictError' ||
    (typeof (err as any)?.message === 'string' &&
      (err as any).message.includes('تغییر یافته است'))
  ) {
    return {
      code: 'CONFLICT',
      message:
        (err as Error).message ||
        'این مورد از زمان بارگذاری توسط کاربر دیگری تغییر یافته است. لطفاً صفحه را تازه‌سازی نمایید.',
      status: 409,
      isConflict: true,
    };
  }

  // 4. Prisma Known Request Errors (P2xxx)
  const prismaCode = (err as any)?.code;
  const rawMessage = typeof (err as any)?.message === 'string' ? (err as any).message : '';

  if (typeof prismaCode === 'string' && prismaCode.startsWith('P2')) {
    switch (prismaCode) {
      case 'P2002': {
        const target = (err as any)?.meta?.target;
        const targetText = Array.isArray(target) ? ` (${target.join(', ')})` : '';
        return {
          code: 'UNIQUE_CONSTRAINT',
          message: `رکوردی با این مشخصات یا شناسه یکتا${targetText} از قبل در سیستم ثبت شده است.`,
          technicalDetails: formatTechnicalDetails(err),
          status: 409,
        };
      }
      case 'P2003':
        return {
          code: 'FOREIGN_KEY_ERROR',
          message: 'ارتباط با رکورد مرجع نامعتبر است یا این مورد به داده‌های دیگری متصل است.',
          technicalDetails: formatTechnicalDetails(err),
          status: 400,
        };
      case 'P2025':
        return {
          code: 'NOT_FOUND',
          message: 'رکورد مورد نظر در پایگاه داده یافت نشد.',
          technicalDetails: formatTechnicalDetails(err),
          status: 404,
        };
      case 'P2000':
        return {
          code: 'VALUE_TOO_LONG',
          message: 'مقدار وارد شده برای یکی از فیلدها بیش از حد مجاز طولانی است.',
          technicalDetails: formatTechnicalDetails(err),
          status: 400,
        };
      default:
        return {
          code: 'PRISMA_VALIDATION',
          message: 'خطا در ذخیره‌سازی اطلاعات در پایگاه داده. لطفاً مقادیر ورودی را بررسی کنید.',
          technicalDetails: formatTechnicalDetails(err),
          status: 400,
        };
    }
  }

  // 5. Prisma Client Validation Error (e.g., wrong nested input or missing field)
  if (
    (err as any)?.name === 'PrismaClientValidationError' ||
    isRawDatabaseMessage(rawMessage)
  ) {
    return {
      code: 'PRISMA_VALIDATION',
      message: 'ساختار داده‌های ارسالی با قالب پایگاه داده همخوانی ندارد. لطفاً مقادیر فرم را بررسی و مجدداً تلاش کنید.',
      technicalDetails: formatTechnicalDetails(err),
      status: 400,
    };
  }

  // 6. Standard Domain / Application Error (safe Persian message)
  if (rawMessage && !isRawDatabaseMessage(rawMessage)) {
    const isProd = process.env.NODE_ENV === 'production';
    const containsInternalSystemPattern =
      /enoent|eacces|eperm|erofs|econn|etimedout|stack|\/app\/|\\\\/i.test(rawMessage);
    const isSafeUserFacingMessage = !isProd || (/[\u0600-\u06FF]/.test(rawMessage) && !containsInternalSystemPattern);

    if (isSafeUserFacingMessage) {
      return {
        code: 'INTERNAL_ERROR',
        message: rawMessage,
        technicalDetails: formatTechnicalDetails(err),
        status: 400,
      };
    }
  }

  return {
    code: 'INTERNAL_ERROR',
    message: fallbackMessage,
    technicalDetails: formatTechnicalDetails(err),
    status: 500,
  };
}

/**
 * Helper for Server Actions to return a standardized failure response.
 */
export function actionFailure(
  err: unknown,
  fallbackMessage?: string
): ActionFailureResponse {
  const normalized = normalizeServerError(err, fallbackMessage);
  const includeTechnicalDetails = process.env.NODE_ENV !== 'production' && normalized.technicalDetails;
  return {
    success: false,
    error: normalized.message,
    errorCode: normalized.code,
    ...(normalized.fieldErrors ? { fieldErrors: normalized.fieldErrors } : {}),
    ...(includeTechnicalDetails ? { technicalDetails: normalized.technicalDetails } : {}),
    status: normalized.status,
    ...(normalized.isConflict ? { isConflict: true } : {}),
  };
}

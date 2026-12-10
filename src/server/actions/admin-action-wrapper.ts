/**
 * Typed Wrapper for Admin Server Actions (Phase 2, Task 3)
 * Guarantees:
 * 1. Server-side authorization check (requireAdmin)
 * 2. Zod validation with field error extraction
 * 3. Audit logging hook
 * 4. Error normalization (no secrets or stack traces leaked)
 */

import { z } from 'zod';
import { headers } from 'next/headers';
import { requireAdmin, AuthError } from '@/server/auth/require-admin';
import { recordAuditLog } from '@/server/services/audit-log-service';
import { UserRecord, SessionRecord } from '@/server/db/client';

export type ActionResult<TData> =
  | { success: true; data: TData }
  | { success: false; error: string; fieldErrors?: Record<string, string[]>; status: number };

export function getSafeActionErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof AuthError) {
    return err.message;
  }
  if (err instanceof z.ZodError) {
    return err.issues[0]?.message || fallback;
  }

  const code = typeof (err as any)?.code === 'string' ? (err as any).code : '';
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : '';

  const isInternalError =
    /^P\d{4}$/.test(code) ||
    name.includes('Prisma') ||
    /Prisma|Invalid `prisma|SELECT |INSERT |UPDATE |DELETE |ECONN|ENOENT/i.test(msg);

  if (!msg || isInternalError) {
    console.error('[ActionError]', err);
    return fallback;
  }

  if (process.env.NODE_ENV === 'production' && !/[\u0600-\u06FF]/.test(msg)) {
    console.error('[ActionError]', err);
    return fallback;
  }

  return msg;
}

export interface ActionContext {
  user: UserRecord;
  session: SessionRecord;
  ip?: string;
  userAgent?: string;
}

export interface AdminActionOptions<TInput, TOutput> {
  schema?: z.ZodSchema<TInput>;
  audit?: {
    action: string;
    entityType: string;
    getEntityId?: (output: TOutput, input: TInput) => string | undefined | null;
    getSummary: (input: TInput, user: UserRecord, output: TOutput) => string;
  };
  handler: (input: TInput, context: ActionContext) => Promise<TOutput>;
}

export function createAdminAction<TInput, TOutput>(options: AdminActionOptions<TInput, TOutput>) {
  return async (rawInput: unknown): Promise<ActionResult<TOutput>> => {
    try {
      // 1. Authorization check
      const auth = await requireAdmin({ allowRedirect: false });

      // 2. Extract client IP and User-Agent
      let ip: string | undefined;
      let userAgent: string | undefined;
      try {
        const headerList = await headers();
        ip = headerList.get('x-forwarded-for')?.split(',')[0].trim() || headerList.get('x-real-ip') || undefined;
        userAgent = headerList.get('user-agent') || undefined;
      } catch {
        // Headers not available in some testing contexts
      }

      // 3. Zod validation
      let validatedInput: TInput = rawInput as TInput;
      if (options.schema) {
        const parseResult = options.schema.safeParse(rawInput);
        if (!parseResult.success) {
          const fieldErrors: Record<string, string[]> = {};
          for (const issue of parseResult.error.issues) {
            const key = issue.path.join('.') || 'root';
            if (!fieldErrors[key]) fieldErrors[key] = [];
            fieldErrors[key].push(issue.message);
          }
          return {
            success: false,
            error: 'اطلاعات وارد شده نامعتبر است.',
            fieldErrors,
            status: 400,
          };
        }
        validatedInput = parseResult.data;
      }

      // 4. Execute business handler
      const context: ActionContext = {
        user: auth.user,
        session: auth.session,
        ip,
        userAgent,
      };

      const result = await options.handler(validatedInput, context);

      // 5. Audit log hook
      if (options.audit) {
        try {
          const entityId = options.audit.getEntityId ? options.audit.getEntityId(result, validatedInput) : null;
          const summary = options.audit.getSummary(validatedInput, auth.user, result);
          await recordAuditLog({
            userId: auth.user.id,
            action: options.audit.action,
            entityType: options.audit.entityType,
            entityId,
            summary,
            ip,
            userAgent,
          });
        } catch (auditErr) {
          console.error('Audit logging hook failed:', auditErr);
          // Do not fail the main action if audit logging fails
        }
      }

      return {
        success: true,
        data: result,
      };
    } catch (err: any) {
      if (err instanceof AuthError) {
        return {
          success: false,
          error: err.message,
          status: err.status,
        };
      }

      const message = getSafeActionErrorMessage(err, 'خطای غیرمنتظره‌ای در پردازش درخواست رخ داد.');

      return {
        success: false,
        error: message,
        status: 500,
      };
    }
  };
}

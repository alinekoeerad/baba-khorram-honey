import 'server-only';

import { checkRateLimit } from '@/lib/rate-limit';
import { notifyAdminOfOrder } from './order-notifier';

export interface ServerErrorAlertInput {
  message: string;
  digest?: string;
  path?: string;
  method?: string;
  routePath?: string;
  routeType?: string;
  force?: boolean;
}

export interface ServerErrorAlertResult {
  alerted: boolean;
  rateLimited?: boolean;
  skipped?: boolean;
}

function sanitizeAlertText(value: string, maxLen: number = 220): string {
  return value
    .replace(/(bearer\s+[a-z0-9._-]+|token=[a-z0-9._:-]+|password\s*[:=]\s*\S+)/gi, '[REDACTED]')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function buildErrorAlertMessage(input: ServerErrorAlertInput): string {
  const route = sanitizeAlertText(input.routePath || input.path || 'unknown', 120);
  const method = sanitizeAlertText(input.method || 'GET', 16);
  const msg = sanitizeAlertText(input.message || 'Unknown server error', 220);
  const digest = input.digest ? `\nشناسه خطا (Digest): ${sanitizeAlertText(input.digest, 64)}` : '';
  const type = input.routeType ? ` (${sanitizeAlertText(input.routeType, 24)})` : '';

  return [
    '🚨 هشدار خطای سرور (۵۰۰)',
    `مسیر: ${method} ${route}${type}`,
    `پیام: ${msg}${digest}`,
    `زمان: ${new Date().toISOString()}`,
  ].join('\n');
}

function isValidWebhookUrl(rawUrl: string | undefined): rawUrl is string {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Reports unexpected 500 server errors to admin messengers (Bale/Eitaa) and/or
 * an optional ERROR_WEBHOOK_URL with strict rate limiting to prevent alert storms.
 */
export async function reportServerError(
  input: ServerErrorAlertInput
): Promise<ServerErrorAlertResult> {
  if (process.env.NODE_ENV !== 'production' && !input.force) {
    return { alerted: false, skipped: true };
  }

  const routeKey = sanitizeAlertText(input.routePath || input.path || 'unknown', 80);
  const msgKey = sanitizeAlertText(input.message || 'unknown', 60);

  const fpLimit = checkRateLimit(`error-alert:fp:${routeKey}:${msgKey}`, {
    windowMs: 5 * 60 * 1000,
    maxAttempts: 3,
  });

  if (!fpLimit.success) {
    return { alerted: false, rateLimited: true };
  }

  const globalLimit = checkRateLimit('error-alert:global', {
    windowMs: 5 * 60 * 1000,
    maxAttempts: 15,
  });

  if (!globalLimit.success) {
    return { alerted: false, rateLimited: true };
  }

  const alertText = buildErrorAlertMessage(input);
  const tasks: Promise<unknown>[] = [];

  const webhookUrl = process.env.ERROR_WEBHOOK_URL?.trim();
  if (isValidWebhookUrl(webhookUrl)) {
    tasks.push(
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: 'error',
          text: alertText,
          route: input.routePath || input.path,
          method: input.method,
          digest: input.digest,
          timestamp: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(4000),
      })
    );
  }

  tasks.push(notifyAdminOfOrder(alertText, 'ERROR_ALERT'));

  const settled = await Promise.allSettled(tasks);
  const anyFulfilled = settled.some((r) => r.status === 'fulfilled');
  return { alerted: anyFulfilled };
}

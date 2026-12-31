import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/server/services/order-notifier', () => ({
  notifyAdminOfOrder: vi.fn(async () => ({ dispatched: false, services: {} })),
}));

import { reportServerError, buildErrorAlertMessage } from '@/server/services/error-alerter';

describe('Server Error Alerter (Phase 5)', () => {
  const originalWebhook = process.env.ERROR_WEBHOOK_URL;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalWebhook === undefined) {
      delete process.env.ERROR_WEBHOOK_URL;
    } else {
      process.env.ERROR_WEBHOOK_URL = originalWebhook;
    }
    vi.unstubAllGlobals();
  });

  it('skips alerting outside production when force is not set', async () => {
    const res = await reportServerError({
      message: 'Non-prod error',
      path: '/products',
    });

    expect(res).toEqual({ alerted: false, skipped: true });
  });

  it('redacts sensitive tokens/passwords in alert text', () => {
    const msg = buildErrorAlertMessage({
      message: 'Auth failed with bearer secret_token_123 and password=mysecret',
      path: '/api/test',
      method: 'POST',
    });

    expect(msg).not.toContain('secret_token_123');
    expect(msg).not.toContain('mysecret');
    expect(msg).toContain('[REDACTED]');
  });

  it('dispatches to ERROR_WEBHOOK_URL and rate-limits repeated identical errors', async () => {
    process.env.ERROR_WEBHOOK_URL = 'https://alerts.example.com/hook';
    const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const uniqueRoute = `/test-route-${Date.now()}`;
    const payload = {
      message: 'Unexpected DB timeout',
      path: uniqueRoute,
      method: 'GET',
      force: true,
    };

    const r1 = await reportServerError(payload);
    const r2 = await reportServerError(payload);
    const r3 = await reportServerError(payload);
    const r4 = await reportServerError(payload);

    expect(r1.alerted).toBe(true);
    expect(r2.alerted).toBe(true);
    expect(r3.alerted).toBe(true);
    expect(r4).toEqual({ alerted: false, rateLimited: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

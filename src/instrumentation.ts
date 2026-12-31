import type { Instrumentation } from 'next';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
    const { validateEnv } = await import('@/lib/env');
    validateEnv();
  }
}

export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context
) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') {
    return;
  }

  try {
    const { reportServerError } = await import('@/server/services/error-alerter');
    const message = err instanceof Error ? err.message : String(err);
    const digest =
      typeof err === 'object' && err !== null && 'digest' in err
        ? String((err as { digest?: unknown }).digest)
        : undefined;

    await reportServerError({
      message,
      digest,
      path: request.path,
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    });
  } catch {
    // Never throw from error reporting
  }
};

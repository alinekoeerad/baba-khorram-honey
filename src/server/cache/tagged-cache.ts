import { unstable_cache } from 'next/cache';

/**
 * Wraps an async query function with Next.js Data Cache (`unstable_cache`)
 * and tag-based invalidation, bypassing cache in test environments and
 * falling back to direct execution if cache context is unavailable.
 */
export function createTaggedCache<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  keyParts: string[],
  options: { tags: string[]; revalidate?: number }
): (...args: TArgs) => Promise<TResult> {
  const cached = unstable_cache(fn, keyParts, {
    tags: options.tags,
    revalidate: options.revalidate ?? 300,
  });

  return async (...args: TArgs): Promise<TResult> => {
    if (process.env.NODE_ENV === 'test') {
      return fn(...args);
    }
    try {
      return await cached(...args);
    } catch {
      return fn(...args);
    }
  };
}

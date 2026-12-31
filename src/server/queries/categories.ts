/**
 * Public Category Queries (Phase 4 & Phase 5, Task A)
 * Strictly returns ACTIVE categories.
 */

import { cache } from 'react';
import { db } from '@/server/db/client';
import { createTaggedCache } from '@/server/cache/tagged-cache';

const getCachedPublicCategories = createTaggedCache(
  async (type: 'PRODUCT' | 'RECIPE') => {
    try {
      return await db.category.findMany({
        where: {
          type,
          status: 'ACTIVE',
        },
        orderBy: { sortOrder: 'asc' },
      });
    } catch {
      return [];
    }
  },
  ['public-categories'],
  { tags: ['categories'], revalidate: 300 }
);

export const getPublicCategories = cache(async (type: 'PRODUCT' | 'RECIPE') => {
  return getCachedPublicCategories(type);
});

// Alias for backwards compatibility
export const getActiveCategoriesByType = getPublicCategories;

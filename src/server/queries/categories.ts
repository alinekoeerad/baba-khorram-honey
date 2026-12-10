/**
 * Public Category Queries (Phase 4 & Phase 5, Task A)
 * Strictly returns ACTIVE categories.
 */

import { cache } from 'react';
import { db } from '@/server/db/client';

export const getPublicCategories = cache(async (type: 'PRODUCT' | 'RECIPE') => {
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
});

// Alias for backwards compatibility
export const getActiveCategoriesByType = getPublicCategories;

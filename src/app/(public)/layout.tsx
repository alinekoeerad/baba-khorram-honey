/**
 * Public Layout (Route Group (public)) (Phase 5, Task 2)
 * Loads settings, contact channels, and active categories from the database.
 */

import React from 'react';
import { db } from '@/server/db/client';
import { getPublicSiteSettings, getPublicContactChannels } from '@/server/queries/settings';
import { getPublicCategories } from '@/server/queries/categories';
import { ShellLayout } from '@/components/public/shell-layout';
import { createTaggedCache } from '@/server/cache/tagged-cache';

export const dynamic = 'force-dynamic';

const getCachedPublishedProductSlugs = createTaggedCache(
  async () => {
    try {
      return await db.product.findMany({
        where: { status: 'PUBLISHED' },
        select: { slug: true },
        take: 500,
      });
    } catch {
      return null;
    }
  },
  ['public-published-product-slugs'],
  { tags: ['products'], revalidate: 300 }
);

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [
    settings,
    { contactBarChannels, footerChannels },
    productCategories,
    recipeCategories,
    activeProducts,
  ] = await Promise.all([
    getPublicSiteSettings(),
    getPublicContactChannels(),
    getPublicCategories('PRODUCT'),
    getPublicCategories('RECIPE'),
    getCachedPublishedProductSlugs(),
  ]);

  const publishedProductSlugs: string[] | undefined = Array.isArray(activeProducts)
    ? activeProducts.map((p: any) => p.slug).filter(Boolean)
    : undefined;

  return (
    <ShellLayout
      settings={settings}
      contactBarChannels={contactBarChannels}
      footerChannels={footerChannels}
      productCategories={productCategories}
      recipeCategories={recipeCategories}
      publishedProductSlugs={publishedProductSlugs}
    >
      {children}
    </ShellLayout>
  );
}

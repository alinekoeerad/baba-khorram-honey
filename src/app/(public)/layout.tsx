/**
 * Public Layout (Route Group (public)) (Phase 5, Task 2)
 * Loads settings, contact channels, and active categories from the database.
 */

import React from 'react';
import { db } from '@/server/db/client';
import { getPublicSiteSettings, getPublicContactChannels } from '@/server/queries/settings';
import { getPublicCategories } from '@/server/queries/categories';
import { ShellLayout } from '@/components/public/shell-layout';
import { Footer } from '@/components/public/footer';

export const revalidate = 3600; // 1 hour default ISR, actively revalidated on admin mutation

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
    db.product
      .findMany({
        where: { status: 'PUBLISHED' },
        select: { slug: true },
        take: 500,
      })
      .catch(() => null),
  ]);

  const publishedProductSlugs: string[] | undefined = Array.isArray(activeProducts)
    ? activeProducts.map((p: any) => p.slug).filter(Boolean)
    : undefined;

  return (
    <ShellLayout
      settings={settings}
      contactBarChannels={contactBarChannels}
      productCategories={productCategories}
      recipeCategories={recipeCategories}
      publishedProductSlugs={publishedProductSlugs}
      footer={
        <Footer
          settings={settings}
          channels={footerChannels}
          publishedProductSlugs={publishedProductSlugs}
        />
      }
    >
      {children}
    </ShellLayout>
  );
}

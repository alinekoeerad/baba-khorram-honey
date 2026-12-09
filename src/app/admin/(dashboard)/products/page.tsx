import React from 'react';
import { requireAdmin } from '@/server/auth/require-admin';
import { ProductService } from '@/server/services/product-service';
import { CategoryService } from '@/server/services/category-service';
import { resolveExistingSlugFallback } from '@/server/media/resolve-existing-media';
import { ProductsList } from './products-list';

export const dynamic = 'force-dynamic';

export default async function AdminProductsPage() {
  await requireAdmin({ allowRedirect: true });

  const [productsData, categories] = await Promise.all([
    ProductService.listProducts({ take: 250 }),
    CategoryService.listCategories('PRODUCT'),
  ]);

  const enrichedItems = productsData.items.map((item: any) => {
    const mainUrl =
      item.mainImage?.url ||
      (item.mainImage?.storageKey ? `/uploads/${item.mainImage.storageKey}` : null) ||
      (item.slug
        ? resolveExistingSlugFallback(
            [`/images/products/${item.slug}.webp`, `/images/products/${item.slug}.jpg`],
            null
          )
        : null);
    return {
      ...item,
      imageUrl: mainUrl,
    };
  });

  return (
    <ProductsList
      initialProducts={enrichedItems}
      categories={categories}
      totalCount={productsData.totalCount}
    />
  );
}

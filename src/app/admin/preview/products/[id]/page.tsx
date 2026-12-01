import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { requireAdmin } from '@/server/auth/require-admin';
import { db } from '@/server/db/client';
import { ProductDetailView } from '@/components/public/product-detail-view';
import { DEFAULT_PRODUCT_IMAGE, normalizeEntityMediaForView } from '@/lib/media-url';
import { resolveExistingSlugFallback } from '@/server/media/resolve-existing-media';
import type { Metadata } from 'next';

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'پیش‌نویس',
  PUBLISHED: 'منتشرشده',
  ARCHIVED: 'بایگانی‌شده',
};

export const metadata: Metadata = {
  title: 'پیش‌نمایش محصول | پنل مدیریت',
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

export default async function ProductPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin({ allowRedirect: true });
  const { id } = await params;

  const product = await db.product.findUnique({
    where: { id },
    include: {
      categories: { include: { category: true } },
      mainImage: true,
      benefits: { orderBy: { sortOrder: 'asc' } },
      options: { orderBy: { sortOrder: 'asc' } },
      gallery: { orderBy: { sortOrder: 'asc' }, include: { asset: true } },
    },
  });

  if (!product) {
    notFound();
  }

  const slugFallback = product.slug
    ? resolveExistingSlugFallback(
        [`/images/products/${product.slug}.webp`, `/images/products/${product.slug}.jpg`],
        DEFAULT_PRODUCT_IMAGE
      )
    : DEFAULT_PRODUCT_IMAGE;

  const normalizedProduct = normalizeEntityMediaForView(product, 'product', slugFallback);

  return (
    <div dir="rtl">
      {/* Top Admin Preview Banner */}
      <div className="bg-[#FEF3C7] border-b border-[#FDE68A] text-xs p-3 sticky top-0 z-50 shadow-sm">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-bold text-[#332115]">حالت پیش‌نمایش مدیر:</span>
            <span className="px-2 py-0.5 font-bold bg-[#EFE9E0] text-[#332115]">
              وضعیت: {STATUS_LABELS[product.status] || product.status}
            </span>
            <span className="text-[#5C5248] font-mono" dir="ltr">
              /{product.slug}
            </span>
          </div>
          <Link
            href={`/admin/products/${product.id}`}
            className="text-xs font-bold text-[#D97706] hover:underline shrink-0"
          >
            بازگشت به ویرایشگر ←
          </Link>
        </div>
      </div>

      {/* Real Product Detail View Component (Phase 8 Task 6) */}
      <ProductDetailView product={normalizedProduct} isAdminPreview={true} />
    </div>
  );
}

import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { requireAdmin } from '@/server/auth/require-admin';
import { db } from '@/server/db/client';
import { RecipeDetailView } from '@/components/public/recipe-detail-view';
import { DEFAULT_RECIPE_IMAGE, normalizeEntityMediaForView } from '@/lib/media-url';
import { resolveExistingSlugFallback } from '@/server/media/resolve-existing-media';
import type { Metadata } from 'next';

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'پیش‌نویس',
  PUBLISHED: 'منتشرشده',
  ARCHIVED: 'بایگانی‌شده',
};

export const metadata: Metadata = {
  title: 'پیش‌نمایش دستور پخت | پنل مدیریت',
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

export default async function RecipePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin({ allowRedirect: true });
  const { id } = await params;

  const recipe = await db.recipe.findUnique({
    where: { id },
    include: {
      categories: { include: { category: true } },
      mainImage: true,
      ingredients: { orderBy: { sortOrder: 'asc' } },
      steps: { orderBy: { sortOrder: 'asc' } },
      gallery: { orderBy: { sortOrder: 'asc' }, include: { asset: true } },
    },
  });

  if (!recipe) {
    notFound();
  }

  const isDessert = Boolean(
    recipe.categories?.some?.((c: any) => c.category?.slug === 'desserts' || c.category?.slug === 'dessert')
  );
  const slugFallback = recipe.slug
    ? resolveExistingSlugFallback(
        [
          isDessert ? `/uploads/recipes/dessert-${recipe.slug}.webp` : `/uploads/recipes/drink-${recipe.slug}.webp`,
          `/images/recipes/${recipe.slug}.webp`,
          `/images/recipes/${recipe.slug}.jpg`,
        ],
        DEFAULT_RECIPE_IMAGE
      )
    : DEFAULT_RECIPE_IMAGE;

  const normalizedRecipe = normalizeEntityMediaForView(recipe, 'recipe', slugFallback);

  return (
    <div dir="rtl">
      {/* Top Admin Preview Banner */}
      <div className="bg-[#FEF3C7] border-b border-[#FDE68A] text-xs p-3 sticky top-0 z-50 shadow-sm">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-bold text-[#332115]">حالت پیش‌نمایش مدیر:</span>
            <span className="px-2 py-0.5 font-bold bg-[#EFE9E0] text-[#332115]">
              وضعیت: {STATUS_LABELS[recipe.status] || recipe.status}
            </span>
            <span className="text-[#5C5248] font-mono" dir="ltr">
              /{recipe.slug}
            </span>
          </div>
          <Link
            href={`/admin/recipes/${recipe.id}`}
            className="text-xs font-bold text-[#D97706] hover:underline shrink-0"
          >
            بازگشت به ویرایشگر ←
          </Link>
        </div>
      </div>

      {/* Real Recipe Detail View Component (Phase 8 Task 6) */}
      <RecipeDetailView recipe={normalizedRecipe} isAdminPreview={true} />
    </div>
  );
}

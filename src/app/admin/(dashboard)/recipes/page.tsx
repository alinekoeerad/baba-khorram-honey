import React from 'react';
import { requireAdmin } from '@/server/auth/require-admin';
import { RecipeService } from '@/server/services/recipe-service';
import { CategoryService } from '@/server/services/category-service';
import { resolveExistingSlugFallback } from '@/server/media/resolve-existing-media';
import { RecipesList } from './recipes-list';

export const dynamic = 'force-dynamic';

export default async function AdminRecipesPage() {
  await requireAdmin({ allowRedirect: true });

  const [recipesData, categories] = await Promise.all([
    RecipeService.listRecipes({ take: 250 }),
    CategoryService.listCategories('RECIPE'),
  ]);

  const enrichedItems = recipesData.items.map((item: any) => {
    const mainUrl =
      item.mainImage?.url ||
      (item.mainImage?.storageKey ? `/uploads/${item.mainImage.storageKey}` : null) ||
      (item.slug
        ? resolveExistingSlugFallback(
            [
              `/images/recipes/${item.slug}.webp`,
              `/images/recipes/${item.slug}.jpg`,
              `/uploads/recipes/dessert-${item.slug}.webp`,
              `/uploads/recipes/drink-${item.slug}.webp`,
            ],
            null
          )
        : null);
    return {
      ...item,
      imageUrl: mainUrl,
    };
  });

  return (
    <RecipesList
      initialRecipes={enrichedItems}
      categories={categories}
      totalCount={recipesData.totalCount}
    />
  );
}

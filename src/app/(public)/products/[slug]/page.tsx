/**
 * Product Detail Page (Phase 8 Task 5 & Task 7)
 * URL: /products/[slug]
 *
 * Requirements:
 * - Shared centered layout on wooden background (ProductDetailView)
 * - 404 for DRAFT/ARCHIVED or non-existent items
 * - 301 permanent redirect for old slugs via SlugRedirect
 * - generateMetadata with canonical URL and Open Graph
 * - JSON-LD schema.org/Product (without offers per Brief Section 13)
 * - AddToCartSlot placeholder component
 */

import React from 'react';
import { db } from '@/server/db/client';
import { serializeJsonLd } from '@/lib/utils';
import { resolveAssetUrl } from '@/lib/media-url';
import { DEFAULT_OG_IMAGE_PATH, getSiteUrl, toAbsoluteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

export async function generateStaticParams() {
  try {
    const products = await db.product.findMany({
      where: { status: 'PUBLISHED' },
      select: { slug: true },
    });
    return (products || []).map((p: any) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getPublicProductBySlug } from '@/server/queries/products';
import { getPublicSiteSettings } from '@/server/queries/settings';
import { ProductDetailView } from '@/components/public/product-detail-view';

interface ProductPageProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<{
    theme?: string;
  }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { product, redirect } = await getPublicProductBySlug(slug);

  if (redirect) {
    return {
      title: 'انتقال نشانی | عسل باباخُرم',
    };
  }

  if (!product) {
    return {
      title: 'محصول یافت نشد | عسل باباخُرم',
    };
  }

  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/products/${product.slug}`;
  const description =
    product.shortDescription ||
    product.description ||
    `خرید مستقیم و بررسی خواص ${product.nameFa} با تضمین اصالت و خلوص ۱۰۰٪ طبیعی`;

  const resolvedMainPath = resolveAssetUrl(product.mainImage, (product as any).imageUrl);
  const mainImageUrl = resolvedMainPath
    ? toAbsoluteUrl(resolvedMainPath, siteUrl)
    : undefined;
  const ogImageUrl = mainImageUrl || toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH, siteUrl);

  return {
    title: `${product.nameFa} | عسل باباخُرم`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${product.nameFa} | عسل باباخُرم`,
      description,
      url: canonicalUrl,
      type: 'website',
      locale: 'fa_IR',
      siteName: 'عسل باباخُرم',
      images: [{ url: ogImageUrl, alt: product.nameFa }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${product.nameFa} | عسل باباخُرم`,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function ProductDetailPage({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  const [resolvedSearchParams, { product, relatedProducts, redirect }, settings] = await Promise.all([
    searchParams ? searchParams : Promise.resolve({} as Record<string, string | string[] | undefined>),
    getPublicProductBySlug(slug),
    getPublicSiteSettings(),
  ]);
  const rawTheme = resolvedSearchParams?.theme;
  const themeOverride = typeof rawTheme === 'string' ? rawTheme : undefined;

  // 1. Handle 301 Permanent Redirect
  if (redirect) {
    permanentRedirect(redirect.destination);
  }

  // 2. Handle 404 for Draft/Archived/Missing
  if (!product) {
    notFound();
  }

  // 3. Build JSON-LD (schema.org/Product + BreadcrumbList without fake offers)
  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/products/${product.slug}`;
  const resolvedMainPath = resolveAssetUrl(product.mainImage, (product as any).imageUrl);
  const galleryPaths = Array.isArray(product.gallery)
    ? product.gallery
        .map((g: any) => resolveAssetUrl(g?.asset, g?.url))
        .filter((p: string | null): p is string => Boolean(p))
    : [];
  const rawImageUrls = [resolvedMainPath, ...galleryPaths]
    .filter((p): p is string => Boolean(p))
    .map((p) => toAbsoluteUrl(p, siteUrl));
  const imageUrls = Array.from(
    new Set(rawImageUrls.length > 0 ? rawImageUrls : [toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH, siteUrl)])
  );

  const categoryNames = (product.categories || [])
    .map((c: any) => c.category?.name || c.category?.nameFa)
    .filter(Boolean);
  const primaryCategory = product.categories?.[0]?.category;
  const primaryCategoryName = primaryCategory?.name || primaryCategory?.nameFa;

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'خانه', item: siteUrl },
    { '@type': 'ListItem', position: 2, name: 'محصولات', item: `${siteUrl}/products` },
    ...(primaryCategoryName && primaryCategory?.slug
      ? [
          {
            '@type': 'ListItem',
            position: 3,
            name: primaryCategoryName,
            item: `${siteUrl}/products?category=${primaryCategory.slug}`,
          },
        ]
      : []),
  ];
  breadcrumbItems.push({
    '@type': 'ListItem',
    position: breadcrumbItems.length + 1,
    name: product.nameFa,
    item: canonicalUrl,
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        '@id': `${canonicalUrl}#product`,
        url: canonicalUrl,
        name: product.nameFa,
        image: imageUrls,
        description: product.shortDescription || product.description || undefined,
        sku: product.slug,
        brand: {
          '@type': 'Brand',
          name: settings.siteNameFa || 'عسل باباخُرم',
        },
        category: categoryNames.length > 0 ? categoryNames.join(', ') : undefined,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ProductDetailView
        product={product}
        relatedProducts={relatedProducts}
        cartEnabled={settings.cartEnabled}
        themeOverride={themeOverride}
      />
    </>
  );
}

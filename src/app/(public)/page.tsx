/**
 * Public Homepage (Exact Polish matching honey.com & Fully Dynamic from CMS)
 *
 * Implements:
 * 1. Dynamic database section rendering via DynamicSectionRenderer when active sections exist in CMS.
 * 2. Seamless fallback to canonical homepage sections when CMS database sections are not yet populated.
 * 3. Consecutive WOOD background sections merge seamlessly via WoodGroup without borders or seams.
 */

import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { PillButton } from '@/components/ui/pill-button';
import { serializeJsonLd } from '@/lib/utils';
import { DEFAULT_OG_IMAGE_PATH, getSiteUrl, toAbsoluteUrl } from '@/lib/site-url';
import { resolveAssetUrl } from '@/lib/media-url';
import { uiStringsFa } from '@/content/ui-strings.fa';
import { getPublicSiteSettings } from '@/server/queries/settings';
import { WoodBackground } from '@/components/ui/wood-background';
import { WoodGroup } from '@/components/ui/wood-group';
import { Container } from '@/components/ui/container';
import { HeroSlider } from '@/components/public/hero-slider';
import { RecipeCarousel, ThreeRecipeCarousels } from '@/components/public/recipe-carousel';
import { ProductCarousel } from '@/components/public/product-carousel';
import { ProductGridSection } from '@/components/public/product-grid-section';
import { DynamicSectionRenderer } from '@/components/public/dynamic-section-renderer';
import { ArtisanHeritageShowcase } from '@/components/public/artisan-heritage-showcase';
import { HoneyFinder } from '@/components/public/honey-finder';
import { TestimonialsSection } from '@/components/public/testimonials-section';
import { FaqSection } from '@/components/public/faq-section';
import { FAQ_ENTRIES } from '@/content/faq-data';
import { getPublicHomepageSections } from '@/server/queries/homepage-sections';
import { getPublicProducts } from '@/server/queries/products';
import { getPublicRecipes } from '@/server/queries/recipes';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSiteSettings().catch(() => null);
  const siteUrl = getSiteUrl();
  const brandName = settings?.siteNameFa || uiStringsFa.brand.name;
  const title =
    settings?.seoTitle?.trim() || `${brandName} | ${settings?.tagline || uiStringsFa.brand.tagline}`;
  const description = settings?.seoDescription?.trim() || uiStringsFa.brand.description;
  const ogPath = resolveAssetUrl(settings?.ogImage) || DEFAULT_OG_IMAGE_PATH;
  const ogImageUrl = toAbsoluteUrl(ogPath, siteUrl);

  return {
    title,
    description,
    alternates: {
      canonical: '/',
    },
    openGraph: {
      title,
      description,
      url: siteUrl,
      siteName: brandName,
      locale: 'fa_IR',
      type: 'website',
      images: [{ url: ogImageUrl, alt: brandName }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

const DEFAULT_HOME_FAQS = FAQ_ENTRIES.filter((entry) => entry.featuredOnHome).map((entry) => ({
  id: entry.id,
  question: entry.question,
  answer: entry.shortAnswer,
  categoryLabel: entry.categoryLabel,
}));

function isSectionVisible(section: any, products: any[], recipes: any[]): boolean {
  if (section.type === 'VIDEO') {
    return false;
  }
  if (section.type === 'CARD_CAROUSEL') {
    const source = section.content?.source || 'RECIPES';
    if (source === 'PRODUCTS') {
      return Array.isArray(products) && products.length > 0;
    }
    if (source === 'RECIPES') {
      return Array.isArray(recipes) && recipes.length > 0;
    }
    if (source === 'SELECTED') {
      const selectedIds: string[] = Array.isArray(section.content?.selectedItems) ? section.content.selectedItems : [];
      const matchedP = products.filter((p) => (p.status === 'PUBLISHED' || !p.status) && selectedIds.includes(p.id));
      const matchedR = recipes.filter((r) => (r.status === 'PUBLISHED' || !r.status) && selectedIds.includes(r.id));
      return matchedP.length > 0 || matchedR.length > 0;
    }
  }
  if (section.type === 'HONEY_FINDER' || section.template === 'honey-finder-default') {
    return Array.isArray(products) && products.length > 0;
  }
  return true;
}

export default async function HomePage() {
  const [dbSections, productsRes, recipesRes] = await Promise.all([
    getPublicHomepageSections().catch((err) => {
      console.error('[HomePage] Failed to load homepage sections:', err);
      return [] as any[];
    }),
    getPublicProducts({ take: 12 }).catch((err) => {
      console.error('[HomePage] Failed to load products:', err);
      return null;
    }),
    getPublicRecipes({ take: 200 }).catch((err) => {
      console.error('[HomePage] Failed to load recipes:', err);
      return null;
    }),
  ]);

  const dbProducts: any[] = productsRes
    ? productsRes.products || productsRes.items || (Array.isArray(productsRes) ? productsRes : [])
    : [];
  const dbRecipes: any[] = recipesRes
    ? recipesRes.recipes || recipesRes.items || (Array.isArray(recipesRes) ? recipesRes : [])
    : [];

  // Ensure CARD_CAROUSEL sections using SELECTED items beyond the first 12 are hydrated
  const selectedIds = new Set<string>();
  for (const sec of dbSections) {
    if (
      sec?.type === 'CARD_CAROUSEL' &&
      sec?.content?.source === 'SELECTED' &&
      Array.isArray(sec?.content?.selectedItems)
    ) {
      for (const id of sec.content.selectedItems) {
        if (typeof id === 'string' && id) selectedIds.add(id);
      }
    }
  }

  let displayProducts = dbProducts;
  let displayRecipes = dbRecipes;

  if (selectedIds.size > 0) {
    const existingProductIds = new Set(dbProducts.map((p: any) => p.id));
    const existingRecipeIds = new Set(dbRecipes.map((r: any) => r.id));
    const missingIds = Array.from(selectedIds).filter(
      (id) => !existingProductIds.has(id) && !existingRecipeIds.has(id)
    );

    if (missingIds.length > 0) {
      try {
        const [allProdsRes, allRecsRes] = await Promise.all([
          getPublicProducts({ ids: missingIds, take: missingIds.length }),
          getPublicRecipes({ ids: missingIds, take: missingIds.length }),
        ]);
        const extraProducts = allProdsRes.products || [];
        const extraRecipes = allRecsRes.recipes || [];
        if (extraProducts.length > 0) {
          displayProducts = [...dbProducts, ...extraProducts];
        }
        if (extraRecipes.length > 0) {
          displayRecipes = [...dbRecipes, ...extraRecipes];
        }
      } catch {
        // Non-blocking fallback
      }
    }
  }

  const siteUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: 'عسل باباخُرم',
        url: siteUrl,
        logo: `${siteUrl}/images/footer-logo.webp`,
        description: 'تولید و عرضه مستقیم انواع عسل طبیعی، خام و ارگانیک از دل کوهستان',
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'IR',
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: 'عسل باباخُرم',
        publisher: {
          '@id': `${siteUrl}/#organization`,
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${siteUrl}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };

  // Filter out sections that have no content to display
  const visibleSections = dbSections.filter((sec) => isSectionVisible(sec, displayProducts, displayRecipes));

  // If active CMS database sections exist, render them dynamically
  if (visibleSections.length > 0) {
    // Group consecutive sections by background === 'WOOD' for seamless merging
    const groupedSections: Array<{ isWood: boolean; sections: any[] }> = [];
    visibleSections.forEach((sec) => {
      const isWood = sec.background === 'WOOD';
      const lastGroup = groupedSections[groupedSections.length - 1];
      if (lastGroup && lastGroup.isWood === isWood) {
        lastGroup.sections.push(sec);
      } else {
        groupedSections.push({ isWood, sections: [sec] });
      }
    });

    return (
      <div className="flex flex-col w-full overflow-hidden">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        {groupedSections.map((group, gIdx) => {
          if (group.isWood) {
            return (
              <WoodGroup key={`wood-group-${gIdx}`}>
                {group.sections.map((section) => (
                  <DynamicSectionRenderer
                    key={section.id}
                    section={section}
                    products={displayProducts}
                    recipes={displayRecipes}
                    noBackground={true}
                  />
                ))}
              </WoodGroup>
            );
          }
          return group.sections.map((section) => (
            <DynamicSectionRenderer
              key={section.id}
              section={section}
              products={displayProducts}
              recipes={displayRecipes}
            />
          ));
        })}
      </div>
    );
  }

  // Canonical Fallback Rendering
  return (
    <div className="flex flex-col w-full overflow-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      {/* 1. Hero Section */}
      <HeroSlider />

      {/* 2. Brand Intro Section */}
      <section className="py-14 sm:py-20 lg:py-24 bg-white" aria-labelledby="brand-intro-heading">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-md lg:max-w-none overflow-hidden rounded-none shadow-md">
                <Image
                  src="/images/hero/feature-honey.jpg"
                  alt="عسل اصیل و طبیعی باباخُرم"
                  className="w-full h-auto object-cover"
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  width={600}
                  height={380}
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5 sm:space-y-6 text-right">
              <h2
                id="brand-intro-heading"
                className="text-2xl sm:text-4xl lg:text-5xl font-black text-[#2E6930] leading-snug sm:leading-normal"
              >
                تنوعی از دل طبیعت، تعهدی به کیفیت و اعتماد
              </h2>
              <p className="text-sm sm:text-base lg:text-lg text-[#4A423A] leading-loose text-justify font-medium">
                با نزدیک به یک دهه تجربه، عشق به کیفیت و احترام به انتخاب شما، در مسیر عرضه عسل و فرآورده‌های زنبورعسل گام برداشته‌ایم. با گردآوری مجموعه‌ای متنوع از عسل‌های مناطق مختلف ایران و ارائه محصولاتی همچون ژل رویال، گرده گل و بره‌موم، تلاش کرده‌ایم دنیایی متنوع از طعم‌ها و ویژگی‌های منحصربه‌فرد طبیعت را در اختیار شما قرار دهیم. کیفیت محصولات، آزمایش و بررسی پیش از عرضه و همراهی کارشناسان ما، بخشی از تعهد باباخُرم به اعتماد و رضایت شماست.
              </p>
              <div className="pt-2">
                <PillButton variant="green" size="lg" href="/about">
                  بیشتر
                </PillButton>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Consecutive Wood Sections: Products Grid, 3 Recipe Carousels, Crystallization */}
      <WoodGroup>
        {/* 3. Honey Products 4-Column Grid */}
        {displayProducts.length > 0 && (
          <ProductGridSection products={displayProducts as any} noBackground={true} />
        )}

        {/* 4. Three Separate Recipe Carousels (Breakfasts, Desserts, Drinks) */}
        {displayRecipes.length > 0 && (
          <ThreeRecipeCarousels recipes={displayRecipes as any} noBackground={true} />
        )}

        {/* 5. Honey Crystallization Section */}
        <section className="py-14 sm:py-20 lg:py-28 border-none overflow-hidden" aria-labelledby="crystallization-heading">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16 items-center">
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-56 h-56 sm:w-80 sm:h-80 lg:w-92 lg:h-92 rounded-full overflow-hidden border-4 sm:border-8 border-white shadow-2xl">
                  <Image
                    src="/images/products/astragalus.webp"
                    alt="فرآیند رس بستن یا کریستالیزه شدن عسل"
                    className="w-full h-full object-cover object-center rounded-full"
                    sizes="(max-width: 640px) 224px, (max-width: 1024px) 320px, 368px"
                    width={350}
                    height={350}
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4 sm:space-y-6 text-right">
                <div className="text-xs sm:text-base font-black text-[#B45309] tracking-widest uppercase drop-shadow-xs">
                  دانش عسل و سلامت
                </div>
                <h2
                  id="crystallization-heading"
                  className="text-2xl sm:text-4xl lg:text-5xl font-black text-[#2B2017] leading-snug sm:leading-normal drop-shadow-xs"
                >
                  فرآیند رس بستن یا کریستالیزه شدن عسل
                </h2>
                <p className="text-sm sm:text-base lg:text-lg text-[#5C5248] font-medium leading-loose text-justify">
                  چرا برخی عسل‌ها زود سفت می‌شوند و برخی سال‌ها روان می‌مانند؟ آیا رس بستن نشانه تقلب است یا اصالت؟ با علم فیزیکوشیمی عسل، تفاوت عسل‌های روان و رس‌بسته و روش ایمن مایع کردن آن بدون آسیب به آنزیم‌ها آشنا شوید.
                </p>
                <div className="pt-2">
                  <PillButton variant="orange" size="lg" href="/magazine/crystallization">
                    مطالعه در مجله علمی
                  </PillButton>
                </div>
              </div>
            </div>
          </Container>
        </section>
      </WoodGroup>

      {/* 6. Honey FAQ Accordion Section */}
      <FaqSection items={DEFAULT_HOME_FAQS} totalCount={FAQ_ENTRIES.length} />
    </div>
  );
}

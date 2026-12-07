'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { WoodBackground } from '@/components/ui/wood-background';
import { Container } from '@/components/ui/container';
import { PillButton } from '@/components/ui/pill-button';
import { DottedArrowIcon } from '@/components/ui/dotted-arrow-icon';
import { resolveNonAdjacentThemes, getCardThemeStyles } from '@/lib/card-theme';
import { useCardPalette } from '@/lib/card-palette-context';

interface ProductGridItem {
  id: string;
  nameFa?: string;
  title?: string;
  slug: string;
  imageUrl?: string | null;
  secondaryImageUrl?: string | null;
  secondaryImageAsset?: any;
  imageAsset?: any;
  mainImage?: any;
  gallery?: any;
  theme?: string;
  cardTheme?: string;
  focalPoint?: string;
}

export function ProductGridSection({
  products,
  noBackground = false,
  title = 'محصولات ممتاز باباخُرم',
  subtitle = 'عسل‌های خام و تک‌گل برداشت‌شده از پوشش گیاهی بکر و کوهستانی',
  maxItems = 12,
}: {
  products: ProductGridItem[];
  noBackground?: boolean;
  title?: string;
  subtitle?: string;
  maxItems?: number;
}) {
  const palette = useCardPalette();

  const items = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return [];
    return products.slice(0, maxItems);
  }, [products, maxItems]);

  const resolvedThemes = useMemo(() => {
    return resolveNonAdjacentThemes(items, {
      columns: 4,
      isCircular: false,
      palette,
    });
  }, [items, palette]);

  if (items.length === 0) return null;

  const content = (
    <Container>
      <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14 space-y-3 px-2">
        <h2
          id="products-grid-heading"
          className="text-2xl sm:text-4xl lg:text-5xl font-black text-[#2B2017] drop-shadow-md tracking-tight"
        >
          {title}
        </h2>
        {subtitle && (
          <p className="text-[#5C5248] font-bold text-sm sm:text-base lg:text-lg">
            {subtitle}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
        {items.map((p, idx) => {
          const themeKey = resolvedThemes[idx] || 'GREEN';
          const dynamicStyles = getCardThemeStyles(themeKey, palette);
          const titleText = p.nameFa || p.title || 'عسل ممتاز باباخُرم';
          const imageSrc =
            p.imageAsset?.url ||
            (p.imageAsset?.storageKey
              ? p.imageAsset.storageKey.startsWith('/')
                ? p.imageAsset.storageKey
                : `/uploads/${p.imageAsset.storageKey}`
              : null) ||
            p.mainImage?.url ||
            (p.mainImage?.storageKey
              ? p.mainImage.storageKey.startsWith('/')
                ? p.mainImage.storageKey
                : `/uploads/${p.mainImage.storageKey}`
              : null) ||
            p.imageUrl ||
            (p.slug ? `/images/products/${p.slug}.webp` : null) ||
            '/images/honey-jar.jpg';

          const secondaryImageSrc =
            p.secondaryImageUrl ||
            p.secondaryImageAsset?.url ||
            (p.gallery && p.gallery.length > 0
              ? (p.gallery[0]?.asset?.url ||
                  (p.gallery[0]?.asset?.storageKey
                    ? (p.gallery[0].asset.storageKey.startsWith('/')
                        ? p.gallery[0].asset.storageKey
                        : `/uploads/${p.gallery[0].asset.storageKey}`)
                    : null))
              : null);

          const rawFocal = p.focalPoint || (p.imageAsset?.variants as any)?.focalPoint || 'center';
          const FOCAL_MAP: Record<string, string> = {
            top: 'object-top',
            bottom: 'object-bottom',
            left: 'object-left',
            right: 'object-right',
            center: 'object-center',
          };
          const objectPositionClass =
            FOCAL_MAP[rawFocal] ||
            (rawFocal.includes('top')
              ? 'object-top'
              : rawFocal.includes('bottom')
                ? 'object-bottom'
                : 'object-center');

          return (
            <article
              key={p.id || p.slug || idx}
              className="rounded-none overflow-hidden shadow-lg border border-black/10 transition-shadow duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] hover:shadow-[0_16px_36px_rgba(51,33,21,0.28)] group cursor-pointer bg-white flex flex-col"
            >
              <Link
                href={`/products/${p.slug}?theme=${encodeURIComponent(themeKey)}`}
                className="flex flex-col h-full"
              >
                <div className="w-full aspect-[4/3] sm:aspect-[3/4] overflow-hidden shrink-0 relative bg-[#FAF8F5] rounded-none">
                  <Image
                    src={imageSrc}
                    alt={titleText}
                    width={360}
                    height={480}
                    unoptimized={true}
                    priority={idx < 4}
                    className={`w-full h-full object-cover ${objectPositionClass} transform-gpu transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] group-hover:scale-110 will-change-transform rounded-none`}
                  />

                  {/* Desktop Hover Crossfade to Plant Photo */}
                  {secondaryImageSrc && (
                    <div className="hidden sm:block absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] pointer-events-none overflow-hidden rounded-none">
                      <Image
                        src={secondaryImageSrc}
                        alt={titleText}
                        width={360}
                        height={480}
                        unoptimized={true}
                        className={`w-full h-full object-cover ${objectPositionClass} transform-gpu transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] group-hover:scale-110 will-change-transform rounded-none`}
                      />
                    </div>
                  )}

                  {/* Circular Plant Origin Thumbnail Badge */}
                  {secondaryImageSrc && (
                    <div
                      className="absolute bottom-2 left-2 w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden border-2 border-white shadow-lg bg-[#FAF8F5] z-10 pointer-events-none transition-all duration-300 sm:group-hover:opacity-0 sm:group-hover:scale-90"
                      aria-hidden="true"
                    >
                      <Image
                        src={secondaryImageSrc}
                        alt=""
                        width={96}
                        height={96}
                        unoptimized={true}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  )}

                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#1A130E]/80 via-[#1A130E]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] pointer-events-none rounded-none"
                    aria-hidden="true"
                  />
                </div>

                <div
                  style={{
                    backgroundColor: dynamicStyles.bg,
                    color: dynamicStyles.color,
                    borderBottom: `3px solid ${dynamicStyles.borderColor}`,
                  }}
                  className="p-3 sm:p-4 flex-1 flex flex-col justify-between"
                >
                  <h3
                    style={{ color: dynamicStyles.color }}
                    className="font-black text-xs sm:text-sm md:text-base leading-normal line-clamp-2"
                  >
                    {titleText}
                  </h3>

                  <div
                    style={{ borderColor: dynamicStyles.borderColor, color: dynamicStyles.color }}
                    className="mt-2.5 sm:mt-3 pt-2 sm:pt-2.5 border-t flex items-center justify-between text-[11px] sm:text-xs font-black"
                  >
                    <span>مشاهده محصول</span>
                    <DottedArrowIcon
                      direction="left"
                      className="w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-x-1.5"
                    />
                  </div>
                </div>
              </Link>
            </article>
          );
        })}
      </div>

      <div className="text-center mt-10 sm:mt-12">
        <PillButton variant="gold" size="lg" href="/products">
          مشاهده همه محصولات
        </PillButton>
      </div>
    </Container>
  );

  if (noBackground) {
    return (
      <section className="py-12 sm:py-16 lg:py-20 border-none overflow-hidden" aria-labelledby="products-grid-heading">
        {content}
      </section>
    );
  }

  return (
    <WoodBackground className="py-12 sm:py-16 lg:py-20 border-none overflow-hidden" aria-labelledby="products-grid-heading">
      {content}
    </WoodBackground>
  );
}

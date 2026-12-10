/**
 * RecipeCarousel Component (Infinite Looping, Mobile-Responsive & Touch-Friendly)
 *
 * Requirements:
 * - Seamless infinite looping: 1 -> 2 -> 3 -> 4 -> 1 -> 2 -> 3 -> 4 without resetting/jumping back.
 * - Auto-scroll: advances 1 card every 5 seconds continuously, pauses on hover and touch.
 * - Dynamic card step measurement for pixel-perfect card alignment on all screen widths.
 * - Touch swipe support (left/right swipe) for mobile devices.
 * - Responsive card width (w-[270px] on mobile to w-[340px] on desktop) with zero horizontal overflow.
 * - Four card themes: green, orange, yellow (dark text), burgundy, and AUTO (hashed from slug).
 * - Uniform fixed dimensions matching ProductCarousel (240px image height on desktop, object-cover).
 * - Link label with three dots only (LOCKED: NO ARROW / CHEVRON).
 * - Optional noBackground prop to allow seamless merging inside WoodGroup.
 */

'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { WoodBackground } from '@/components/ui/wood-background';
import { Container } from '@/components/ui/container';
import { PillButton } from '@/components/ui/pill-button';
import { resolveNonAdjacentThemes, getCardThemeStyles } from '@/lib/card-theme';
import { useCardPalette } from '@/lib/card-palette-context';
import { ChevronRight, ChevronLeft } from 'lucide-react';

interface RecipeItem {
  id: string;
  title: string;
  slug: string;
  imageUrl?: string | null;
  imageAsset?: any;
  mainImage?: any;
  categories?: any;
  theme?: string;
  cardTheme?: string;
  sortOrder?: number;
}

const THEME_CLASSES: Record<string, { bg: string; text: string }> = {
  GREEN: { bg: 'bg-[#4CA849]', text: 'text-white' },
  ORANGE: { bg: 'bg-[#E08B38]', text: 'text-white' },
  YELLOW: { bg: 'bg-[#C87A14]', text: 'text-white' },
  BURGUNDY: { bg: 'bg-[#9E3556]', text: 'text-white' },
  green: { bg: 'bg-[#4CA849]', text: 'text-white' },
  orange: { bg: 'bg-[#E08B38]', text: 'text-white' },
  yellow: { bg: 'bg-[#C87A14]', text: 'text-white' },
  burgundy: { bg: 'bg-[#9E3556]', text: 'text-white' },
};

import { DottedArrowIcon } from '@/components/ui/dotted-arrow-icon';

export function RecipeCarousel({
  recipes,
  noBackground = false,
  title = 'ترکیبات و دسرهای سلامت‌بخش',
  subtitle = 'دستورهای غذایی سنتی، معجون‌ها و نوشیدنی‌های شگفت‌انگیز با طعم اصیل عسل',
  viewAllHref = '/recipes',
  viewAllLabel = 'مشاهده تمام دستورها',
  compact = false,
}: {
  recipes: RecipeItem[];
  noBackground?: boolean;
  title?: string;
  subtitle?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
  compact?: boolean;
}) {
  const palette = useCardPalette();
  const N = recipes.length;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  // Repeat items if small set to allow generous continuous scroll
  const displayItems = useMemo(() => {
    if (N === 0) return [];
    const list: Array<RecipeItem & { key: string }> = [];
    const repeatCount = N < 6 ? 3 : 2;
    for (let k = 0; k < repeatCount; k++) {
      recipes.forEach((r, idx) => {
        list.push({ ...r, key: `${r.id || r.slug}-${k}-${idx}` });
      });
    }
    return list;
  }, [recipes, N]);

  // Non-adjacent card theme resolution for looping carousel
  const resolvedThemes = useMemo(() => {
    return resolveNonAdjacentThemes(displayItems, {
      columns: displayItems.length,
      isCircular: true,
      palette,
    });
  }, [displayItems, palette]);

  const slideNext = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const isRtl = document.documentElement.dir === 'rtl';
    const card = el.querySelector('article');
    const step = card ? card.offsetWidth + 16 : 286;
    el.scrollBy({ left: isRtl ? -step : step, behavior: 'smooth' });
  }, []);

  const slidePrev = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const isRtl = document.documentElement.dir === 'rtl';
    const card = el.querySelector('article');
    const step = card ? card.offsetWidth + 16 : 286;
    el.scrollBy({ left: isRtl ? step : -step, behavior: 'smooth' });
  }, []);

  // Continuous auto-advance on desktop when not interacting
  useEffect(() => {
    if (isPaused || N === 0) return;
    const timer = setInterval(() => {
      const el = scrollContainerRef.current;
      if (!el) return;
      const isRtl = document.documentElement.dir === 'rtl';
      const card = el.querySelector('article');
      const step = card ? card.offsetWidth + 16 : 286;
      const maxScroll = el.scrollWidth - el.clientWidth;
      const currentScroll = Math.abs(el.scrollLeft);

      if (currentScroll >= maxScroll - 25) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: isRtl ? -step : step, behavior: 'smooth' });
      }
    }, compact ? 6000 : 5000);

    return () => clearInterval(timer);
  }, [isPaused, N, compact]);

  if (N === 0) return null;

  const content = (
    <Container>
      {/* Section Header with High-Contrast Dark Title and Subtitle */}
      <div className={`text-center max-w-2xl mx-auto px-2 ${compact ? 'mb-5 sm:mb-7 space-y-1.5' : 'mb-10 sm:mb-16 space-y-3'}`}>
        <h2
          className={`${compact ? 'text-xl sm:text-3xl lg:text-4xl' : 'text-2xl sm:text-4xl lg:text-5xl'} font-black text-[#2B2017] drop-shadow-md tracking-tight`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className="text-[#5C5248] font-bold text-xs sm:text-sm lg:text-base">
            {subtitle}
          </p>
        )}
      </div>

      {/* Carousel Outer Wrapper */}
      <div
        className="relative flex items-center px-2 sm:px-12"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* RTL Prev Button (Right side) - Hidden on mobile, visible on tablet/desktop */}
        <button
          type="button"
          onClick={slidePrev}
          aria-label="دستور قبلی"
          className="hidden sm:flex absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white text-[#332115] shadow-2xl items-center justify-center transition-all cursor-pointer border border-[#EFE9E0] hover:bg-[#FBBF24] hover:scale-105 active:scale-95"
        >
          <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        {/* Viewport: Native Hardware-Accelerated CSS Scroll-Snap Container */}
        <div
          ref={scrollContainerRef}
          className="w-full overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar py-4 px-[calc(50vw-112px)] sm:px-4 flex gap-3.5 sm:gap-5 will-change-scroll"
          style={{
            scrollSnapType: 'x mandatory',
            WebkitOverflowScrolling: 'touch',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {displayItems.map((r, idx) => {
            const themeKey = resolvedThemes[idx] || 'GREEN';
            const dynamicStyles = getCardThemeStyles(themeKey, palette);

            const isDessert =
              ((r as any).categories && (
                (r as any).categories.includes?.('desserts') ||
                (r as any).categories.includes?.('cat_desserts') ||
                (r as any).categories.some?.((c: any) => (c.category?.slug || c.slug || c) === 'desserts' || (c.category?.slug || c.slug || c) === 'dessert')
              )) ||
              ((r as any).categoryIds && (r as any).categoryIds.includes?.('cat_desserts'));

            const slugFallback = r.slug ? (isDessert ? `/uploads/recipes/dessert-${r.slug}.webp` : `/uploads/recipes/drink-${r.slug}.webp`) : null;

            const imageSrc =
              (r as any).imageAsset?.url ||
              ((r as any).imageAsset?.storageKey ? ((r as any).imageAsset.storageKey.startsWith('/') ? (r as any).imageAsset.storageKey : `/uploads/${(r as any).imageAsset.storageKey}`) : null) ||
              (r as any).mainImage?.url ||
              ((r as any).mainImage?.storageKey ? ((r as any).mainImage.storageKey.startsWith('/') ? (r as any).mainImage.storageKey : `/uploads/${(r as any).mainImage.storageKey}`) : null) ||
              r.imageUrl ||
              slugFallback ||
              `/images/recipe-${((idx % 6) + 1)}.jpg`;

            const rawFocal = (r as any).focalPoint || ((r as any).imageAsset?.variants as any)?.focalPoint || 'center';
            const FOCAL_MAP: Record<string, string> = {
              top: 'object-top',
              bottom: 'object-bottom',
              left: 'object-left',
              right: 'object-right',
              center: 'object-center',
            };
            const objectPositionClass = FOCAL_MAP[rawFocal] || (rawFocal.includes('top') ? 'object-top' : rawFocal.includes('bottom') ? 'object-bottom' : 'object-center');

            return (
              <article
                key={r.key}
                className="shrink-0 w-56 sm:w-60 md:w-64 snap-center rounded-none overflow-hidden shadow-lg border border-black/10 transition-shadow duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] hover:shadow-[0_16px_36px_rgba(51,33,21,0.28)] group cursor-pointer bg-white flex flex-col"
                style={{
                  scrollSnapAlign: 'center',
                  scrollSnapStop: 'always',
                }}
              >
                <Link href={`/recipes/${r.slug}?theme=${encodeURIComponent(themeKey)}`} className="flex flex-col h-full">
                  {/* Image Wrap - Aspect 3:4 portrait presentation with Glassy Magnifier Hover */}
                  <div className="w-full aspect-[3/4] overflow-hidden shrink-0 relative bg-[#FAF8F5] rounded-none">
                    <Image
                      src={imageSrc}
                      alt={r.title}
                      width={360}
                      height={480}
                      sizes="(max-width: 640px) 224px, 256px"
                      unoptimized={!imageSrc.startsWith('/images/')}
                      className={`w-full h-full object-cover ${objectPositionClass} transform-gpu transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] group-hover:scale-110 will-change-transform rounded-none`}
                    />

                    {/* Glassy Overlay on Hover */}
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#1A130E]/80 via-[#1A130E]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] pointer-events-none rounded-none"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Content Wrap */}
                  <div
                    style={{
                      backgroundColor: dynamicStyles.bg,
                      color: dynamicStyles.color,
                      borderBottom: `3px solid ${dynamicStyles.borderColor}`,
                    }}
                    className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between"
                  >
                    {/* Top text */}
                    <h3
                      style={{ color: dynamicStyles.color }}
                      className="font-black text-sm sm:text-base leading-normal line-clamp-2"
                    >
                      {r.title}
                    </h3>

                    {/* Bottom text */}
                    <div
                      style={{ borderColor: dynamicStyles.borderColor, color: dynamicStyles.color }}
                      className="mt-3 pt-2.5 border-t flex items-center justify-between text-xs sm:text-sm font-black"
                    >
                      <span>مشاهده دستور پخت</span>
                      <DottedArrowIcon direction="left" className="w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-x-1.5" />
                    </div>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>

        {/* RTL Next Button (Left side) - Hidden on mobile, visible on tablet/desktop */}
        <button
          type="button"
          onClick={slideNext}
          aria-label="دستور بعدی"
          className="hidden sm:flex absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white text-[#332115] shadow-2xl items-center justify-center transition-all cursor-pointer border border-[#EFE9E0] hover:bg-[#FBBF24] hover:scale-105 active:scale-95"
        >
          <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      </div>

      {/* View All Button */}
      <div className={`text-center ${compact ? 'mt-6 sm:mt-8' : 'mt-10 sm:mt-12'}`}>
        <PillButton variant="gold" size={compact ? 'md' : 'lg'} href={viewAllHref}>
          {viewAllLabel}
        </PillButton>
      </div>
    </Container>
  );

  const sectionPadding = compact ? 'py-8 sm:py-10 lg:py-12' : 'py-14 sm:py-20 lg:py-24';

  if (noBackground) {
    return <section className={`${sectionPadding} border-none overflow-hidden`}>{content}</section>;
  }

  return (
    <WoodBackground className={`${sectionPadding} border-none overflow-hidden`}>
      {content}
    </WoodBackground>
  );
}

function recipeMatchesCategory(recipe: any, slugs: string[], keywords: string[]): boolean {
  const cats = Array.isArray(recipe?.categories) ? recipe.categories : [];
  for (const c of cats) {
    if (typeof c === 'string') {
      const lower = c.toLowerCase();
      if (slugs.some((s) => lower.includes(s)) || keywords.some((k) => c.includes(k))) return true;
    } else if (c && typeof c === 'object') {
      const slug = String(c.category?.slug || c.slug || '').toLowerCase();
      const name = String(c.category?.name || c.name || '');
      if (slugs.some((s) => slug === s || slug.includes(s)) || keywords.some((k) => name.includes(k))) {
        return true;
      }
    }
  }
  const catIds = Array.isArray(recipe?.categoryIds) ? recipe.categoryIds : [];
  for (const id of catIds) {
    const lower = String(id).toLowerCase();
    if (slugs.some((s) => lower.includes(s))) return true;
  }
  return false;
}

export function ThreeRecipeCarousels({
  recipes,
  noBackground = false,
}: {
  recipes: RecipeItem[];
  noBackground?: boolean;
}) {
  const breakfasts = useMemo(
    () => recipes.filter((r) => recipeMatchesCategory(r, ['breakfast'], ['صبحانه'])),
    [recipes]
  );
  const desserts = useMemo(
    () => recipes.filter((r) => recipeMatchesCategory(r, ['dessert', 'desserts'], ['دسر'])),
    [recipes]
  );
  const drinks = useMemo(
    () => recipes.filter((r) => recipeMatchesCategory(r, ['drink', 'drinks'], ['نوشیدنی'])),
    [recipes]
  );

  const inner = (
    <div className="space-y-2 sm:space-y-4">
      {breakfasts.length > 0 && (
        <RecipeCarousel
          recipes={breakfasts}
          noBackground={true}
          title="صبحانه‌ها"
          subtitle="شروع پرانرژی روز با صبحانه‌های مقوی و عسل طبیعی"
          viewAllHref="/recipes?category=breakfast"
          viewAllLabel="مشاهده همه صبحانه‌ها"
          compact={true}
        />
      )}
      {desserts.length > 0 && (
        <RecipeCarousel
          recipes={desserts}
          noBackground={true}
          title="دسرها"
          subtitle="دسرهای خانگی و سالم با طعم اصیل عسل"
          viewAllHref="/recipes?category=desserts"
          viewAllLabel="مشاهده همه دسرها"
          compact={true}
        />
      )}
      {drinks.length > 0 && (
        <RecipeCarousel
          recipes={drinks}
          noBackground={true}
          title="نوشیدنی‌ها"
          subtitle="نوشیدنی‌های خنک و دمنوش‌های گرم با عسل باباخُرم"
          viewAllHref="/recipes?category=drinks"
          viewAllLabel="مشاهده همه نوشیدنی‌ها"
          compact={true}
        />
      )}
    </div>
  );

  if (noBackground) {
    return inner;
  }

  return <WoodBackground className="py-6 sm:py-10 border-none overflow-hidden">{inner}</WoodBackground>;
}

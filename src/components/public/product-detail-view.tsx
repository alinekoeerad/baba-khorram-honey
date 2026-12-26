'use client';

/**
 * ProductDetailView Component
 *
 * Implements:
 * - Desktop 2-Column Responsive Layout (Right: Gallery & Specs, Left: Sticky Purchasing Sidebar).
 * - Mobile Sticky Buy-Bar.
 * - Auto-scrolling Related Products Carousel.
 * - Color Palette Harmonization: Dark contrast text over light wood.
 * - Sharp 90-degree geometric identity (rounded-none).
 */

import React from 'react';
import Link from 'next/link';
import { WoodBackground } from '@/components/ui/wood-background';
import { Container } from '@/components/ui/container';
import { Picture } from '@/components/ui/picture';
import { InteractiveMediaGallery } from '@/components/public/interactive-media-gallery';
import { AddToCartSlot } from '@/components/public/add-to-cart-slot';
import { MobileStickyBuyBar } from '@/components/public/mobile-sticky-buy-bar';
import { ProductCarousel } from '@/components/public/product-carousel';
import { toPersianDigits, resolveItemCardTheme } from '@/lib/domain-utils';
import { getCardThemeStyles, resolveSingleCardTheme } from '@/lib/card-theme';
import { useCardPalette } from '@/lib/card-palette-context';
import { AlertTriangle, ShieldCheck, Truck, Sparkles, CheckCircle2 } from 'lucide-react';
import type { ProductCardViewModel } from '@/server/queries/products';

const THEME_BREADCRUMB_COLORS: Record<string, { primary: string; hover: string; muted: string; hex: string }> = {
  GREEN: {
    primary: 'text-[#4CA849]',
    hover: 'hover:text-[#4CA849]',
    muted: 'text-[#4CA849]/70',
    hex: '#4CA849',
  },
  ORANGE: {
    primary: 'text-[#E08B38]',
    hover: 'hover:text-[#E08B38]',
    muted: 'text-[#E08B38]/70',
    hex: '#E08B38',
  },
  YELLOW: {
    primary: 'text-[#F5A623]',
    hover: 'hover:text-[#F5A623]',
    muted: 'text-[#F5A623]/70',
    hex: '#F5A623',
  },
  BURGUNDY: {
    primary: 'text-[#9E3556]',
    hover: 'hover:text-[#9E3556]',
    muted: 'text-[#9E3556]/70',
    hex: '#9E3556',
  },
};

const SECTION_HEADINGS = [
  'مشخصات گیاه شناسی:',
  'مشخصات گیاه‌شناسی:',
  'مشخصات گیاهی:',
  'موارد مصرف تخم جعفری:',
  'موارد مصرف ریشه جعفری:',
  'موارد مصرف برگ و ساقه جعفری:',
  'موارد مصرف تخم گشنیز:',
  'موارد مصرف برگ و ساقه گشنیز:',
  'موارد مصرف:',
  'خواص ریشه و پوست ساقه:',
  'خواص برگ زرشک:',
  'گون کتیرا:',
  'نکات ضروری:',
  'منابع:',
];

function renderStructuredDescription(text: string) {
  const lines = text.split('\n');
  return lines.map((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) return <div key={idx} className="h-2" />;

    if (SECTION_HEADINGS.includes(line)) {
      return (
        <h3
          key={idx}
          className="pt-3 text-base sm:text-lg font-black text-[#B45309] border-b border-[#FDE68A] pb-1"
        >
          {line.replace(/:$/, '')}
        </h3>
      );
    }

    if (line.startsWith('طبع:')) {
      return (
        <p key={idx} className="text-[#332115] font-medium leading-loose">
          <span className="font-black text-[#B45309]">طبع: </span>
          <span className="font-bold">{line.slice('طبع:'.length).trim()}</span>
        </p>
      );
    }

    if (/^[۰-۹0-9]+[\.\)_]/.test(line)) {
      return (
        <p key={idx} className="text-[#332115] font-medium leading-loose pr-2">
          {line}
        </p>
      );
    }

    return (
      <p key={idx} className="text-[#332115] font-medium leading-loose">
        {line}
      </p>
    );
  });
}

export interface ProductDetailViewProps {
  product: {
    id: string;
    slug: string;
    nameFa: string;
    nameOriginal?: string | null;
    status: string;
    isAvailable: boolean;
    isFeatured: boolean;
    cardTheme: any;
    shortDescription?: string | null;
    description?: string | null;
    foodNature?: string | null;
    vitamins?: string | null;
    harvestSeason?: string | null;
    harvestPlace?: string | null;
    color?: string | null;
    usageWarning?: string | null;
    sucrose?: string | null;
    proline?: string | null;
    mainImage?: any;
    plantImageUrl?: string | null;
    categories?: any[];
    benefits?: Array<string | { id?: string; text?: string; sortOrder?: number }>;
    options?: any[];
    gallery?: Array<{ id: string; asset: any; sortOrder: number }>;
  };
  relatedProducts?: ProductCardViewModel[];
  isAdminPreview?: boolean;
  cartEnabled?: boolean;
  themeOverride?: string;
}

export function ProductDetailView({
  product,
  relatedProducts = [],
  isAdminPreview = false,
  cartEnabled = true,
  themeOverride,
}: ProductDetailViewProps) {
  const metaChips = [
    { label: 'طبع غذایی', value: product.foodNature },
    { label: 'فصل برداشت', value: product.harvestSeason },
    { label: 'محل برداشت', value: product.harvestPlace },
    { label: 'ویتامین‌ها', value: product.vitamins },
    { label: 'رنگ عسل', value: product.color },
  ].filter((chip) => chip.value && chip.value.trim().length > 0);

  const palette = useCardPalette();
  const effectiveThemeKey = (themeOverride && themeOverride !== 'AUTO')
    ? themeOverride
    : (product.cardTheme && product.cardTheme !== 'AUTO' ? product.cardTheme : resolveSingleCardTheme(product, palette));
  const themeStyles = getCardThemeStyles(effectiveThemeKey, palette);
  const firstAvailableOption = (product.options || []).find(
    (o: any) => o && o.isAvailable !== false
  );

  return (
    <WoodBackground className="pt-10 pb-24 sm:py-16 min-h-screen">
      <Container>
        {/* Breadcrumb Navigation */}
        <nav
          aria-label="مسیر راهنما"
          className="flex items-center gap-2 text-xs sm:text-sm font-black mb-8 bg-transparent"
        >
          <Link
            href="/"
            className="text-[#78350F] hover:text-[#5C3A21] hover:underline underline-offset-4 transition-colors font-black"
          >
            صفحه اصلی
          </Link>
          <span className="text-[#786455]" aria-hidden="true">/</span>
          <Link
            href="/products"
            className="text-[#78350F] hover:text-[#5C3A21] hover:underline underline-offset-4 transition-colors font-black"
          >
            محصولات
          </Link>
          <span className="text-[#786455]" aria-hidden="true">/</span>
          <span
            aria-current="page"
            className="truncate max-w-[240px] font-black text-[#5C5248]"
          >
            {product.nameFa}
          </span>
        </nav>

        {/* Two-Column Balanced Hero Showcase: Gallery (Right) & Purchasing Card (Left) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* RIGHT COLUMN (6 Cols): Interactive Luxury Gallery */}
          <div className="lg:col-span-6 w-full text-right order-1">
            <InteractiveMediaGallery
              mainImage={product.mainImage}
              gallery={product.gallery}
              fallbackImageUrl={(product as any).imageUrl || undefined}
              title={product.nameFa}
              aspectRatio="dynamic"
              featuredBadge={product.isFeatured ? 'منتخب باباخُرم' : null}
              accentColor={themeStyles.bg}
            />
          </div>

          {/* LEFT COLUMN (6 Cols): Sticky/Focused Purchasing Card */}
          <div className="lg:col-span-6 w-full space-y-6 text-right order-2">
            <div className="bg-white border-2 border-[#FDE68A] p-6 sm:p-8 rounded-none shadow-xl space-y-6">
              {/* Product Title & Original Name */}
              <div className="space-y-2 border-b border-[#EFE9E0] pb-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#D97706] uppercase tracking-wider">
                    عسل ارگانیک کوهستان
                  </span>
                  <div>
                    {!product.isAvailable ? (
                      <span className="inline-block px-3 py-1 bg-rose-100 text-rose-800 border border-rose-300 text-xs font-black rounded-none shadow-2xs">
                        ناموجود
                      </span>
                    ) : (
                      <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-black rounded-none shadow-2xs">
                        موجود در انبار
                      </span>
                    )}
                  </div>
                </div>

                <h1 className="text-2xl sm:text-4xl font-black text-[#2B2017] leading-snug sm:leading-normal">
                  {product.nameFa}
                </h1>

                {product.nameOriginal && (
                  <p className="text-xs sm:text-sm text-[#786455] font-mono tracking-wide" dir="ltr">
                    {product.nameOriginal}
                  </p>
                )}
              </div>

              {/* Add To Cart Slot with Weight Variation Badges */}
              <AddToCartSlot
                productId={product.id}
                isAvailable={product.isAvailable}
                cartEnabled={cartEnabled}
                options={product.options}
              />

              {/* Trust & Delivery Micro-Features */}
              <div className="pt-4 border-t border-[#EFE9E0] space-y-3 text-xs sm:text-sm text-[#5C5248]">
                <div className="flex items-center gap-2.5">
                  <Truck className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span className="text-[#332115] font-medium">ارسال سریع و رایگان برای سفارش‌های بالای ۱ کیلوگرم</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span className="text-[#332115] font-medium">ضمانت ۱۰۰٪ اصالت و بازگشت بی‌قیدوشرط وجه</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span className="text-[#332115] font-medium">بسته‌بندی ایمن ضدنشت در ظروف شیشه‌ای استاندارد</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sucrose & Proline 2-Column Banner */}
        <div className="mt-8 sm:mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-[#FFFBEB] border border-[#FDE68A] rounded-none shadow-xs text-center">
          <div className="flex flex-col items-center justify-center gap-1.5 p-4 bg-white border border-[#EFE9E0]">
            <div className="text-xs font-black text-[#B45309]">ساکارز</div>
            <div className="text-lg sm:text-xl font-black text-[#2B2017]" dir="auto">
              {product.sucrose?.trim() || '—'}
            </div>
          </div>
          <div className="flex flex-col items-center justify-center gap-1.5 p-4 bg-white border border-[#EFE9E0]">
            <div className="text-xs font-black text-[#B45309]">پرولین</div>
            <div className="text-lg sm:text-xl font-black text-[#2B2017]" dir="auto">
              {product.proline?.trim() || '—'}
            </div>
          </div>
        </div>

        {/* Detailed Information & Characteristics Grid */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Description (7 Cols on Desktop) */}
          <div className="lg:col-span-7 space-y-6 text-right">
            {/* Description & Sensory Notes */}
            {(product.shortDescription || product.description) && (
              <div className="space-y-4 text-right bg-white p-6 sm:p-8 border border-[#EFE9E0] rounded-none shadow-sm">
                {product.shortDescription && (
                  <p className="font-black text-[#B45309] text-base sm:text-lg border-b border-[#FDE68A] pb-3">
                    {product.shortDescription}
                  </p>
                )}
                {product.description && (
                  <div className="text-[#332115] font-medium leading-loose text-sm sm:text-base space-y-1">
                    {renderStructuredDescription(product.description)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Specs & Warnings (5 Cols on Desktop) */}
          <div className="lg:col-span-5 space-y-6 text-right">
            {/* Nutritional Chips: Mountain Flora & Physical Characteristics */}
            {metaChips.length > 0 && (
              <div className="bg-white border border-[#EFE9E0] p-6 rounded-none shadow-sm space-y-4">
                <h3 className="text-base font-black text-[#2B2017] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D97706]" />
                  <span>مشخصات فیزیکی و ویژگی‌های اقلیمی:</span>
                </h3>
                <div className="flex flex-wrap gap-2.5">
                  {metaChips.map((chip, idx) => (
                    <div
                      key={idx}
                      className="px-3.5 py-1.5 bg-[#FFFBEB] border border-[#FDE68A] text-[#2B2017] text-xs sm:text-sm rounded-none font-bold"
                    >
                      <span className="text-[#B45309] font-black ml-1.5">{chip.label}:</span>
                      <span>{chip.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Usage Warning Box */}
            {product.usageWarning && product.usageWarning.trim().length > 0 && (
              <div className="p-5 sm:p-6 bg-[#FEF2F2] border-2 border-[#EF4444]/40 text-right rounded-none shadow-sm">
                <div className="flex items-center gap-2.5 text-[#991B1B] font-black text-base mb-2">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>نکات و موارد منع مصرف</span>
                </div>
                <p className="text-xs sm:text-sm text-[#7F1D1D] leading-relaxed font-medium">
                  {product.usageWarning}
                </p>
              </div>
            )}
          </div>
        </div>
      </Container>

      {/* Related Products Carousel */}
      {relatedProducts && relatedProducts.length > 0 && (
        <ProductCarousel products={relatedProducts} noBackground={true} />
      )}

      {/* Mobile Sticky Buy-Bar */}
      <MobileStickyBuyBar
        productId={product.id}
        productName={product.nameFa}
        isAvailable={product.isAvailable}
        cartEnabled={cartEnabled}
        defaultOptionId={firstAvailableOption?.id}
        defaultOptionLabel={firstAvailableOption?.label}
      />
    </WoodBackground>
  );
}

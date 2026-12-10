'use client';

/**
 * InteractiveMediaGallery Component
 * Luxury multi-image presentation for Persian Honey Products & Recipes.
 *
 * Features:
 * - Unifies mainImage + gallery items with deduplication.
 * - Smooth cross-fade transition on active slide change.
 * - Click-to-Zoom Fullscreen Lightbox Modal with keyboard navigation (Esc, ArrowLeft, ArrowRight).
 * - Next/Previous controls with Persian slide counter (e.g. ۱ از ۴).
 * - Clickable thumbnail strip with active golden highlight (border-2 border-[#F59E0B]).
 * - Sharp 90-degree corners (rounded-none) per Brand UI identity.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { toPersianDigits } from '@/lib/domain-utils';
import { DEFAULT_PRODUCT_IMAGE, normalizeStorageKeyUrl } from '@/lib/media-url';
import {
  ZoomIn,
  ChevronRight,
  ChevronLeft,
  X,
  ExternalLink,
  ImageOff,
} from 'lucide-react';

export interface GallerySlide {
  id?: string;
  url?: string;
  storageKey?: string;
  alt?: string;
  width?: number | null;
  height?: number | null;
  blurDataUrl?: string | null;
  caption?: string | null;
}

export interface InteractiveMediaGalleryProps {
  mainImage?: any;
  gallery?: Array<{ id?: string; asset?: any; sortOrder?: number }>;
  fallbackImageUrl?: string;
  title: string;
  aspectRatio?: 'dynamic' | 'aspect-[4/3]' | 'aspect-4/3' | 'aspect-square' | 'aspect-[16/9]' | 'aspect-16/9';
  featuredBadge?: string | null;
  accentColor?: string;
  className?: string;
}

export function InteractiveMediaGallery({
  mainImage,
  gallery = [],
  fallbackImageUrl,
  title,
  aspectRatio = 'dynamic',
  featuredBadge,
  accentColor,
  className = '',
}: InteractiveMediaGalleryProps) {
  const lbAccent = accentColor || '#F59E0B';
  // 1. Unify and deduplicate slides
  const slides: GallerySlide[] = React.useMemo(() => {
    const list: GallerySlide[] = [];
    const seenKeys = new Set<string>();

    const addSlide = (asset: any) => {
      if (!asset) return;
      if (typeof asset === 'string') {
        const key = asset;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        list.push({
          url: asset,
          alt: title,
          width: 800,
          height: 800,
          blurDataUrl: null,
          caption: null,
        });
        return;
      }

      const key = asset.id || asset.storageKey || asset.url;
      if (key && seenKeys.has(key)) return;
      if (key) seenKeys.add(key);

      const url = normalizeStorageKeyUrl(asset.url) || normalizeStorageKeyUrl(asset.storageKey) || undefined;

      list.push({
        id: asset.id,
        storageKey: asset.storageKey,
        url,
        alt: asset.alt || title,
        width: asset.width ?? 800,
        height: asset.height ?? 800,
        blurDataUrl: asset.blurDataUrl ?? null,
        caption: asset.alt || null,
      });
    };

    if (mainImage) {
      addSlide(mainImage);
    }

    if (Array.isArray(gallery)) {
      gallery.forEach((item) => {
        addSlide(item.asset || item);
      });
    }

    if (list.length === 0 && fallbackImageUrl) {
      const normalizedFallback = normalizeStorageKeyUrl(fallbackImageUrl);
      if (normalizedFallback) {
        list.push({
          url: normalizedFallback,
          alt: title,
          width: 800,
          height: 800,
        });
      }
    }

    return list;
  }, [mainImage, gallery, fallbackImageUrl, title]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const touchStartXRef = React.useRef<number | null>(null);

  const safeFallback = fallbackImageUrl ? normalizeStorageKeyUrl(fallbackImageUrl) : null;
  const getSafeSlideUrl = useCallback(
    (rawUrl?: string) => {
      if (!rawUrl || failedUrls[rawUrl]) {
        if (safeFallback && !failedUrls[safeFallback]) return safeFallback;
        return null;
      }
      return rawUrl;
    },
    [failedUrls, safeFallback]
  );
  const markUrlFailed = useCallback(
    (rawUrl?: string) => {
      if (!rawUrl) return;
      setFailedUrls((prev) => (prev[rawUrl] ? prev : { ...prev, [rawUrl]: true }));
    },
    []
  );

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Lock body scroll when Lightbox is active
  useEffect(() => {
    if (!isLightboxOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isLightboxOpen]);

  // Keep active index bounded if slides length changes
  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  const safeActiveIndex = slides.length > 0 ? Math.min(activeIndex, slides.length - 1) : 0;
  const currentSlide = slides[safeActiveIndex] || slides[0];
  const activeSlideUrl = currentSlide ? getSafeSlideUrl(currentSlide.url) : null;

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (!isLightboxOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLightboxOpen(false);
      } else if (e.key === 'ArrowRight') {
        // In RTL, right arrow normally moves to previous/earlier item
        handlePrev();
      } else if (e.key === 'ArrowLeft') {
        // In RTL, left arrow normally moves to next item
        handleNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, handlePrev, handleNext]);

  const isDynamic = aspectRatio === 'dynamic';
  const aspectClass =
    aspectRatio === 'aspect-square'
      ? 'aspect-square'
      : aspectRatio === 'aspect-[16/9]' || aspectRatio === 'aspect-16/9'
      ? 'aspect-[16/9]'
      : 'aspect-[4/3]';

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Main Showcase Stage */}
      <div className="w-full max-w-[500px] mx-auto bg-white border border-[#E8DFD3] shadow-sm p-2.5 sm:p-4 rounded-none">
        <div
          className={`w-full ${
            isDynamic
              ? 'h-[280px] sm:h-[340px] md:h-[400px] lg:h-[440px]'
              : `${aspectClass} max-h-[440px]`
          } overflow-hidden flex items-center justify-center rounded-none relative group ${activeSlideUrl ? 'cursor-zoom-in' : ''} bg-[#FAF8F5]`}
          onClick={() => {
            if (activeSlideUrl) setIsLightboxOpen(true);
          }}
          role={activeSlideUrl ? 'button' : undefined}
          tabIndex={activeSlideUrl ? 0 : undefined}
          aria-label={activeSlideUrl ? 'بزرگنمایی تصویر در اندازه اصلی' : 'تصویر ثبت نشده'}
          onKeyDown={(e) => {
            if (!activeSlideUrl) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsLightboxOpen(true);
            }
          }}
        >
          {/* Active Slide Hero Image or Clean Empty Placeholder */}
          {activeSlideUrl ? (
            <Image
              key={currentSlide.id || currentSlide.storageKey || currentSlide.url || safeActiveIndex}
              src={activeSlideUrl}
              alt={currentSlide.alt || title}
              width={currentSlide.width ?? 800}
              height={currentSlide.height ?? 800}
              unoptimized={true}
              priority={safeActiveIndex === 0}
              onError={() => markUrlFailed(currentSlide.url)}
              className="w-full h-full max-h-full max-w-full object-contain object-center p-2 sm:p-3 transition-transform duration-300 group-hover:scale-102 rounded-none select-none"
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-6 text-center text-[#786455] gap-2 select-none">
              <ImageOff className="w-10 h-10 text-[#D97706]/50" />
              <span className="text-xs sm:text-sm font-bold">تصویر ثبت نشده است</span>
            </div>
          )}

          {/* Featured Badge */}
          {featuredBadge && (
            <span className="absolute top-3.5 right-3.5 bg-[#D97706] text-white text-xs font-black px-3.5 py-1.5 rounded-none shadow-sm pointer-events-none z-10 border border-[#B45309]">
              {featuredBadge}
            </span>
          )}

          {/* Slide Counter Badge (shown if multiple images) */}
          {slides.length > 1 && (
            <div className="absolute top-3.5 left-3.5 bg-[#2B2017]/85 backdrop-blur-xs text-[#FDE68A] text-[11px] font-bold px-2.5 py-1 rounded-none border border-[#F59E0B]/40 shadow-sm pointer-events-none z-10">
              {toPersianDigits(safeActiveIndex + 1)} از {toPersianDigits(slides.length)}
            </div>
          )}

          {/* Hover Zoom Badge */}
          {activeSlideUrl && (
            <div className="absolute bottom-3 left-3 bg-[#2B2017]/80 hover:bg-[#2B2017] backdrop-blur-xs text-[#FDE68A] text-xs font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-none flex items-center gap-1.5 border border-[#F59E0B]/40 shadow-sm transition-all z-10 pointer-events-none">
              <ZoomIn className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>بزرگنمایی تصویر</span>
            </div>
          )}

          {/* In-Frame Next/Prev Arrows (if multiple slides) */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrev();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/90 hover:bg-[#D97706] text-[#2B2017] hover:text-white border border-[#E8DFD3] shadow-md flex items-center justify-center rounded-none transition-all duration-200 z-10 cursor-pointer sm:opacity-0 group-hover:opacity-100"
                aria-label="تصویر قبلی"
                title="تصویر قبلی"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNext();
                }}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/90 hover:bg-[#D97706] text-[#2B2017] hover:text-white border border-[#E8DFD3] shadow-md flex items-center justify-center rounded-none transition-all duration-200 z-10 cursor-pointer sm:opacity-0 group-hover:opacity-100"
                aria-label="تصویر بعدی"
                title="تصویر بعدی"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Interactive Thumbnail Strip */}
      {slides.length > 1 && (
        <div className="flex items-center justify-center flex-wrap gap-2 sm:gap-3 max-w-[500px] mx-auto pt-1">
          {slides.map((slide, idx) => {
            const isActive = idx === safeActiveIndex;
            return (
              <button
                key={slide.id || slide.storageKey || slide.url || idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                onMouseEnter={() => setActiveIndex(idx)}
                aria-current={isActive ? 'true' : undefined}
                className={`w-14 h-14 sm:w-16 sm:h-16 bg-white p-1 flex items-center justify-center rounded-none overflow-hidden transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'border-2 border-[#D97706] ring-2 ring-[#F59E0B]/30 shadow-xs opacity-100'
                    : 'border border-[#E8DFD3] opacity-70 hover:opacity-100 hover:border-[#D97706] bg-[#FAF8F5]'
                }`}
                aria-label={`نمایش تصویر ${toPersianDigits(idx + 1)}`}
              >
                {(() => {
                  const thumbUrl = getSafeSlideUrl(slide.url);
                  return thumbUrl ? (
                    <Image
                      src={thumbUrl}
                      alt={slide.alt || title}
                      width={128}
                      height={128}
                      unoptimized={true}
                      onError={() => markUrlFailed(slide.url)}
                      className="w-full h-full object-contain object-center rounded-none"
                    />
                  ) : (
                    <ImageOff className="w-5 h-5 text-[#786455]/50" />
                  );
                })()}
              </button>
            );
          })}
        </div>
      )}

      {/* Fullscreen Lightbox Modal (Teleported to document.body to escape stacking contexts) */}
      {isMounted && isLightboxOpen && activeSlideUrl && createPortal(
        <div
          className="fixed inset-0 z-[99999] bg-black/92 backdrop-blur-md flex flex-col justify-between items-center p-3 sm:p-6 select-none animate-in fade-in duration-200"
          onClick={() => setIsLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="بزرگنمایی تصویر"
        >
          {/* Header Bar */}
          <div
            className="w-full max-w-5xl flex flex-nowrap items-center justify-between text-white pb-2.5 sm:pb-3 border-b border-stone-800 gap-2 min-w-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span
                className="text-xs sm:text-sm font-black truncate min-w-0"
                style={{ color: lbAccent }}
              >
                🍯 {title}
              </span>
              {slides.length > 1 && (
                <span
                  className="text-[11px] sm:text-xs font-bold px-2 py-0.5 bg-stone-800 text-stone-200 rounded-none border shrink-0 whitespace-nowrap"
                  style={{ borderColor: `${lbAccent}66` }}
                >
                  <span className="sm:hidden">
                    {toPersianDigits(safeActiveIndex + 1)}/{toPersianDigits(slides.length)}
                  </span>
                  <span className="hidden sm:inline">
                    تصویر {toPersianDigits(safeActiveIndex + 1)} از {toPersianDigits(slides.length)}
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {activeSlideUrl && (
                <a
                  href={activeSlideUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 transition-colors rounded-none"
                  title="باز کردن در برگه جدید"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 bg-[#2B2017] hover:bg-red-700 text-white text-xs font-bold transition-colors rounded-none border cursor-pointer shadow-sm"
                style={{ borderColor: `${lbAccent}80` }}
                title="بستن (Esc)"
                aria-label="بستن پنجره بزرگنمایی"
              >
                <X className="w-4 h-4" style={{ color: lbAccent }} />
                <span>
                  بستن<span className="hidden md:inline"> (Esc)</span>
                </span>
              </button>
            </div>
          </div>

          {/* Main Stage of Lightbox */}
          <div
            className="relative flex-1 w-full max-w-5xl flex items-center justify-center p-1 sm:px-16 sm:py-2 my-2 min-h-0"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              if (slides.length <= 1) return;
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (slides.length <= 1 || touchStartXRef.current === null) return;
              const endX = e.changedTouches[0]?.clientX;
              if (typeof endX === 'number') {
                const delta = endX - touchStartXRef.current;
                if (delta > 40) {
                  handleNext();
                } else if (delta < -40) {
                  handlePrev();
                }
              }
              touchStartXRef.current = null;
            }}
          >
            {/* Prev Navigation Button (Desktop) */}
            {slides.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 bg-stone-900/80 hover:bg-[#F59E0B] text-white hover:text-[#2B2017] items-center justify-center rounded-none border border-stone-700 shadow-lg transition-colors cursor-pointer z-10"
                aria-label="تصویر قبلی"
                title="تصویر قبلی (کلید فلش راست)"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}

            {/* Display High-Res Image Frame */}
            <div className="relative flex items-center justify-center">
              <img
                src={activeSlideUrl}
                alt={currentSlide.alt || title}
                onError={() => markUrlFailed(currentSlide.url)}
                className="max-w-[94vw] sm:max-w-[78vw] max-h-[68vh] sm:max-h-[72vh] object-contain rounded-none border border-stone-700/70 shadow-[0_20px_60px_rgba(0,0,0,0.75)] bg-stone-950/80"
              />
            </div>

            {/* Next Navigation Button (Desktop) */}
            {slides.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 bg-stone-900/80 hover:bg-[#F59E0B] text-white hover:text-[#2B2017] flex items-center justify-center rounded-none border border-stone-700 shadow-lg transition-colors cursor-pointer z-10"
                aria-label="تصویر بعدی"
                title="تصویر بعدی (کلید فلش چپ)"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Lightbox Footer & Thumbnail Strip */}
          <div
            className="w-full max-w-5xl pt-2.5 sm:pt-3 border-t border-stone-800 flex flex-col items-center gap-2 min-w-0"
            onClick={(e) => e.stopPropagation()}
          >
            {currentSlide.caption && currentSlide.caption !== title && (
              <p className="text-xs text-stone-300 font-medium text-center max-w-2xl line-clamp-2 break-words [overflow-wrap:anywhere]">
                {currentSlide.caption}
              </p>
            )}

            {slides.length > 1 && (
              <div className="flex items-center justify-center gap-2 sm:gap-3 w-full py-1">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="flex sm:hidden w-10 h-10 shrink-0 bg-stone-900 hover:bg-stone-800 text-white items-center justify-center rounded-none border border-stone-700 cursor-pointer"
                  aria-label="تصویر قبلی"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1 px-1">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id || s.storageKey || s.url || idx}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-current={idx === safeActiveIndex ? 'true' : undefined}
                      className={`w-14 h-14 shrink-0 bg-stone-800/80 border rounded-none p-1 transition-all cursor-pointer ${
                        idx === safeActiveIndex
                          ? 'scale-105'
                          : 'border-stone-700 opacity-85 hover:opacity-100'
                      }`}
                      style={
                        idx === safeActiveIndex
                          ? { borderColor: lbAccent, boxShadow: `0 0 0 2px ${lbAccent}66` }
                          : undefined
                      }
                    >
                      {(() => {
                        const lbThumbUrl = getSafeSlideUrl(s.url);
                        return lbThumbUrl ? (
                          <img
                            src={lbThumbUrl}
                            alt={s.alt || ''}
                            onError={() => markUrlFailed(s.url)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageOff className="w-4 h-4 text-stone-500 mx-auto" />
                        );
                      })()}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleNext}
                  className="flex sm:hidden w-10 h-10 shrink-0 bg-stone-900 hover:bg-stone-800 text-white items-center justify-center rounded-none border border-stone-700 cursor-pointer"
                  aria-label="تصویر بعدی"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

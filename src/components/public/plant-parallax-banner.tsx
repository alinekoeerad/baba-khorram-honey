'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { Container } from '@/components/ui/container';

export interface PlantParallaxBannerProps {
  imageUrl: string;
  title: string;
  productName: string;
  foodNature?: string | null;
  harvestPlace?: string | null;
  harvestSeason?: string | null;
}

export function PlantParallaxBanner({
  imageUrl,
  title,
  productName,
  foodNature,
  harvestPlace,
  harvestSeason,
}: PlantParallaxBannerProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let rafId: number | null = null;

    const updateParallax = () => {
      rafId = null;
      const section = sectionRef.current;
      const img = imgRef.current;
      if (!section || !img) return;

      const rect = section.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -rect.top / Math.max(rect.height, 1)));
      img.style.objectPosition = `50% ${(10 + progress * 85).toFixed(1)}%`;
      img.style.transform = `scale(${(1 + progress * 0.06).toFixed(4)})`;
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label={title}
      className="relative w-full h-[340px] sm:h-[420px] lg:h-[500px] overflow-hidden border-b-2 border-[#D9A441]/70 bg-[#23170E] shadow-xl"
    >
      <img
        ref={imgRef}
        src={imageUrl}
        alt={title}
        className="w-full h-full object-cover will-change-transform"
        style={{ objectPosition: '50% 10%' }}
      />

      <div
        className="absolute inset-0 bg-gradient-to-t from-[#1A1109]/85 via-[#1A1109]/25 to-[#1A1109]/45"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,rgba(217,164,65,0.22),transparent_60%)] opacity-70 pointer-events-none"
        aria-hidden="true"
      />

      <Container className="relative z-10 h-full flex flex-col justify-between py-6 sm:py-10 text-right">
        {/* Top Breadcrumb */}
        <nav
          aria-label="مسیر راهنما"
          className="flex items-center gap-2 text-xs sm:text-sm font-black text-white/95 drop-shadow-sm"
        >
          <Link href="/" className="hover:text-[#FDE68A] hover:underline underline-offset-4 transition-colors">
            صفحه اصلی
          </Link>
          <span className="text-white/65" aria-hidden="true">/</span>
          <Link href="/products" className="hover:text-[#FDE68A] hover:underline underline-offset-4 transition-colors">
            محصولات
          </Link>
          <span className="text-white/65" aria-hidden="true">/</span>
          <span className="text-[#FDE68A] truncate max-w-[240px]">{productName}</span>
        </nav>

        {/* Bottom Plant Origin Info */}
        <div>
          <div className="inline-flex items-center gap-1.5 bg-[#D9A441] text-[#23170E] text-[11px] sm:text-xs font-black px-3 py-1 mb-3 shadow-md">
            <Sparkles className="w-3.5 h-3.5" />
            <span>گیاه منشأ شهد</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white drop-shadow-md">
            {title}
          </h2>
          {(foodNature || harvestPlace || harvestSeason) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {foodNature && (
                <span className="bg-white/15 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-bold px-3.5 py-1.5">
                  طبع: {foodNature}
                </span>
              )}
              {harvestPlace && (
                <span className="bg-white/15 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-bold px-3.5 py-1.5">
                  منطقه برداشت: {harvestPlace}
                </span>
              )}
              {harvestSeason && (
                <span className="bg-white/15 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-bold px-3.5 py-1.5">
                  فصل برداشت: {harvestSeason}
                </span>
              )}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}

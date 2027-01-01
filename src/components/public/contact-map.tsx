'use client';

/**
 * Contact Map & Unified Route CTA Component
 *
 * Displays an interactive Google Maps embed centered on the store coordinates
 * with a single cross-platform "مسیریابی تا فروشگاه" action.
 */

import React, { useState } from 'react';
import { Navigation, ExternalLink, RefreshCw } from 'lucide-react';
import { parseLocalizedNumber } from '@/lib/domain-utils';

export interface ContactMapProps {
  latitude?: number;
  longitude?: number;
  zoom?: number;
  siteNameFa: string;
  address?: string;
  workingHours?: string | null;
  tileUrl?: string;
}

export function ContactMap({
  latitude = 35.8339878,
  longitude = 50.9915841,
  zoom = 16,
  siteNameFa = 'عسل باباخُرم',
  address = 'استان البرز، کرج، جهانشهر، بلوار مولانا، کنار گذر لاله',
}: ContactMapProps) {
  const [isLoading, setIsLoading] = useState(true);

  const parsedLat = typeof latitude === 'number' ? latitude : parseLocalizedNumber(latitude);
  const parsedLng = typeof longitude === 'number' ? longitude : parseLocalizedNumber(longitude);
  const safeLat = Number.isFinite(parsedLat) ? parsedLat : 35.8339878;
  const safeLng = Number.isFinite(parsedLng) ? parsedLng : 50.9915841;

  const storeLabel = `${siteNameFa} - ${address}`;
  const googleEmbedUrl = `https://maps.google.com/maps?q=${safeLat},${safeLng}&ll=${safeLat},${safeLng}&hl=fa&z=${zoom}&output=embed`;
  const googleDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${safeLat},${safeLng}`;
  const geoUrl = `geo:${safeLat},${safeLng}?q=${safeLat},${safeLng}(${encodeURIComponent(storeLabel)})`;

  const handleNavigateClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)) {
      e.preventDefault();
      window.location.href = geoUrl;
    }
  };

  return (
    <div className="space-y-5">
      {/* Map Display Frame */}
      <div className="relative w-full h-80 sm:h-96 md:h-[440px] bg-[#FAF7F2] border-2 border-[#D4AF37]/60 overflow-hidden shadow-lg rounded-none">
        {isLoading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#FAF7F2] text-[#2B2017] gap-3">
            <RefreshCw className="w-7 h-7 text-[#D9A441] animate-spin" />
            <p className="text-xs font-black text-[#5C3A21]">در حال بارگذاری نقشه موقعیت مکانی...</p>
          </div>
        )}

        <iframe
          src={googleEmbedUrl}
          title={`نقشه موقعیت مکانی ${siteNameFa}`}
          className="w-full h-full border-0"
          loading="lazy"
          onLoad={() => setIsLoading(false)}
        />

        {/* Centered Location Title Badge aligned with Map Pin */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none max-w-[calc(100%-1.5rem)]">
          <div className="px-3.5 py-1.5 bg-[#2B2017]/95 border border-[#D4AF37] text-[#FFFBEB] font-black text-[11px] sm:text-xs shadow-xl flex items-center gap-2 rounded-none">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse shrink-0" />
            <span className="truncate">{storeLabel}</span>
          </div>
        </div>
      </div>

      {/* Address Summary & Single Unified Navigation CTA */}
      <div className="p-4 sm:p-5 bg-[#FAF7F2] border border-[#DFD3C3] flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-none">
        <div className="space-y-1 text-right">
          <div className="text-xs sm:text-sm text-[#2B2017]">
            <span className="font-black">نشانی دقیق فروشگاه:</span>{' '}
            <span className="font-medium text-[#5C3A21]">{address}</span>
          </div>
          <div className="text-[11px] text-[#B45309] font-mono font-bold inline-block" dir="ltr">
            {safeLat.toFixed(4)}° N, {safeLng.toFixed(4)}° E
          </div>
        </div>

        <a
          href={googleDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleNavigateClick}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#2B2017] hover:bg-[#B45309] text-[#FFFBEB] font-black text-sm border border-[#D4AF37] shadow-md transition-colors rounded-none shrink-0"
        >
          <Navigation className="w-4 h-4 text-[#D4AF37]" />
          <span>مسیریابی تا فروشگاه</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-80" />
        </a>
      </div>
    </div>
  );
}

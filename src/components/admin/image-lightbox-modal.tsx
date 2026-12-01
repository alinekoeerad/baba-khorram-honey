'use client';

/**
 * ImageLightboxModal
 * Accessible, full-screen lightbox modal for viewing high-resolution image previews in the admin panel.
 * Features:
 * - 90-degree sharp corners (rounded-none)
 * - Click backdrop to close
 * - Escape key to close
 * - Open in new tab action
 * - Dimensions & path info
 */

import React, { useEffect, useState } from 'react';
import { X, ExternalLink, ZoomIn, ImageOff } from 'lucide-react';
import { toPersianDigits } from '@/lib/domain-utils';
import { normalizeStorageKeyUrl } from '@/lib/media-url';

export interface ImageLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  alt?: string | null;
  caption?: string | null;
  dimensions?: { width?: number | null; height?: number | null; bytes?: number | null };
}

export function ImageLightboxModal({
  isOpen,
  onClose,
  imageUrl,
  alt,
  caption,
  dimensions,
}: ImageLightboxModalProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedUrl = normalizeStorageKeyUrl(imageUrl) || imageUrl;

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !resolvedUrl) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="بزرگنمایی تصویر"
    >
      <div
        className="relative flex flex-col items-center max-w-[95vw] max-h-[92vh] w-full sm:w-auto min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Control Bar */}
        <div className="w-full flex flex-wrap items-center justify-between pb-2.5 text-white/90 gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
            <span className="bg-[#D97706] text-white px-2.5 py-1 font-bold rounded-none flex items-center gap-1 shrink-0">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>پیش‌نمایش تصویر</span>
            </span>

            {dimensions?.width && dimensions?.height && (
              <span className="bg-stone-900/90 text-stone-300 border border-stone-700 px-2 py-0.5 rounded-none font-mono text-[11px]" dir="ltr">
                {dimensions.width} × {dimensions.height} px
              </span>
            )}

            {dimensions?.bytes && (
              <span className="bg-stone-900/90 text-stone-300 border border-stone-700 px-2 py-0.5 rounded-none font-mono text-[11px]" dir="ltr">
                {Math.round(dimensions.bytes / 1024)} KB
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-2.5 bg-stone-900/90 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-700 rounded-none text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="باز کردن در برگه جدید مرورگر"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">مشاهده فایل اصلی</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 bg-[#D97706] hover:bg-red-700 text-white border border-[#D97706] rounded-none text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="بستن (Esc)"
              aria-label="بستن پنجره بزرگنمایی"
            >
              <X className="w-4 h-4" />
              <span>بستن (Esc)</span>
            </button>
          </div>
        </div>

        {/* High-Resolution Centered Image Frame */}
        <div className="relative w-full border-2 border-[#D97706] bg-[#1A130E] flex items-center justify-center overflow-hidden rounded-none shadow-2xl min-h-[200px]">
          {imgFailed ? (
            <div className="flex flex-col items-center justify-center p-10 text-stone-300 gap-2 text-center">
              <ImageOff className="w-10 h-10 text-[#D97706]/70" />
              <p className="text-xs sm:text-sm font-bold">امکان بارگذاری تصویر وجود ندارد</p>
              <p className="text-[11px] text-stone-400 font-mono break-all max-w-md" dir="ltr">
                {resolvedUrl}
              </p>
            </div>
          ) : (
            <img
              src={resolvedUrl}
              alt={alt || caption || 'بزرگنمایی تصویر'}
              onError={() => setImgFailed(true)}
              className="max-w-[90vw] max-h-[75vh] object-contain rounded-none select-none block"
            />
          )}
        </div>

        {/* Caption & Path Details */}
        <div className="w-full bg-[#1A130E] border-2 border-t-0 border-[#D97706] text-amber-100 px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-none min-w-0 max-w-full">
          <span className="font-bold text-stone-200 line-clamp-2 break-words [overflow-wrap:anywhere] min-w-0">
            {caption || alt || 'تصویر بدون توضیح'}
          </span>
          <span className="font-mono text-[11px] text-stone-400 truncate max-w-full sm:max-w-xs select-all shrink-0" dir="ltr">
            {resolvedUrl}
          </span>
        </div>
      </div>
    </div>
  );
}

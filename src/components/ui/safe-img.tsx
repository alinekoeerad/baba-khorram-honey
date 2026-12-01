'use client';

import React, { useState, useEffect } from 'react';
import { DEFAULT_PRODUCT_IMAGE } from '@/lib/media-url';

export interface SafeImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

/**
 * Client-side <img> wrapper with loop-safe onError fallback
 * so missing or broken files never display a browser broken-image icon.
 */
export function SafeImg({
  src,
  fallbackSrc = DEFAULT_PRODUCT_IMAGE,
  onError,
  alt = '',
  ...rest
}: SafeImgProps) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [didFallback, setDidFallback] = useState(false);

  useEffect(() => {
    setCurrentSrc(src);
    setDidFallback(false);
  }, [src]);

  return (
    <img
      {...rest}
      src={currentSrc || fallbackSrc}
      alt={alt}
      onError={(e) => {
        if (!didFallback && fallbackSrc && currentSrc !== fallbackSrc) {
          setDidFallback(true);
          setCurrentSrc(fallbackSrc);
        }
        onError?.(e);
      }}
    />
  );
}

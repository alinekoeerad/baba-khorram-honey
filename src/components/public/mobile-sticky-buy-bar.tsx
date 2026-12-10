'use client';

import React, { useState, useEffect } from 'react';
import { PillButton } from '@/components/ui/pill-button';
import { useCartStore } from '@/lib/cart-store';
import { ShoppingCart, Check } from 'lucide-react';

interface MobileStickyBuyBarProps {
  productId: string;
  productName: string;
  isAvailable: boolean;
  cartEnabled: boolean;
  defaultOptionId?: string;
  defaultOptionLabel?: string;
}

export function MobileStickyBuyBar({
  productId,
  productName,
  isAvailable,
  cartEnabled,
  defaultOptionId,
  defaultOptionLabel,
}: MobileStickyBuyBarProps) {
  const { actions } = useCartStore();
  const [isVisible, setIsVisible] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      // Reveal sticky bar after user scrolls down 350px
      if (window.scrollY > 350) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!isAvailable || !cartEnabled || !isVisible || !defaultOptionId) {
    return null;
  }

  const handleBuy = () => {
    const res = actions.addItem({
      productId,
      optionId: defaultOptionId,
      qty: 1,
    });

    if (res.success) {
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
    }
  };

  return (
    <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#23150B]/95 border-t-2 border-[#F59E0B] px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-10px_25px_rgba(0,0,0,0.5)] backdrop-blur-md flex items-center justify-between gap-3 animate-in slide-in-from-bottom duration-300">
      <div className="text-right truncate flex-1 min-w-0 pr-1">
        <div className="text-xs sm:text-sm font-black text-white truncate leading-normal">
          {productName}
        </div>
        <div className="text-[11px] text-[#FBBF24] font-bold truncate">
          {added ? '✓ به سبد اضافه شد' : (defaultOptionLabel || '۱۰۰٪ طبیعی، خام و بدون واسطه')}
        </div>
      </div>

      <div className="shrink-0">
        <PillButton
          variant="gold"
          size="sm"
          onClick={handleBuy}
          className="font-black text-xs px-4 py-2.5 shadow-lg flex items-center gap-1.5"
        >
          {added ? (
            <>
              <Check className="w-4 h-4 text-emerald-950" />
              <span>ثبت شد</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-4 h-4" />
              <span>افزودن به سبد</span>
            </>
          )}
        </PillButton>
      </div>
    </div>
  );
}

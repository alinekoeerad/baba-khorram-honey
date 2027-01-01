'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Container } from '@/components/ui/container';
import { WoodBackground } from '@/components/ui/wood-background';
import { buildChannelOrderUrl } from '@/lib/contact-channels';
import { copyTextToClipboard } from '@/lib/clipboard';
import { ArrowRight, Check, Copy, MessageCircle, Sparkles } from 'lucide-react';

export interface PriceInquiryClientProps {
  productName: string;
  productSlug?: string;
  baleUsername: string;
}

export function PriceInquiryClient({
  productName,
  productSlug,
  baleUsername,
}: PriceInquiryClientProps) {
  const [fullName, setFullName] = useState('');
  const [copied, setCopied] = useState(false);

  const trimmedName = fullName.trim();
  const messageText = trimmedName
    ? `سلام، وقت بخیر.\nنام و نام خانوادگی: ${trimmedName}\nلطفاً لیست قیمت و شرایط سفارش «${productName}» را ارسال فرمایید.`
    : `سلام، وقت بخیر.\nلطفاً لیست قیمت و شرایط سفارش «${productName}» را ارسال فرمایید.`;

  const baleUrl = buildChannelOrderUrl('BALE', baleUsername, messageText);

  const handleCopy = async () => {
    await copyTextToClipboard(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <WoodBackground className="py-12 sm:py-20 min-h-screen text-[#3F2A1D]">
      <Container size="narrow">
        <div className="max-w-xl mx-auto bg-[#FAF6EE] border border-[#DFD3C3] p-6 sm:p-10 shadow-xl rounded-none space-y-6 text-right">
          {/* Header */}
          <div className="space-y-2 border-b border-[#DFD3C3] pb-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>استعلام قیمت مستقیم در پیام‌رسان بله</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#2B2017] leading-snug">
              استعلام قیمت {productName}
            </h1>
            <p className="text-xs sm:text-sm text-[#5C5248] font-medium leading-relaxed">
              در صورت تمایل می‌توانید نام و نام خانوادگی خود را وارد کنید تا هنگام ورود به پیام‌رسان بله، به همراه نام محصول برای ما ارسال شود و لیست قیمت برای شما فرستاده شود.
            </p>
          </div>

          {/* Optional Name Field */}
          <div className="space-y-2">
            <label htmlFor="inquiry_full_name" className="block text-sm font-black text-[#3F2A1D]">
              نام و نام خانوادگی <span className="text-xs font-bold text-[#7A6553]">(اختیاری)</span>
            </label>
            <input
              id="inquiry_full_name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="مثال: علی احمدی"
              className="w-full px-4 py-3 bg-white border border-[#DFD3C3] text-[#3F2A1D] placeholder-[#7A6553] text-sm focus:outline-none focus:border-[#C58A2A] focus:ring-2 focus:ring-[#D9A441]/30 transition-colors rounded-none"
            />
          </div>

          {/* Message Preview */}
          <div className="space-y-2">
            <div className="text-xs font-black text-[#5C3A21]">پیش‌نمایش پیام ارسالی در بله:</div>
            <div className="p-4 bg-white border border-[#EFE9E0] text-xs sm:text-sm text-[#332115] whitespace-pre-line leading-relaxed font-medium">
              {messageText}
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-3 pt-2">
            <a
              href={baleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 bg-[#F59E0B] hover:bg-[#D97706] text-[#2B2017] hover:text-white font-black text-sm sm:text-base transition-colors shadow-md rounded-none"
            >
              <MessageCircle className="w-5 h-5" />
              <span>ورود به پیام‌رسان بله و استعلام قیمت</span>
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-white hover:bg-stone-100 border border-[#DFD3C3] text-[#5C3A21] text-xs font-bold transition-colors cursor-pointer rounded-none"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'متن پیام کپی شد' : 'کپی متن پیام (در صورت نیاز)'}</span>
            </button>
          </div>

          {/* Back link */}
          <div className="pt-2 border-t border-[#DFD3C3] text-center">
            <Link
              href={productSlug ? `/products/${productSlug}` : '/products'}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#78350F] hover:text-[#5C3A21] hover:underline"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت به صفحه {productSlug ? 'محصول' : 'محصولات'}</span>
            </Link>
          </div>
        </div>
      </Container>
    </WoodBackground>
  );
}

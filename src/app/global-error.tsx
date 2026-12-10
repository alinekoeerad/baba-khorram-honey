'use client';

import './globals.css';
import React, { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled root layout error:', error);
  }, [error]);

  return (
    <html lang="fa" dir="rtl">
      <body className="min-h-screen bg-[#FAF6EE] text-[#2B2017] font-sans antialiased flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#DFD3C3] p-8 shadow-lg text-center space-y-6 rounded-none">
          <div className="inline-block px-3 py-1 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
            خطای سیستمی
          </div>
          <h1 className="text-2xl font-black text-[#2B2017]">
            متأسفانه خطای غیرمنتظره‌ای رخ داد
          </h1>
          <p className="text-sm text-[#5C5248] leading-relaxed">
            در بارگذاری صفحه مشکلی پیش آمد. می‌توانید صفحه را مجدداً بارگذاری کنید یا به صفحه اصلی بازگردید.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => reset()}
              className="px-5 py-2.5 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-bold transition-colors cursor-pointer rounded-none"
            >
              تلاش مجدد
            </button>
            <a
              href="/"
              className="px-5 py-2.5 bg-[#FAF6EE] hover:bg-[#EFE9E0] border border-[#D5C7B8] text-[#2B2017] text-sm font-bold transition-colors rounded-none"
            >
              بازگشت به صفحه اصلی
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}

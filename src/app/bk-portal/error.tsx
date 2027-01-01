'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, LayoutDashboard } from 'lucide-react';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled admin error:', error);
  }, [error]);

  return (
    <div className="min-h-[60vh] bg-[#FDFBF8] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-[#D5C7B8] p-8 shadow-sm rounded-none text-center space-y-6">
        <div className="w-14 h-14 mx-auto bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700 rounded-none">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold text-rose-700">خطا در پنل مدیریت</span>
          <h1 className="text-xl sm:text-2xl font-black text-[#2B2017]">
            مشکلی در پردازش این بخش رخ داد
          </h1>
          <p className="text-sm text-[#5C5248] leading-relaxed">
            ممکن است ارتباط با پایگاه داده موقتاً قطع شده باشد یا داده‌ای در دسترس نباشد. لطفاً دوباره تلاش کنید.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-bold transition-colors cursor-pointer rounded-none"
          >
            <RefreshCw className="w-4 h-4" />
            <span>تلاش مجدد</span>
          </button>
          <Link
            href="/bk-portal"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FDFBF8] hover:bg-[#EFE9E0] border border-[#D5C7B8] text-[#2B2017] text-sm font-bold transition-colors rounded-none"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>بازگشت به داشبورد مدیریت</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

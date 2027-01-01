import React from 'react';
import Link from 'next/link';
import { Compass, LayoutDashboard, ShoppingBag } from 'lucide-react';

export default function AdminNotFound() {
  return (
    <div className="min-h-[60vh] bg-[#FDFBF8] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-[#D5C7B8] p-8 shadow-sm rounded-none text-center space-y-6">
        <div className="w-14 h-14 mx-auto bg-amber-50 border border-amber-200 flex items-center justify-center text-[#D97706] rounded-none">
          <Compass className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-2.5 py-0.5 bg-amber-50 border border-amber-200 text-[#B45309] text-xs font-bold rounded-none">
            خطای ۴۰۴
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-[#2B2017]">
            صفحه یا مورد درخواستی یافت نشد
          </h1>
          <p className="text-sm text-[#5C5248] leading-relaxed">
            آیتم مورد نظر ممکن است حذف شده باشد یا نشانی واردشده در پنل مدیریت معتبر نباشد.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/bk-portal"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-bold transition-colors rounded-none"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>بازگشت به داشبورد مدیریت</span>
          </Link>
          <Link
            href="/bk-portal/orders"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FDFBF8] hover:bg-[#EFE9E0] border border-[#D5C7B8] text-[#2B2017] text-sm font-bold transition-colors rounded-none"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>مدیریت سفارشات</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

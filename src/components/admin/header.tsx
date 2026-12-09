'use client';

/**
 * Admin Header Component (Phase 2, Task 7 & Phase 5)
 * RTL top bar showing active administrator credentials, public site link, and mobile drawer toggle.
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Menu, X, Plus, ChevronDown, User as UserIcon, Search, ChevronLeft, Package, BookOpen, Newspaper } from 'lucide-react';
import { AdminSidebar } from './sidebar';
import { useAdminBadges } from '@/components/admin/admin-badge-context';
import { toPersianDigits } from '@/lib/domain-utils';

interface AdminHeaderProps {
  user: {
    name: string | null;
    email: string;
    role: string;
  };
}

const BREADCRUMB_MAP: Record<string, string> = {
  admin: 'داشبورد',
  orders: 'سفارش‌ها',
  products: 'محصولات عسل',
  recipes: 'رسپی با عسل',
  categories: 'دسته‌بندی‌ها',
  homepage: 'چیدمان صفحه اصلی',
  about: 'صفحه درباره ما',
  magazine: 'مجله علمی',
  faq: 'سوالات متداول',
  feedbacks: 'پیام‌ها و نظرات',
  settings: 'تنظیمات و ارتباطات',
  users: 'مدیران سامانه',
  'audit-log': 'گزارش سیستم',
  new: 'افزودن جدید',
  edit: 'ویرایش',
};

export function AdminHeader({ user }: AdminHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const { newOrdersCount } = useAdminBadges();

  // Generate dynamic breadcrumbs (mask raw DB IDs as "ویرایش جزئیات")
  const pathSegments = pathname.split('/').filter(Boolean);
  const breadcrumbs = pathSegments.map((segment, index) => {
    const href = '/' + pathSegments.slice(0, index + 1).join('/');
    const title = BREADCRUMB_MAP[segment] || 'ویرایش جزئیات';
    return { href, title };
  });

  useEffect(() => {
    setQuickAddOpen(false);
  }, [pathname]);

  const handleOpenSearch = () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 sm:h-20 min-h-[4rem] sm:min-h-[5rem] w-full shrink-0 items-center justify-between border-b border-[#E5D5C5] bg-white px-3 sm:px-6">
        {/* Right Section in RTL: Mobile Menu Toggle & Dynamic Breadcrumbs (ADM-UI-03) */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            aria-label="باز کردن منوی موبایل"
            className="md:hidden p-2 text-[#2B2017] hover:bg-stone-100 rounded-none cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link href="/admin" className="md:hidden flex items-center gap-1.5 shrink-0">
            <img
              src="/images/header-logo.webp"
              alt="عسل باباخُرم"
              width={160}
              height={160}
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
          </Link>

          {/* Dynamic Breadcrumbs */}
          <nav aria-label="مسیر صفحه" className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-stone-500 overflow-hidden">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.href}>
                  {idx > 0 && <ChevronLeft className="w-3.5 h-3.5 text-stone-300 shrink-0" />}
                  {isLast ? (
                    <span className="text-[#C86A00] font-black truncate">{crumb.title}</span>
                  ) : (
                    <Link href={crumb.href} className="hover:text-stone-800 transition-colors truncate">
                      {crumb.title}
                    </Link>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        {/* Left Section in RTL: Search Command Button + User Badge & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-3">
          {/* Silent Live Order Notification Badge (ADM-ORD-NOTIF) */}
          {newOrdersCount > 0 && (
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-10 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 rounded-none text-xs font-black transition-all cursor-pointer shadow-xs animate-pulse shrink-0"
              title={`${toPersianDigits(newOrdersCount)} سفارش جدید در انتظار هماهنگی`}
            >
              <span className="flex h-2 w-2 relative shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-none bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-none h-2 w-2 bg-rose-600"></span>
              </span>
              <span className="hidden xl:inline">{toPersianDigits(newOrdersCount)} سفارش جدید</span>
              <span className="inline xl:hidden font-mono font-bold">{toPersianDigits(newOrdersCount)}</span>
            </Link>
          )}

          {/* Quick Add Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setQuickAddOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 h-10 bg-[#332115] hover:bg-[#4A3120] text-[#FBBF24] rounded-none text-xs font-black transition-colors cursor-pointer shrink-0 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">افزودن سریع</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${quickAddOpen ? 'rotate-180' : ''}`} />
            </button>

            {quickAddOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setQuickAddOpen(false)} />
                <div className="absolute left-0 mt-2 w-48 bg-white border border-[#E5D5C5] rounded-none shadow-xl z-50 py-1.5 text-right">
                  <Link
                    href="/admin/products/new"
                    onClick={() => setQuickAddOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold text-[#332115] hover:bg-[#FFFBEB] hover:text-[#B45309]"
                  >
                    <Package className="w-4 h-4 text-[#D97706]" />
                    <span>محصول جدید</span>
                  </Link>
                  <Link
                    href="/admin/recipes/new"
                    onClick={() => setQuickAddOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold text-[#332115] hover:bg-[#FFFBEB] hover:text-[#B45309]"
                  >
                    <BookOpen className="w-4 h-4 text-[#3F8F3B]" />
                    <span>رسپی جدید</span>
                  </Link>
                  <Link
                    href="/admin/magazine/new"
                    onClick={() => setQuickAddOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold text-[#332115] hover:bg-[#FFFBEB] hover:text-[#B45309]"
                  >
                    <Newspaper className="w-4 h-4 text-[#9E3556]" />
                    <span>مقاله مجله</span>
                  </Link>
                </div>
              </>
            )}
          </div>

          {/* Quick Spotlight Search Button (Ctrl+K) */}
          <button
            type="button"
            onClick={handleOpenSearch}
            className="hidden sm:inline-flex items-center gap-2 px-3.5 h-10 bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-600 rounded-none text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span>جستجو...</span>
            <kbd className="px-1.5 py-0.5 bg-white border border-stone-300 text-[10px] font-mono rounded-none text-stone-500">
              Ctrl K
            </kbd>
          </button>

          <div className="py-1 px-2.5 sm:py-1.5 sm:px-3.5 h-10 flex items-center gap-2 border border-[#D5C7B8] bg-[#FAF8F5] rounded-none text-xs shrink-0 max-w-[130px] sm:max-w-none">
            <UserIcon className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <div className="flex flex-col text-right leading-tight min-w-0">
              <span className="font-bold text-[#2B2017] truncate">{user.name || (user.email === 'admin@honey.ir' ? 'مدیر کل' : user.email)}</span>
              <span className="hidden sm:inline text-[10px] text-stone-500 font-mono truncate" dir="ltr">
                {user.email}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer (< 768px) aligned with visual right in RTL */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex justify-start" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full bg-[#332115] shadow-2xl z-10 flex flex-col border-s border-white/10">
            <div className="p-3.5 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2">
                <img
                  src="/images/header-logo.webp"
                  alt="عسل باباخُرم"
                  width={32}
                  height={32}
                  className="w-7 h-7 object-contain"
                />
                <span className="text-white text-xs font-bold">پنل مدیریت باباخُرم</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                className="p-1.5 text-white/70 hover:text-white rounded-none cursor-pointer"
                aria-label="بستن منو"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <AdminSidebar onClose={() => setIsMobileOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

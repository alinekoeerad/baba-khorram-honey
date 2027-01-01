'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  HelpCircle,
  ExternalLink,
  Search,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { useToast } from '@/components/admin/toast-provider';
import { AdminBadge } from '@/components/admin/admin-badge';
import {
  deleteFaqAction,
  reorderFaqsAction,
  toggleFaqPublishAction,
} from '@/server/actions/faq-actions';
import { toPersianDigits, normalizeSearchText } from '@/lib/domain-utils';
import { FAQ_CATEGORIES } from '@/content/faq-data';
import {
  AdminPageHeader,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_TAB_CONTAINER,
  ADMIN_TAB_ACTIVE,
  ADMIN_TAB_INACTIVE,
  ADMIN_ROW_BTN_EDIT,
  ADMIN_ROW_BTN_DANGER,
  ADMIN_TABLE_HEAD_ROW,
  ADMIN_TABLE_BODY,
  ADMIN_TABLE_ROW,
} from '@/components/admin/admin-page-header';

interface FaqItemData {
  id: string;
  anchorId: string;
  question: string;
  answer: string;
  category: string;
  categoryLabel?: string | null;
  sortOrder: number;
  isPublished: boolean;
  featuredInNav: boolean;
  featuredOnHome: boolean;
  relatedArticleSlug?: string | null;
  relatedArticleLabel?: string | null;
  extraData?: any;
}

interface FaqManagerClientProps {
  initialFaqs: FaqItemData[];
}

export function FaqManagerClient({ initialFaqs }: FaqManagerClientProps) {
  const router = useRouter();
  const { success, error, info } = useToast();
  const [faqs, setFaqs] = useState<FaqItemData[]>(initialFaqs);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  // Delete State
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleTogglePublish = async (item: FaqItemData) => {
    const nextVal = !item.isPublished;
    const res = await toggleFaqPublishAction(item.id, nextVal);
    if (res.success) {
      setFaqs((prev) => prev.map((f) => (f.id === item.id ? { ...f, isPublished: nextVal } : f)));
      info(`وضعیت به ${nextVal ? 'فعال' : 'غیرفعال'} تغییر یافت.`);
    } else {
      error(res.error || 'خطا در تغییر وضعیت.');
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    setIsDeleting(true);
    const res = await deleteFaqAction(deletingId);
    setIsDeleting(false);
    if (res.success) {
      setFaqs((prev) => prev.filter((f) => f.id !== deletingId));
      success('پرسش متداول با موفقیت حذف شد.');
      setDeletingId(null);
    } else {
      error(res.error || 'خطا در حذف پرسش.');
    }
  };

  const handleMoveOrder = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= faqs.length) return;

    const newFaqs = [...faqs];
    const temp = newFaqs[index];
    newFaqs[index] = newFaqs[targetIndex];
    newFaqs[targetIndex] = temp;

    // re-assign sortOrder
    const payload = newFaqs.map((item, idx) => ({
      id: item.id,
      sortOrder: idx,
    }));

    setFaqs(newFaqs.map((item, idx) => ({ ...item, sortOrder: idx })));
    const res = await reorderFaqsAction({ items: payload });
    if (!res.success) {
      error('خطا در ذخیره ترتیب جدید.');
    }
  };

  // Filtered List
  const filteredFaqs = useMemo(() => {
    return faqs.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (statusFilter === 'published' && !item.isPublished) return false;
      if (statusFilter === 'draft' && item.isPublished) return false;
      if (searchQuery.trim()) {
        const q = normalizeSearchText(searchQuery);
        const inQ = normalizeSearchText(item.question);
        const inA = normalizeSearchText(item.answer);
        const inSlug = normalizeSearchText(item.anchorId);
        if (!inQ.includes(q) && !inA.includes(q) && !inSlug.includes(q)) return false;
      }
      return true;
    });
  }, [faqs, selectedCategory, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="مدیریت سوالات متداول (FAQ)"
        description="مدیریت کامل پرسش‌ها و پاسخ‌های علمی دانشنامه عسل و بخش‌های منتخب صفحه اصلی"
        icon={<HelpCircle className="w-4 h-4" />}
        actions={
          <>
            <Link href="/faq" target="_blank" className={ADMIN_BTN_SECONDARY}>
              <ExternalLink className="w-4 h-4 text-stone-500" />
              <span>مشاهده صفحه عمومی FAQ</span>
            </Link>

            <Link href="/bk-portal/faq/new" className={ADMIN_BTN_PRIMARY}>
              <Plus className="w-4 h-4" />
              <span>افزودن پرسش جدید</span>
            </Link>
          </>
        }
      />

      {/* Category Tabs */}
      <div className={`${ADMIN_TAB_CONTAINER} flex-wrap`}>
        {FAQ_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-3.5 py-2 text-xs rounded-none transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedCategory === cat.id ? ADMIN_TAB_ACTIVE : ADMIN_TAB_INACTIVE
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Filter Toolbar */}
      <div className={`${ADMIN_CARD} p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between`}>
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در پرسش‌ها یا پاسخ..."
            className={`${ADMIN_INPUT} w-full pr-9 pl-3 font-bold`}
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
            className={`${ADMIN_INPUT} font-bold`}
          >
            <option value="all">همه وضعیت‌ها ({toPersianDigits(faqs.length)})</option>
            <option value="published">
              فقط فعال ({toPersianDigits(faqs.filter((f) => f.isPublished).length)})
            </option>
            <option value="draft">
              غیرفعال ({toPersianDigits(faqs.filter((f) => !f.isPublished).length)})
            </option>
          </select>

          <span className="text-xs text-[#5C5248] font-mono">
            {toPersianDigits(filteredFaqs.length)} مورد
          </span>
        </div>
      </div>

      {/* FAQs List Table */}
      <div className={`${ADMIN_CARD} overflow-x-auto`}>
        {filteredFaqs.length === 0 ? (
          <div className="p-12 text-center text-stone-500 font-bold space-y-2">
            <HelpCircle className="w-8 h-8 text-stone-300 mx-auto" />
            <p>هیچ سوالی با فیلترهای انتخابی یافت نشد.</p>
          </div>
        ) : (
          <table className="w-full text-start text-xs border-collapse">
            <thead>
              <tr className={ADMIN_TABLE_HEAD_ROW}>
                <th className="py-3 px-3 w-16 text-center">ترتیب</th>
                <th className="py-3 px-4 text-start">پرسش و پاسخ کوتاه</th>
                <th className="py-3 px-4 w-36 text-start">دسته‌بندی</th>
                <th className="py-3 px-3 w-28 text-center">شناسه لنگر</th>
                <th className="py-3 px-3 w-24 text-center">صفحه اصلی</th>
                <th className="py-3 px-3 w-28 text-center">وضعیت</th>
                <th className="py-3 px-4 text-end">عملیات</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY}>
              {filteredFaqs.map((item, idx) => (
                <tr
                  key={item.id}
                  onClick={() => router.push(`/bk-portal/faq/${item.id}`)}
                  className={ADMIN_TABLE_ROW}
                >
                  {/* Order Controls */}
                  <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveOrder(idx, 'up')}
                        disabled={idx === 0}
                        title="انتقال به بالا"
                        className="p-1 text-stone-500 hover:text-[#2B2017] disabled:opacity-20 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono font-bold text-stone-700 text-[11px]">
                        {toPersianDigits(item.sortOrder ?? idx + 1)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleMoveOrder(idx, 'down')}
                        disabled={idx === filteredFaqs.length - 1}
                        title="انتقال به پایین"
                        className="p-1 text-stone-500 hover:text-[#2B2017] disabled:opacity-20 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>

                  {/* Question and Answer */}
                  <td className="py-3 px-4 space-y-1">
                    <div className="font-bold text-[#332115] text-xs sm:text-sm leading-snug">
                      {item.question}
                    </div>
                    <div className="text-[#5C5248] font-normal line-clamp-1 leading-relaxed">
                      {item.answer}
                    </div>
                  </td>

                  {/* Category */}
                  <td className="py-3 px-4">
                    <span className="inline-block px-2 py-0.5 text-[11px] font-bold bg-stone-100 text-stone-700 border border-stone-200 rounded-none">
                      {item.categoryLabel || item.category}
                    </span>
                  </td>

                  {/* Anchor Slug */}
                  <td className="py-3 px-3 text-center">
                    <span className="font-mono text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 border border-amber-200 rounded-none">
                      #{item.anchorId}
                    </span>
                  </td>

                  {/* Featured on Home */}
                  <td className="py-3 px-3 text-center">
                    {item.featuredOnHome ? (
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 rounded-none">
                        ویژه اصلی
                      </span>
                    ) : (
                      <span className="text-stone-400 text-[10px]">-</span>
                    )}
                  </td>

                  {/* Status Toggle */}
                  <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(item)}
                      className="cursor-pointer"
                      title="تغییر وضعیت انتشار"
                    >
                      <AdminBadge status={item.isPublished ? 'ACTIVE' : 'INACTIVE'} />
                    </button>
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-end whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1.5 flex-nowrap">
                      <Link
                        href={`/bk-portal/faq/${item.id}`}
                        className={ADMIN_ROW_BTN_EDIT}
                      >
                        ویرایش
                      </Link>

                      <button
                        type="button"
                        onClick={() => setDeletingId(item.id)}
                        className={ADMIN_ROW_BTN_DANGER}
                      >
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Confirmation Modal: Delete */}
      {deletingId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white border-2 border-red-500 rounded-none p-6 max-w-md w-full space-y-4 text-right shadow-2xl">
            <div className="flex items-center gap-2 text-red-600 font-black text-base">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>تأیید حذف پرسش متداول</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 font-bold leading-relaxed">
              آیا از حذف این پرسش متداول اطمینان دارید؟ این عملیات غیرقابل بازگشت است و پرسش از صفحه عمومی FAQ و دانشنامه حذف خواهد شد.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className={ADMIN_BTN_SECONDARY}
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex items-center gap-1 px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-black rounded-none shadow-md cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>تأیید و حذف</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

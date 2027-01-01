'use client';

/**
 * HomepageSectionsClient Component (Brief Section 7)
 * Admin table & management controls for ordering, editing, previewing, and deleting sections.
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { HomepageSectionViewModel } from '@/server/queries/homepage-sections';
import {
  deleteHomepageSectionAction,
  toggleHomepageSectionStatusAction,
  reorderHomepageSectionAction,
  seedDefaultHomepageSectionsAction,
} from '@/server/actions/homepage-actions';
import { TemplateSwitchModal } from '@/components/admin/homepage/template-switch-modal';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Eye,
  AlertTriangle,
  Loader2,
  Sparkles,
  LayoutTemplate,
  Trash2,
} from 'lucide-react';
import { SectionStatus } from '@prisma/client';
import { useToast } from '@/components/admin/toast-provider';
import { AdminBadge } from '@/components/admin/admin-badge';
import { toPersianDigits } from '@/lib/domain-utils';
import {
  AdminPageHeader,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_ROW_BTN_NEUTRAL,
  ADMIN_ROW_BTN_EDIT,
  ADMIN_ROW_BTN_DANGER,
  ADMIN_TABLE_HEAD_ROW,
  ADMIN_TABLE_BODY,
  ADMIN_TABLE_ROW,
} from '@/components/admin/admin-page-header';

const SECTION_TYPE_FA: Record<string, { label: string; desc: string }> = {
  HERO: { label: 'بنر اسلایدر بالای صفحه', desc: 'تصاویر تمام‌عرض و عنوان اصلی صفحه اول' },
  IMAGE_TEXT: { label: 'بخش متن و تصویر', desc: 'معرفی برند یا مقاله با تصویر کنار متن' },
  CARD_CAROUSEL: { label: 'نمایش محصولات / رسپی‌ها', desc: 'گرید محصولات عسل یا کاروسل دسته‌بندی‌شده رسپی‌ها' },
  FULL_IMAGE_OVERLAY: { label: 'بنر تصویری تمام‌عرض', desc: 'تصویر بزرگ با متن روی تصویر' },
  TEXT_GALLERY: { label: 'متن و گالری تصاویر', desc: 'توضیحات همراه با چند تصویر' },
  CONTENT_GRID: { label: 'شبکه کارت‌های محتوا', desc: 'چیدمان چندستونه ویژگی‌ها و لینک‌ها' },
  FAQ_SECTION: { label: 'سوالات متداول', desc: 'پرسش و پاسخ‌های پرتکرار مشتریان' },
  HONEY_FINDER: { label: 'انتخاب‌گر هوشمند عسل', desc: 'راهنمای انتخاب عسل متناسب با نیاز مشتری' },
  TESTIMONIALS: { label: 'نظرات مشتریان', desc: 'بازخوردها و رضایت مشتریان' },
  VIDEO: { label: 'ویدیو', desc: 'بخش ویدیویی' },
};

export function HomepageSectionsClient({
  initialSections,
}: {
  initialSections: HomepageSectionViewModel[];
}) {
  const [sections, setSections] = useState<HomepageSectionViewModel[]>(initialSections);
  const [isSeeding, setIsSeeding] = useState(false);
  const [activeModalSection, setActiveModalSection] = useState<HomepageSectionViewModel | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoadingOrder, setIsLoadingOrder] = useState<string | null>(null);

  const handleToggleStatus = async (id: string, newStatus: SectionStatus) => {
    const res = await toggleHomepageSectionStatusAction(id, newStatus);
    if (res.success) {
      setSections((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: newStatus } : s))
      );
    }
  };

  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    setSections(initialSections);
  }, [initialSections]);

  const handleReorder = async (id: string, direction: 'UP' | 'DOWN') => {
    let originalSections: HomepageSectionViewModel[] = [];
    let updatedSections: HomepageSectionViewModel[] = [];

    // Functional state update: guaranteed latest state, immediate 0ms UI reorder
    setSections((prev) => {
      originalSections = prev;
      const idx = prev.findIndex((s) => s.id === id);
      const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
      if (idx === -1 || targetIdx < 0 || targetIdx >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = temp;
      updatedSections = next.map((item, i) => ({ ...item, sortOrder: i + 1 }));
      return updatedSections;
    });

    if (updatedSections.length === 0) return;

    setIsLoadingOrder(id);
    try {
      const res = await reorderHomepageSectionAction(id, direction);
      if (!res.success) {
        setSections(originalSections);
        toast.error(res.error || 'خطا در جابه‌جایی سکشن');
      } else {
        toast.success('ترتیب سکشن‌ها با موفقیت تغییر یافت.');
      }
    } catch {
      setSections(originalSections);
      toast.error('خطا در برقراری ارتباط با سرور');
    } finally {
      setIsLoadingOrder(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTargetId) return;
    setIsDeleting(true);
    const res = await deleteHomepageSectionAction(deleteTargetId);
    setIsDeleting(false);
    if (res.success) {
      setSections((prev) => prev.filter((s) => s.id !== deleteTargetId));
      setDeleteTargetId(null);
      toast.success('سکشن با موفقیت حذف گردید.');
    } else {
      toast.error(res.error || 'خطا در حذف سکشن');
    }
  };

  const handleSeedDefaults = async () => {
    setIsSeeding(true);
    const res = await seedDefaultHomepageSectionsAction();
    setIsSeeding(false);
    if (res.success) {
      toast.success('چیدمان پیش‌فرض صفحه اصلی با موفقیت بارگذاری شد.');
      router.refresh();
    } else {
      toast.error(res.error || 'خطا در بارگذاری سکشن‌های پیش‌فرض');
    }
  };

  return (
    <div className="space-y-6 text-right">
      <AdminPageHeader
        title="مدیریت چیدمان صفحه اصلی"
        description="چیدمان سکشن‌ها، تغییر ترتیب نمایش، تنظیم پس‌زمینه چوبی و انتخاب قالب‌های بصری"
        icon={<LayoutTemplate className="w-4 h-4" />}
        actions={
          <>
            <Link
              href="/bk-portal/preview/homepage"
              target="_blank"
              className={ADMIN_BTN_SECONDARY}
            >
              <Eye className="w-4 h-4 text-stone-500" />
              <span>پیش‌نمایش زنده صفحه اصلی</span>
              <ExternalLink className="w-3.5 h-3.5 text-stone-400" />
            </Link>

            <Link
              href="/bk-portal/homepage/new"
              className={ADMIN_BTN_PRIMARY}
            >
              <Plus className="w-4 h-4" />
              <span>افزودن بخش جدید</span>
            </Link>
          </>
        }
      />

      {/* Sections List */}
      {sections.length === 0 ? (
        <div className={`${ADMIN_CARD} p-12 text-center space-y-4 shadow-sm`}>
          <div className="w-12 h-12 rounded-none bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="font-black text-lg text-stone-800">هنوز هیچ سکشنی در دیتابیس ثبت نشده است</h3>
          <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto leading-relaxed font-bold">
            در حال حاضر صفحه اصلی عمومی از چیدمان پیش‌فرض سیستم استفاده می‌کند. با کلیک بر روی دکمه «بارگذاری چیدمان پیش‌فرض صفحه اصلی» می‌توانید سکشن‌های استاندارد را به دیتابیس منتقل و ویرایش کنید.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isSeeding}
              onClick={handleSeedDefaults}
              className={ADMIN_BTN_SECONDARY}
            >
              {isSeeding ? <Loader2 className="w-4 h-4 animate-spin text-[#D97706]" /> : <Sparkles className="w-4 h-4 text-[#D97706]" />}
              <span>{isSeeding ? 'در حال بارگذاری...' : 'بارگذاری چیدمان پیش‌فرض صفحه اصلی'}</span>
            </button>
            <Link
              href="/bk-portal/homepage/new"
              className={ADMIN_BTN_PRIMARY}
            >
              <Plus className="w-4 h-4" />
              <span>ایجاد اولین سکشن</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className={`${ADMIN_CARD} overflow-x-auto`}>
          <table className="w-full text-start text-xs border-collapse">
            <thead>
              <tr className={ADMIN_TABLE_HEAD_ROW}>
                <th className="py-3 px-3 w-16 text-center">ترتیب</th>
                <th className="py-3 px-4 text-start">نام و نوع بخش</th>
                <th className="py-3 px-4 text-center">پس‌زمینه</th>
                <th className="py-3 px-4 text-center">وضعیت</th>
                <th className="py-3 px-4 text-end">عملیات</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY}>
              {sections.map((section, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === sections.length - 1;
                const isWood = section.background === 'WOOD';
                const typeInfo = SECTION_TYPE_FA[section.type] || {
                  label: section.type,
                  desc: 'بخش سفارشی صفحه اصلی',
                };

                return (
                  <tr
                    key={section.id}
                    id={`admin-section-${section.id}`}
                    onClick={() => router.push(`/bk-portal/homepage/${section.id}/edit`)}
                    className={ADMIN_TABLE_ROW}
                  >
                    {/* Sort Controls */}
                    <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-col items-center gap-0.5">
                        <button
                          type="button"
                          disabled={isFirst || isLoadingOrder === section.id}
                          onClick={() => handleReorder(section.id, 'UP')}
                          className="p-1 text-stone-500 hover:text-[#2B2017] disabled:opacity-20 cursor-pointer"
                          title="انتقال به بالا"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono font-bold text-stone-700 text-[11px]">
                          {toPersianDigits(idx + 1)}
                        </span>
                        <button
                          type="button"
                          disabled={isLast || isLoadingOrder === section.id}
                          onClick={() => handleReorder(section.id, 'DOWN')}
                          className="p-1 text-stone-500 hover:text-[#2B2017] disabled:opacity-20 cursor-pointer"
                          title="انتقال به پایین"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>

                    {/* Name & Type */}
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#332115] text-xs sm:text-sm">
                        {section.internalName}
                      </div>
                      <div className="text-[11px] text-[#5C5248] mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[#B45309] font-bold">{typeInfo.label}</span>
                        <span className="text-stone-300">•</span>
                        <span>{typeInfo.desc}</span>
                      </div>
                    </td>

                    {/* Background */}
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <span
                        className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-none ${
                          isWood
                            ? 'bg-amber-950 text-amber-200'
                            : 'bg-stone-100 text-stone-600 border border-stone-200'
                        }`}
                      >
                        {isWood ? 'پس‌زمینه چوب' : 'ساده'}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-2">
                        <AdminBadge status={section.status} />
                        <select
                          value={section.status}
                          onChange={(e) => handleToggleStatus(section.id, e.target.value as SectionStatus)}
                          className={`${ADMIN_INPUT} h-8 px-2 text-[11px] font-bold`}
                          aria-label={`تغییر وضعیت ${section.internalName}`}
                        >
                          <option value="ACTIVE">فعال</option>
                          <option value="DRAFT">پیش‌نویس</option>
                          <option value="DISABLED">غیرفعال</option>
                        </select>
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-end whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5 flex-nowrap">
                        <Link
                          href={`/bk-portal/preview/homepage#section-${section.id}`}
                          target="_blank"
                          className={ADMIN_ROW_BTN_NEUTRAL}
                        >
                          پیش‌نمایش
                        </Link>
                        <button
                          type="button"
                          onClick={() => setActiveModalSection(section)}
                          className={ADMIN_ROW_BTN_NEUTRAL}
                        >
                          تغییر قالب
                        </button>
                        <Link
                          href={`/bk-portal/homepage/${section.id}/edit`}
                          className={ADMIN_ROW_BTN_EDIT}
                        >
                          ویرایش
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(section.id)}
                          className={ADMIN_ROW_BTN_DANGER}
                        >
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Template Switch Modal */}
      {activeModalSection && (
        <TemplateSwitchModal
          isOpen={true}
          onClose={() => setActiveModalSection(null)}
          sectionId={activeModalSection.id}
          currentTemplateId={activeModalSection.template}
          currentContent={activeModalSection.content}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setDeleteTargetId(null)} />
          <div className="relative w-full max-w-md bg-white border-2 border-stone-300 rounded-none p-6 space-y-4 shadow-2xl z-10 text-right animate-in fade-in zoom-in-95 duration-150">
            <div className="w-10 h-10 rounded-none bg-red-50 text-red-700 border border-red-200 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-black text-stone-900">آیا از حذف این سکشن اطمینان دارید؟</h3>
            <p className="text-xs text-stone-600 leading-relaxed font-bold">
              این عملیات برگشت‌پذیر نیست و سکشن موردنظر به همراه تمام تنظیمات آن حذف خواهد شد.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
              <button
                type="button"
                onClick={() => setDeleteTargetId(null)}
                className="px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100 border border-stone-300 rounded-none transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-5 py-2 text-xs font-black text-white bg-red-600 hover:bg-red-700 rounded-none transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
              >
                {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>تأیید و حذف</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

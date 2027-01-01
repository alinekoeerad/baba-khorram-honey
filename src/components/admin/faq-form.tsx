'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  HelpCircle,
  Loader2,
  Save,
} from 'lucide-react';
import { useToast } from '@/components/admin/toast-provider';
import { createFaqAction, updateFaqAction } from '@/server/actions/faq-actions';
import { toPersianDigits } from '@/lib/domain-utils';
import { FAQ_CATEGORIES } from '@/content/faq-data';
import {
  AdminPageHeader,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_ROW_BTN_NEUTRAL,
  ADMIN_ROW_BTN_EDIT,
  ADMIN_ROW_BTN_DANGER,
} from '@/components/admin/admin-page-header';

export interface FaqFormItemData {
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

interface FaqFormProps {
  initialFaq?: FaqFormItemData | null;
  defaultSortOrder?: number;
  isEdit?: boolean;
}

export function FaqForm({ initialFaq, defaultSortOrder = 0, isEdit = false }: FaqFormProps) {
  const router = useRouter();
  const { success, error } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  const extra = initialFaq?.extraData as any;
  const initialBlocks = Array.isArray(extra?.blocks) ? extra.blocks : [];

  const [formData, setFormData] = useState({
    anchorId: initialFaq?.anchorId || '',
    question: initialFaq?.question || '',
    answer: initialFaq?.answer || '',
    category: initialFaq?.category || 'authenticity',
    categoryLabel: initialFaq?.categoryLabel || 'اصالت و تشخیص علمی',
    sortOrder: initialFaq?.sortOrder ?? defaultSortOrder,
    isPublished: initialFaq ? Boolean(initialFaq.isPublished) : true,
    featuredInNav: initialFaq ? Boolean(initialFaq.featuredInNav) : false,
    featuredOnHome: initialFaq ? Boolean(initialFaq.featuredOnHome) : false,
    relatedArticleSlug: initialFaq?.relatedArticleSlug || '',
    relatedArticleLabel: initialFaq?.relatedArticleLabel || '',
    blocks: initialBlocks as any[],
  });

  const handleAddBlock = (type: 'paragraph' | 'heading' | 'list' | 'callout') => {
    const newBlock =
      type === 'heading'
        ? { type: 'heading', text: '' }
        : type === 'paragraph'
          ? { type: 'paragraph', text: '' }
          : type === 'list'
            ? { type: 'list', items: [] }
            : { type: 'callout', title: '', variant: 'info', text: '' };
    setFormData((prev) => ({ ...prev, blocks: [...prev.blocks, newBlock] }));
  };

  const handleUpdateBlock = (index: number, patch: Record<string, any>) => {
    setFormData((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) => (i === index ? { ...b, ...patch } : b)),
    }));
  };

  const handleRemoveBlock = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      if (isEdit && initialFaq) {
        const res = await updateFaqAction(initialFaq.id, formData);
        if (res.success) {
          success('پرسش متداول با موفقیت بروزرسانی شد.');
          router.push('/bk-portal/faq');
          router.refresh();
        } else {
          error(res.error || 'خطا در ویرایش پرسش.');
        }
      } else {
        const res = await createFaqAction(formData);
        if (res.success) {
          success('پرسش متداول جدید با موفقیت ایجاد شد.');
          router.push('/bk-portal/faq');
          router.refresh();
        } else {
          error(res.error || 'خطا در ثبت پرسش.');
        }
      }
    } catch (err: any) {
      error(err?.message || 'خطای غیرمنتظره رخ داد.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-20 text-right">
      <AdminPageHeader
        title={isEdit ? 'ویرایش پرسش متداول' : 'افزودن پرسش متداول جدید'}
        description="تنظیم پرسش، پاسخ کوتاه، پیوند مقاله مرتبط و بلوک‌های تفصیلی دانشنامه"
        icon={<HelpCircle className="w-4 h-4" />}
        actions={
          <>
            <Link href="/bk-portal/faq" className={ADMIN_BTN_SECONDARY}>
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت به لیست</span>
            </Link>
            <button type="submit" disabled={isSaving} className={ADMIN_BTN_PRIMARY}>
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isSaving ? 'در حال ذخیره...' : isEdit ? 'ذخیره تغییرات' : 'ایجاد پرسش'}</span>
            </button>
          </>
        }
      />

      {/* Main Fields */}
      <div className={`${ADMIN_CARD} p-5 sm:p-6 space-y-5`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-bold text-[#2B2017]">عنوان پرسش *</label>
            <input
              type="text"
              required
              value={formData.question}
              onChange={(e) => setFormData({ ...formData, question: e.target.value })}
              placeholder="مثلاً: آیا شکرک زدن عسل نشانه تقلبی بودن است؟"
              className={`${ADMIN_INPUT} w-full h-11 font-bold`}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2B2017]">
              شناسه لنگر آدرس (Anchor ID / Slug) *
            </label>
            <input
              type="text"
              required
              value={formData.anchorId}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  anchorId: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                })
              }
              placeholder="crystallization"
              className={`${ADMIN_INPUT} w-full h-11 font-mono font-bold`}
              dir="ltr"
            />
            <span className="text-[11px] text-[#5C5248] font-mono block">
              لینک مستقیم: /faq#{formData.anchorId || 'slug'}
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2B2017]">دسته‌بندی پرسش *</label>
            <select
              value={formData.category}
              onChange={(e) => {
                const cat = e.target.value;
                const label = FAQ_CATEGORIES.find((c) => c.id === cat)?.label || '';
                setFormData({ ...formData, category: cat, categoryLabel: label });
              }}
              className={`${ADMIN_INPUT} w-full h-11 font-bold`}
            >
              <option value="authenticity">اصالت و تشخیص علمی (authenticity)</option>
              <option value="temperament">طبع، عطر و تفاوت‌های طبیعی (temperament)</option>
              <option value="quality">نگهداری و ویژگی‌های عسل (quality)</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#2B2017]">
            پاسخ کوتاه و صریح (خلاصه در کارت‌ها و پیش‌نمایش) *
          </label>
          <textarea
            rows={4}
            required
            value={formData.answer}
            onChange={(e) => setFormData({ ...formData, answer: e.target.value })}
            placeholder="پاسخ کوتاه علمی و مستند که در نگاه اول به کاربر نشان داده می‌شود..."
            className="w-full p-3 text-xs sm:text-sm font-bold bg-[#FAF8F5] border border-[#D5C7B8] rounded-none focus:outline-none focus:border-[#D97706] focus:bg-white transition-colors"
          />
        </div>

        <div className="p-4 bg-[#FAF8F5] border border-[#E6DCD0] rounded-none grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold text-[#2B2017]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.isPublished}
              onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
              className="rounded-none text-amber-600 focus:ring-[#F59E0B]"
            />
            <span>منتشر شده (فعال)</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.featuredOnHome}
              onChange={(e) => setFormData({ ...formData, featuredOnHome: e.target.checked })}
              className="rounded-none text-amber-600 focus:ring-[#F59E0B]"
            />
            <span>نمایش در صفحه اصلی</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.featuredInNav}
              onChange={(e) => setFormData({ ...formData, featuredInNav: e.target.checked })}
              className="rounded-none text-amber-600 focus:ring-[#F59E0B]"
            />
            <span>لینک در منوی هدر</span>
          </label>
        </div>
      </div>

      {/* Related Article */}
      <div className={`${ADMIN_CARD} p-5 sm:p-6 space-y-3`}>
        <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-[#2B2017]">
          <BookOpen className="w-4 h-4 text-[#D97706]" />
          <span>پیوند به مقاله مرتبط در مجله علمی (اختیاری)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            value={formData.relatedArticleSlug || ''}
            onChange={(e) => setFormData({ ...formData, relatedArticleSlug: e.target.value })}
            placeholder="اسلاگ مقاله، مثلاً royal-jelly"
            className={`${ADMIN_INPUT} w-full font-mono font-bold`}
            dir="ltr"
          />
          <input
            type="text"
            value={formData.relatedArticleLabel || ''}
            onChange={(e) => setFormData({ ...formData, relatedArticleLabel: e.target.value })}
            placeholder="عنوان نمایشی پیوند، مثلاً راهنمای جامع ژل رویال"
            className={`${ADMIN_INPUT} w-full font-bold`}
          />
        </div>
      </div>

      {/* Detailed Content Blocks */}
      <div className={`${ADMIN_CARD} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs sm:text-sm font-black text-[#2B2017]">
            بلوک‌های تفصیلی پاسخ ({toPersianDigits(formData.blocks.length)} بلوک)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddBlock('paragraph')}
              className={ADMIN_ROW_BTN_NEUTRAL}
            >
              + پاراگراف
            </button>
            <button
              type="button"
              onClick={() => handleAddBlock('heading')}
              className={ADMIN_ROW_BTN_NEUTRAL}
            >
              + تیتر فرعی
            </button>
            <button
              type="button"
              onClick={() => handleAddBlock('list')}
              className={ADMIN_ROW_BTN_NEUTRAL}
            >
              + لیست
            </button>
            <button
              type="button"
              onClick={() => handleAddBlock('callout')}
              className={ADMIN_ROW_BTN_EDIT}
            >
              + کادر نکته
            </button>
          </div>
        </div>

        {formData.blocks.length === 0 ? (
          <div className="p-4 bg-[#FAF8F5] border border-[#E6DCD0] text-xs text-[#5C5248] rounded-none font-bold">
            هیچ بلوک تفصیلی اضافه‌ای تعریف نشده است؛ تنها پاسخ کوتاه در صفحه نمایش داده می‌شود.
          </div>
        ) : (
          <div className="space-y-3">
            {formData.blocks.map((block, bIdx) => (
              <div key={bIdx} className="p-4 bg-[#FAF8F5] border border-[#D5C7B8] rounded-none space-y-3">
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="text-[#92400E]">
                    بلوک {toPersianDigits(bIdx + 1)}: {block.type}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveBlock(bIdx)}
                    className={ADMIN_ROW_BTN_DANGER}
                  >
                    حذف بلوک
                  </button>
                </div>

                {block.type === 'heading' && (
                  <input
                    type="text"
                    value={block.text || ''}
                    onChange={(e) => handleUpdateBlock(bIdx, { text: e.target.value })}
                    placeholder="متن تیتر فرعی..."
                    className="w-full h-10 px-3 text-xs font-bold bg-white border border-[#D5C7B8] rounded-none focus:outline-none focus:border-[#D97706]"
                  />
                )}

                {block.type === 'paragraph' && (
                  <textarea
                    rows={3}
                    value={block.text || ''}
                    onChange={(e) => handleUpdateBlock(bIdx, { text: e.target.value })}
                    placeholder="متن پاراگراف توضیحی..."
                    className="w-full p-2.5 text-xs font-bold bg-white border border-[#D5C7B8] rounded-none focus:outline-none focus:border-[#D97706]"
                  />
                )}

                {block.type === 'list' && (
                  <textarea
                    rows={3}
                    value={Array.isArray(block.items) ? block.items.join('\n') : ''}
                    onChange={(e) =>
                      handleUpdateBlock(bIdx, {
                        items: e.target.value.split('\n').filter((x: string) => x.trim()),
                      })
                    }
                    placeholder="هر مورد را در یک خط جداگانه بنویسید..."
                    className="w-full p-2.5 text-xs font-bold bg-white border border-[#D5C7B8] rounded-none focus:outline-none focus:border-[#D97706]"
                  />
                )}

                {block.type === 'callout' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={block.title || ''}
                        onChange={(e) => handleUpdateBlock(bIdx, { title: e.target.value })}
                        placeholder="عنوان کادر نکته..."
                        className="h-9 px-2.5 text-xs font-bold bg-white border border-[#D5C7B8] rounded-none focus:outline-none focus:border-[#D97706]"
                      />
                      <select
                        value={block.variant || 'info'}
                        onChange={(e) => handleUpdateBlock(bIdx, { variant: e.target.value })}
                        className="h-9 px-2.5 text-xs font-bold bg-white border border-[#D5C7B8] rounded-none focus:outline-none focus:border-[#D97706]"
                      >
                        <option value="info">راهنمایی (زرد - Info)</option>
                        <option value="warning">هشدار (قرمز - Warning)</option>
                        <option value="tip">پیشنهاد (سبز - Tip)</option>
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      value={block.text || ''}
                      onChange={(e) => handleUpdateBlock(bIdx, { text: e.target.value })}
                      placeholder="متن داخل کادر..."
                      className="w-full p-2.5 text-xs font-bold bg-white border border-[#D5C7B8] rounded-none focus:outline-none focus:border-[#D97706]"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Save Bar (Sticky) */}
      <div className="sticky bottom-0 bg-white/95 backdrop-blur-xs border-t border-[#E6DCD0] p-3 sm:p-4 shadow-lg flex items-center justify-end gap-3 z-20 rounded-none">
        <Link href="/bk-portal/faq" className={ADMIN_BTN_SECONDARY}>
          انصراف
        </Link>
        <button type="submit" disabled={isSaving} className={ADMIN_BTN_PRIMARY}>
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{isSaving ? 'در حال ذخیره...' : isEdit ? 'ذخیره تغییرات' : 'ایجاد پرسش'}</span>
        </button>
      </div>
    </form>
  );
}

'use client';

import React, { useState, useTransition } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  Compass,
  ExternalLink,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Info,
} from 'lucide-react';
import { ImageUploader } from './image-uploader';
import { useToast } from './toast-provider';
import {
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_STORE_IMAGE_URL,
  type AboutIconKey,
  type AboutPageContent,
  type AboutSectionItem,
} from '@/lib/about-content';
import {
  resetAboutPageAction,
  updateAboutPageAction,
} from '@/server/actions/about-actions';

const ICON_OPTIONS: Array<{ value: AboutIconKey; label: string }> = [
  { value: 'ShieldCheck', label: 'سپر کیفیت (ShieldCheck)' },
  { value: 'Sparkles', label: 'ستاره و تنوع (Sparkles)' },
  { value: 'BookOpen', label: 'کتاب و آگاهی (BookOpen)' },
  { value: 'Compass', label: 'قطب‌نما و آینده (Compass)' },
  { value: 'Award', label: 'نشان افتخار (Award)' },
  { value: 'Heart', label: 'قلب و اعتماد (Heart)' },
];

export function AboutManagerClient({
  initialContent,
}: {
  initialContent: AboutPageContent;
}) {
  const { showSuccess, showError } = useToast();
  const [content, setContent] = useState<AboutPageContent>(initialContent);
  const [activeTab, setActiveTab] = useState<'intro' | 'store' | 'sections' | 'footer'>('intro');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const introText = content.introParagraphs.join('\n\n');

  const handleIntroChange = (value: string) => {
    const paragraphs = value
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
    setContent((prev) => ({
      ...prev,
      introParagraphs: paragraphs.length > 0 ? paragraphs : [''],
    }));
  };

  const updateSection = (
    index: number,
    patch: Partial<AboutSectionItem>
  ) => {
    setContent((prev) => {
      const next = [...prev.sections];
      next[index] = { ...next[index], ...patch };
      return { ...prev, sections: next };
    });
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    setContent((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.sections.length) return prev;
      const next = [...prev.sections];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, sections: next };
    });
  };

  const removeSection = (index: number) => {
    if (content.sections.length <= 1) {
      showError('حداقل یک بخش محتوایی باید باقی بماند.');
      return;
    }
    setContent((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== index),
    }));
  };

  const addSection = () => {
    const newItem: AboutSectionItem = {
      id: `section-${Date.now()}`,
      title: 'بخش جدید',
      icon: 'Award',
      paragraphs: ['متن این بخش را اینجا بنویسید.'],
    };
    setContent((prev) => ({
      ...prev,
      sections: [...prev.sections, newItem],
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const sanitized: AboutPageContent = {
      ...content,
      introParagraphs: content.introParagraphs
        .map((p) => p.trim())
        .filter(Boolean),
      sections: content.sections.map((sec) => ({
        ...sec,
        title: sec.title.trim(),
        paragraphs: sec.paragraphs.map((p) => p.trim()).filter(Boolean),
      })),
    };

    startTransition(async () => {
      const res = await updateAboutPageAction(sanitized);
      if (res.success && res.data) {
        setContent(res.data);
        showSuccess('محتوای صفحه درباره ما با موفقیت ذخیره شد.');
      } else {
        setError(res.error || 'خطا در ذخیره محتوای صفحه درباره ما.');
      }
    });
  };

  const handleResetDefaults = () => {
    setError(null);
    startTransition(async () => {
      const res = await resetAboutPageAction();
      if (res.success && res.data) {
        setContent(res.data);
        showSuccess('محتوای صفحه درباره ما به حالت پیش‌فرض بازگردانده شد.');
      } else {
        setContent(DEFAULT_ABOUT_CONTENT);
        setError(res.error || 'خطا در بازگردانی مقادیر پیش‌فرض.');
      }
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-12">
      <header className="bg-white border border-[#E6DCD0] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 rounded-none">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 bg-[#FAF5EB] border border-[#E8DEC8] text-[#B45309] flex items-center justify-center shrink-0">
            <Info className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-black text-[#2B2017]">
              مدیریت صفحه درباره ما
            </h1>
            <p className="text-xs text-[#5C5248] font-medium">
              ویرایش کامل متن‌ها، تصویر فروشگاه، بخش‌های معرفی، دکمه‌ها و تنظیمات سئو صفحه /about
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/about"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border border-[#D5C7B8] bg-[#FAF5EB] text-[#3F2A1D] hover:bg-[#F3E9D8] transition-colors rounded-none"
          >
            <ExternalLink className="w-4 h-4" />
            <span>مشاهده صفحه درباره ما</span>
          </a>

          <button
            type="button"
            disabled={isPending}
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border border-[#D5C7B8] bg-[#FAF5EB] text-[#3F2A1D] hover:bg-[#F3E9D8] transition-colors rounded-none cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            <span>بازگردانی به پیش‌فرض</span>
          </button>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black bg-[#332115] text-[#FBBF24] hover:bg-[#462F1F] transition-colors rounded-none cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isPending ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</span>
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border-s-4 border-[#9E3556] text-[#9E3556] p-3.5 text-xs font-bold rounded-none"
        >
          {error}
        </div>
      )}

      {/* Clean Sharp Tab Bar */}
      <div className="bg-[#F4EFE6] border border-[#E6DCD0] p-1 flex gap-1 flex-wrap rounded-none" role="tablist" aria-label="بخش‌های صفحه درباره ما">
        {[
          { key: 'intro', label: 'سربرگ و مقدمه' },
          { key: 'store', label: 'تصویر فروشگاه' },
          { key: 'sections', label: `بخش‌های محتوایی (${content.sections.length})` },
          { key: 'footer', label: 'دکمه‌ها و سئو' },
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-none text-xs transition-all cursor-pointer ${
                isActive ? 'bg-[#332115] text-[#FBBF24] font-black' : 'text-[#5C5248] hover:text-[#2B2017] font-bold'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. Header & Intro */}
      <section className={`bg-white border border-[#E6DCD0] p-5 sm:p-6 space-y-4 rounded-none ${activeTab === 'intro' ? '' : 'hidden'}`}>
        <div className="flex items-center gap-2 border-b border-[#EFE9E0] pb-3">
          <Award className="w-5 h-5 text-[#B45309]" />
          <h2 className="text-base sm:text-lg font-black text-[#2B2017]">
            سربرگ و متن مقدمه
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-[#3F2A1D]">
              بج بالای تیتر
            </label>
            <input
              type="text"
              value={content.badgeText}
              onChange={(e) =>
                setContent((prev) => ({ ...prev, badgeText: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 border border-[#DFD3C3] bg-[#FFFDF9] text-sm font-medium focus:outline-none focus:border-[#D9A441]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-black text-[#3F2A1D]">
              تیتر اصلی صفحه (H1)
            </label>
            <input
              type="text"
              required
              value={content.title}
              onChange={(e) =>
                setContent((prev) => ({ ...prev, title: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 border border-[#DFD3C3] bg-[#FFFDF9] text-sm font-bold focus:outline-none focus:border-[#D9A441]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-black text-[#3F2A1D]">
            پاراگراف‌های مقدمه
          </label>
          <textarea
            rows={5}
            value={introText}
            onChange={(e) => handleIntroChange(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-[#DFD3C3] bg-[#FFFDF9] text-sm leading-7 focus:outline-none focus:border-[#D9A441]"
          />
          <p className="text-[11px] text-[#7A6553]">
            هر خط با زدن Enter به صورت یک پاراگراف مستقل در صفحه نمایش داده می‌شود.
          </p>
        </div>
      </section>

      {/* 2. Store Image Section */}
      <section className={`bg-white border border-[#E6DCD0] p-5 sm:p-6 space-y-5 rounded-none ${activeTab === 'store' ? '' : 'hidden'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE9E0] pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#B45309]" />
            <h2 className="text-base sm:text-lg font-black text-[#2B2017]">
              تصویر فروشگاه و زیرنویس
            </h2>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#3F2A1D] cursor-pointer">
            <input
              type="checkbox"
              checked={content.showStoreImage}
              onChange={(e) =>
                setContent((prev) => ({
                  ...prev,
                  showStoreImage: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-[#D9A441]"
            />
            <span>نمایش تصویر فروشگاه در صفحه</span>
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <ImageUploader
              label="آپلود یا تغییر تصویر فروشگاه"
              currentImageUrl={content.storeImageUrl || DEFAULT_STORE_IMAGE_URL}
              value={
                content.storeImageUrl
                  ? {
                      url: content.storeImageUrl,
                      alt: content.storeImageAlt,
                    }
                  : null
              }
              onChange={(asset) => {
                if (!asset) {
                  setContent((prev) => ({
                    ...prev,
                    storeImageUrl: DEFAULT_STORE_IMAGE_URL,
                  }));
                  return;
                }
                const cleanKey = asset.storageKey?.trim().replace(/^\/?(?:uploads\/)+/i, '');
                const nextUrl =
                  asset.url?.trim() ||
                  (cleanKey ? `/uploads/${cleanKey}` : DEFAULT_STORE_IMAGE_URL);
                setContent((prev) => ({
                  ...prev,
                  storeImageUrl: nextUrl,
                  storeImageAlt: asset.alt || prev.storeImageAlt,
                }));
              }}
            />

            <button
              type="button"
              onClick={() =>
                setContent((prev) => ({
                  ...prev,
                  storeImageUrl: DEFAULT_STORE_IMAGE_URL,
                }))
              }
              className="text-xs font-bold text-[#B45309] hover:underline cursor-pointer"
            >
              بازگشت به تصویر پیش‌فرض فروشگاه
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-black text-[#3F2A1D]">
                متن جایگزین تصویر (Alt برای سئو)
              </label>
              <input
                type="text"
                value={content.storeImageAlt}
                onChange={(e) =>
                  setContent((prev) => ({
                    ...prev,
                    storeImageAlt: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 border border-[#DFD3C3] bg-[#FFFDF9] text-sm focus:outline-none focus:border-[#D9A441]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-black text-[#3F2A1D]">
                زیرنویس زیر تصویر (Caption)
              </label>
              <input
                type="text"
                value={content.storeImageCaption}
                onChange={(e) =>
                  setContent((prev) => ({
                    ...prev,
                    storeImageCaption: e.target.value,
                  }))
                }
                placeholder="در صورت خالی بودن، نوار زیرنویس نمایش داده نمی‌شود"
                className="w-full px-3.5 py-2.5 border border-[#DFD3C3] bg-[#FFFDF9] text-sm focus:outline-none focus:border-[#D9A441]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Content Sections */}
      <section className={`bg-white border border-[#E6DCD0] p-5 sm:p-6 space-y-5 rounded-none ${activeTab === 'sections' ? '' : 'hidden'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE9E0] pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#B45309]" />
            <h2 className="text-base sm:text-lg font-black text-[#2B2017]">
              بخش‌های محتوایی صفحه ({content.sections.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={addSection}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black bg-[#FAF5EB] border border-[#D9A441] text-[#B45309] hover:bg-[#F5EAD3] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>افزودن بخش جدید</span>
          </button>
        </div>

        <div className="space-y-4">
          {content.sections.map((section, idx) => (
            <div
              key={section.id}
              className="border border-[#DFD3C3] bg-[#FFFDF9] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9E0] pb-3">
                <span className="text-xs font-black text-[#B45309]">
                  بخش {idx + 1}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                    className="p-1.5 border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                    title="انتقال به بالا"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === content.sections.length - 1}
                    onClick={() => moveSection(idx, 1)}
                    className="p-1.5 border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                    title="انتقال به پایین"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSection(idx)}
                    className="p-1.5 border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                    title="حذف بخش"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-[#3F2A1D]">
                    عنوان بخش
                  </label>
                  <input
                    type="text"
                    required
                    value={section.title}
                    onChange={(e) =>
                      updateSection(idx, { title: e.target.value })
                    }
                    className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-white text-sm font-bold focus:outline-none focus:border-[#D9A441]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-[#3F2A1D]">
                    آیکون بخش
                  </label>
                  <select
                    value={section.icon}
                    onChange={(e) =>
                      updateSection(idx, {
                        icon: e.target.value as AboutIconKey,
                      })
                    }
                    className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-white text-sm font-medium focus:outline-none focus:border-[#D9A441]"
                  >
                    {ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-[#3F2A1D]">
                  متن بخش (هر خط = یک پاراگراف)
                </label>
                <textarea
                  rows={4}
                  value={section.paragraphs.join('\n\n')}
                  onChange={(e) => {
                    const paragraphs = e.target.value
                      .split(/\n+/)
                      .map((p) => p.trim())
                      .filter(Boolean);
                    updateSection(idx, {
                      paragraphs: paragraphs.length > 0 ? paragraphs : [''],
                    });
                  }}
                  className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-white text-sm leading-7 focus:outline-none focus:border-[#D9A441]"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Bottom Actions & SEO */}
      <section className={`bg-white border border-[#E6DCD0] p-5 sm:p-6 space-y-5 rounded-none ${activeTab === 'footer' ? '' : 'hidden'}`}>
        <div className="flex items-center gap-2 border-b border-[#EFE9E0] pb-3">
          <Compass className="w-5 h-5 text-[#B45309]" />
          <h2 className="text-base sm:text-lg font-black text-[#2B2017]">
            دکمه‌های پایین صفحه و تنظیمات سئو
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-[#3F2A1D]">
              عنوان دکمه اول (طلایی)
            </label>
            <input
              type="text"
              required
              value={content.ctaPrimary.label}
              onChange={(e) =>
                setContent((prev) => ({
                  ...prev,
                  ctaPrimary: { ...prev.ctaPrimary, label: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-[#FFFDF9] text-sm focus:outline-none focus:border-[#D9A441]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-[#3F2A1D]">
              لینک دکمه اول
            </label>
            <input
              type="text"
              required
              dir="ltr"
              value={content.ctaPrimary.href}
              onChange={(e) =>
                setContent((prev) => ({
                  ...prev,
                  ctaPrimary: { ...prev.ctaPrimary, href: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-[#FFFDF9] text-sm focus:outline-none focus:border-[#D9A441]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-black text-[#3F2A1D]">
              عنوان دکمه دوم (سبز)
            </label>
            <input
              type="text"
              required
              value={content.ctaSecondary.label}
              onChange={(e) =>
                setContent((prev) => ({
                  ...prev,
                  ctaSecondary: { ...prev.ctaSecondary, label: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-[#FFFDF9] text-sm focus:outline-none focus:border-[#D9A441]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-[#3F2A1D]">
              لینک دکمه دوم
            </label>
            <input
              type="text"
              required
              dir="ltr"
              value={content.ctaSecondary.href}
              onChange={(e) =>
                setContent((prev) => ({
                  ...prev,
                  ctaSecondary: { ...prev.ctaSecondary, href: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-[#FFFDF9] text-sm focus:outline-none focus:border-[#D9A441]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-black text-[#3F2A1D]">
            متن لینک تماس با کارشناسان
          </label>
          <input
            type="text"
            required
            value={content.contactLinkText}
            onChange={(e) =>
              setContent((prev) => ({
                ...prev,
                contactLinkText: e.target.value,
              }))
            }
            className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-[#FFFDF9] text-sm focus:outline-none focus:border-[#D9A441]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#EFE9E0]">
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-[#3F2A1D]">
              عنوان سئو (Meta Title)
            </label>
            <input
              type="text"
              value={content.seoTitle}
              onChange={(e) =>
                setContent((prev) => ({ ...prev, seoTitle: e.target.value }))
              }
              className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-[#FFFDF9] text-sm focus:outline-none focus:border-[#D9A441]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-[#3F2A1D]">
              توضیحات سئو (Meta Description)
            </label>
            <input
              type="text"
              value={content.seoDescription}
              onChange={(e) =>
                setContent((prev) => ({
                  ...prev,
                  seoDescription: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 border border-[#DFD3C3] bg-[#FFFDF9] text-sm focus:outline-none focus:border-[#D9A441]"
            />
          </div>
        </div>
      </section>
    </form>
  );
}

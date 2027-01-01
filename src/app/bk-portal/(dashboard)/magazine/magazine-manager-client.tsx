'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Plus,
  ExternalLink,
  Search,
  BookOpen,
  Clock,
  ArrowUp,
  ArrowDown,
  Loader2,
} from 'lucide-react';
import { useToast } from '@/components/admin/toast-provider';
import { ConfirmModal } from '@/components/admin/confirm-modal';
import { AdminBadge } from '@/components/admin/admin-badge';
import {
  deleteMagazineArticleAction,
  toggleMagazineArticleStatusAction,
  reorderMagazineArticlesAction,
} from '@/server/actions/magazine-actions';
import { toPersianDigits, normalizeSearchText } from '@/lib/domain-utils';
import {
  AdminPageHeader,
  ADMIN_BTN_PRIMARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_ROW_BTN_NEUTRAL,
  ADMIN_ROW_BTN_EDIT,
  ADMIN_ROW_BTN_DANGER,
  ADMIN_TABLE_HEAD_ROW,
  ADMIN_TABLE_BODY,
  ADMIN_TABLE_ROW,
} from '@/components/admin/admin-page-header';

export interface MagazineArticleItem {
  id: string;
  slug: string;
  title: string;
  shortTitle?: string | null;
  subtitle?: string | null;
  excerpt: string;
  coverImage?: string | null;
  category: string;
  categoryLabel?: string | null;
  badge?: string | null;
  theme: string;
  readTime?: string | null;
  readTimeMinutes?: number | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  sortOrder: number;
  featuredInNav: boolean;
  navOrder: number;
  sections?: any;
  createdAt?: any;
  updatedAt?: any;
}

interface MagazineManagerClientProps {
  initialArticles: MagazineArticleItem[];
}

const CATEGORY_NAMES: Record<string, string> = {
  'all': 'همه دسته‌ها',
  'bee-products': 'فرآورده‌های کندو',
  'honey-science': 'دانش و پژوهش عسل',
};

export function MagazineManagerClient({ initialArticles }: MagazineManagerClientProps) {
  const router = useRouter();
  const { success, error } = useToast();
  const [articles, setArticles] = useState<MagazineArticleItem[]>(initialArticles);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  // Deletion modal state
  const [deletingArticle, setDeletingArticle] = useState<MagazineArticleItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Status toggle state
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Filtered articles
  const filteredArticles = useMemo(() => {
    let result = [...articles];

    if (selectedCategory !== 'all') {
      result = result.filter((a) => a.category === selectedCategory);
    }

    if (statusFilter === 'published') {
      result = result.filter((a) => a.status === 'PUBLISHED');
    } else if (statusFilter === 'draft') {
      result = result.filter((a) => a.status === 'DRAFT');
    }

    if (searchQuery.trim()) {
      const q = normalizeSearchText(searchQuery.trim());
      result = result.filter((a) => {
        const titleNorm = normalizeSearchText(a.title || '');
        const slugNorm = normalizeSearchText(a.slug || '');
        const excerptNorm = normalizeSearchText(a.excerpt || '');
        return titleNorm.includes(q) || slugNorm.includes(q) || excerptNorm.includes(q);
      });
    }

    return result.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [articles, selectedCategory, statusFilter, searchQuery]);

  const handleToggleStatus = async (article: MagazineArticleItem) => {
    const newStatus = article.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    setTogglingId(article.id);
    try {
      const res = await toggleMagazineArticleStatusAction(article.id, newStatus);
      if (res.success) {
        setArticles((prev) =>
          prev.map((a) => (a.id === article.id ? { ...a, status: newStatus } : a))
        );
        success(`وضعیت مقاله به ${newStatus === 'PUBLISHED' ? 'منتشرشده' : 'پیش‌نویس'} تغییر یافت.`);
      } else {
        error(res.error || 'خطا در تغییر وضعیت مقاله.');
      }
    } catch (err: any) {
      error(err.message || 'خطا در برقراری ارتباط.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingArticle) return;
    setIsDeleting(true);
    try {
      const res = await deleteMagazineArticleAction(deletingArticle.id);
      if (res.success) {
        setArticles((prev) => prev.filter((a) => a.id !== deletingArticle.id));
        success('مقاله علمی با موفقیت حذف شد.');
        setDeletingArticle(null);
      } else {
        error(res.error || 'خطا در حذف مقاله.');
      }
    } catch (err: any) {
      error(err.message || 'خطای غیرمنتظره.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleMoveOrder = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= filteredArticles.length) return;

    const newArticles = [...filteredArticles];
    const temp = newArticles[index];
    newArticles[index] = newArticles[targetIndex];
    newArticles[targetIndex] = temp;

    // Update sortOrder
    const updatedWithOrder = newArticles.map((item, idx) => ({
      ...item,
      sortOrder: idx,
    }));

    setArticles(updatedWithOrder);

    try {
      const payload = updatedWithOrder.map((a) => ({ id: a.id, sortOrder: a.sortOrder }));
      await reorderMagazineArticlesAction({ items: payload });
      success('ترتیب مقالات به‌روزرسانی شد.');
    } catch (err: any) {
      error('خطا در ذخیره ترتیب: ' + (err.message || ''));
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="مدیریت مجله علمی و پژوهشی"
        description="مدیریت، نگارش و ویرایش مقالات علمی، دانشنامه خواص عسل‌ها و فرآورده‌های کندو"
        icon={<BookOpen className="w-4 h-4" />}
        actions={
          <Link href="/bk-portal/magazine/new" className={ADMIN_BTN_PRIMARY}>
            <Plus className="w-4 h-4" />
            <span>افزودن مقاله جدید</span>
          </Link>
        }
      />

      {/* Filters and Search Bar */}
      <div className={`${ADMIN_CARD} p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4`}>
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در عنوان، شناسه آدرس یا خلاصه مقاله..."
            className={`${ADMIN_INPUT} w-full pr-9 pl-3.5`}
          />
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className={ADMIN_INPUT}
          >
            <option value="all">همه دسته‌ها ({toPersianDigits(articles.length)})</option>
            <option value="bee-products">فرآورده‌های کندو</option>
            <option value="honey-science">دانش و پژوهش عسل</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className={ADMIN_INPUT}
          >
            <option value="all">همه وضعیت‌ها</option>
            <option value="published">فقط منتشرشده‌ها</option>
            <option value="draft">فقط پیش‌نویس‌ها</option>
          </select>
        </div>
      </div>

      {/* Articles Table */}
      <div className={`${ADMIN_CARD} overflow-hidden`}>
        {filteredArticles.length === 0 ? (
          <div className="p-12 text-center text-stone-500 space-y-2">
            <BookOpen className="w-10 h-10 mx-auto text-stone-300" />
            <p className="font-bold">مقاله‌ای با این مشخصات یافت نشد.</p>
            <p className="text-xs">می‌توانید فیلترهای جستجو را تغییر دهید یا مقاله جدیدی ایجاد کنید.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs border-collapse">
              <thead>
                <tr className={ADMIN_TABLE_HEAD_ROW}>
                  <th className="py-3 px-3 w-14 text-center">ترتیب</th>
                  <th className="py-3 px-4 text-start">عنوان و شناسه مقاله</th>
                  <th className="py-3 px-4 text-start hidden md:table-cell">دسته‌بندی</th>
                  <th className="py-3 px-4 text-center hidden sm:table-cell">زمان مطالعه</th>
                  <th className="py-3 px-4 text-center">وضعیت</th>
                  <th className="py-3 px-4 text-end">عملیات</th>
                </tr>
              </thead>
              <tbody className={ADMIN_TABLE_BODY}>
                {filteredArticles.map((article, idx) => {
                  const isFirst = idx === 0;
                  const isLast = idx === filteredArticles.length - 1;
                  const img = article.coverImage || '/images/products/royal-jelly.webp';

                  return (
                    <tr
                      key={article.id}
                      onClick={() => router.push(`/bk-portal/magazine/${article.id}`)}
                      className={ADMIN_TABLE_ROW}
                    >
                      {/* Sort Controls */}
                      <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex flex-col items-center gap-0.5">
                          <button
                            type="button"
                            disabled={isFirst}
                            onClick={() => handleMoveOrder(idx, 'up')}
                            className="p-1 text-stone-500 hover:text-[#2B2017] disabled:opacity-20 cursor-pointer"
                            title="انتقال به بالا"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-[11px] font-bold text-stone-500 font-mono">
                            {toPersianDigits(idx + 1)}
                          </span>
                          <button
                            type="button"
                            disabled={isLast}
                            onClick={() => handleMoveOrder(idx, 'down')}
                            className="p-1 text-stone-500 hover:text-[#2B2017] disabled:opacity-20 cursor-pointer"
                            title="انتقال به پایین"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      {/* Thumbnail + Title & Slug (unified with Products) */}
                      <td className="py-3 px-4 font-bold text-[#332115]">
                        <div className="flex items-start gap-3">
                          <Link
                            href={`/bk-portal/magazine/${article.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="relative w-11 h-11 rounded-none overflow-hidden border border-[#E5D5C5] bg-[#FAF8F5] shrink-0 block"
                          >
                            <Image
                              src={img}
                              alt={article.title}
                              fill
                              sizes="44px"
                              className="object-cover"
                            />
                          </Link>
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Link
                                href={`/bk-portal/magazine/${article.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="hover:text-[#D97706] font-bold text-[#332115]"
                              >
                                {article.title}
                              </Link>
                              {article.badge && (
                                <span className="px-1.5 py-0.5 text-[9px] rounded-none bg-[#FEF3C7] text-[#C86A00] font-bold">
                                  {article.badge}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#5C5248] font-mono">
                              <span>/magazine/{article.slug}</span>
                              <Link
                                href={`/magazine/${article.slug}`}
                                target="_blank"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[#D97706] hover:underline inline-flex items-center"
                                title="مشاهده در سایت"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-4 hidden md:table-cell">
                        <span className="text-[11px] font-bold text-[#5C5248] bg-stone-100 px-2 py-0.5 border border-stone-200 rounded-none">
                          {CATEGORY_NAMES[article.category] || article.categoryLabel || article.category}
                        </span>
                      </td>

                      {/* Read Time */}
                      <td className="py-3 px-4 text-center hidden sm:table-cell">
                        <span className="inline-flex items-center gap-1 text-xs text-[#5C5248] font-medium">
                          <Clock className="w-3.5 h-3.5 text-stone-400" />
                          {toPersianDigits(article.readTimeMinutes || 5)} دقیقه
                        </span>
                      </td>

                      {/* Status Toggle */}
                      <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={togglingId === article.id}
                          onClick={() => handleToggleStatus(article)}
                          className="cursor-pointer disabled:opacity-50"
                          title="تغییر وضعیت انتشار"
                        >
                          {togglingId === article.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[#D97706] mx-auto" />
                          ) : (
                            <AdminBadge status={article.status} />
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-end whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5 flex-nowrap">
                          <Link
                            href={`/magazine/${article.slug}`}
                            target="_blank"
                            className={ADMIN_ROW_BTN_NEUTRAL}
                          >
                            پیش‌نمایش
                          </Link>
                          <Link
                            href={`/bk-portal/magazine/${article.id}`}
                            className={ADMIN_ROW_BTN_EDIT}
                          >
                            ویرایش
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeletingArticle(article)}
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
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingArticle)}
        title="حذف مقاله علمی"
        itemName={deletingArticle?.title}
        message="آیا از حذف این مقاله اطمینان دارید؟ با حذف مقاله، صفحه عمومی آن از دسترس خارج خواهد شد."
        confirmLabel="حذف قطعی مقاله"
        cancelLabel="انصراف"
        isDestructive={true}
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingArticle(null)}
      />
    </div>
  );
}

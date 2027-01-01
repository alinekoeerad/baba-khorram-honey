'use client';

/**
 * FeedbacksManagerClient
 * Interactive client table and card manager for feedbacks in the admin panel.
 */

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  updateFeedbackStatusAction,
  deleteFeedbackAction,
} from '@/server/actions/feedback-actions';
import { copyTextToClipboard } from '@/lib/clipboard';
import { normalizeDigits, toPersianDigits } from '@/lib/domain-utils';
import {
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
} from '@/components/admin/admin-page-header';
import { useAdminBadges, dispatchFeedbacksChanged } from '@/components/admin/admin-badge-context';
import {
  Phone,
  Calendar,
  CheckCircle,
  Archive,
  AlertCircle,
  Copy,
  Check,
  Save,
  Search,
  Filter,
  Download,
  Trash2,
} from 'lucide-react';
import { useToast } from '@/components/admin/toast-provider';
import { ConfirmModal } from '@/components/admin/confirm-modal';
import { exportToCsv } from '@/lib/csv-export';

interface FeedbackItem {
  id: string;
  trackingCode: string;
  name: string;
  phone: string;
  type: string;
  message: string;
  status: string;
  adminNote?: string | null;
  publicReply?: string | null;
  createdAt: string;
}

export function FeedbacksManagerClient({
  initialFeedbacks,
}: {
  initialFeedbacks: FeedbackItem[];
}) {
  const toast = useToast();
  const router = useRouter();
  const { setUnreadFeedbacksCount } = useAdminBadges();
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>(initialFeedbacks);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [notesState, setNotesState] = useState<Record<string, string>>({});
  const [publicReplyState, setPublicReplyState] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id?: string; trackingCode?: string }>({
    isOpen: false,
  });

  const counts = {
    all: feedbacks.length,
    unread: feedbacks.filter((f) => f.status === 'UNREAD').length,
    reviewed: feedbacks.filter((f) => f.status === 'REVIEWED').length,
    archived: feedbacks.filter((f) => f.status === 'ARCHIVED').length,
  };

  // Filter items
  const filtered = feedbacks.filter((f) => {
    if (statusFilter !== 'ALL' && f.status !== statusFilter) return false;
    if (typeFilter !== 'ALL' && f.type !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        f.name.toLowerCase().includes(q) ||
        f.phone.includes(q) ||
        f.trackingCode.toLowerCase().includes(q) ||
        f.message.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const handleStatusChange = (id: string, newStatus: string) => {
    startTransition(async () => {
      const res = await updateFeedbackStatusAction({
        id,
        status: newStatus as any,
      });
      if (res.success && res.feedback) {
        const updated = feedbacks.map((item) =>
          item.id === id ? { ...item, status: newStatus } : item
        );
        const unread = updated.filter((f) => f.status === 'UNREAD').length;

        setFeedbacks(updated);
        setUnreadFeedbacksCount(unread);
        dispatchFeedbacksChanged(unread);

        toast.success('وضعیت پیام با موفقیت تغییر کرد.', 'به‌روزرسانی وضعیت');
        router.refresh();
      } else {
        toast.error(res.error || 'خطا در تغییر وضعیت پیام.', 'خطا');
      }
    });
  };

  const handleSaveNotes = (id: string) => {
    const currentItem = feedbacks.find((x) => x.id === id);
    if (!currentItem) return;

    const note = notesState[id] !== undefined ? notesState[id] : (currentItem.adminNote || '');
    const reply = publicReplyState[id] !== undefined ? publicReplyState[id] : (currentItem.publicReply || '');

    startTransition(async () => {
      const res = await updateFeedbackStatusAction({
        id,
        status: currentItem.status as any,
        adminNote: note,
        publicReply: reply,
      });
      if (res.success && res.feedback) {
        setFeedbacks((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, adminNote: note, publicReply: reply } : item
          )
        );
        toast.success('پاسخ عمومی و یادداشت محرمانه با موفقیت ذخیره گردید.');
      } else {
        toast.error('خطا در ذخیره پاسخ');
      }
    });
  };

  const handleDelete = (id: string, trackingCode: string) => {
    setConfirmDelete({ isOpen: true, id, trackingCode });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete.id) return;
    const { id } = confirmDelete;

    startTransition(async () => {
      const res = await deleteFeedbackAction(id);
      if (res.success) {
        const updated = feedbacks.filter((item) => item.id !== id);
        const unread = updated.filter((f) => f.status === 'UNREAD').length;

        setFeedbacks(updated);
        setUnreadFeedbacksCount(unread);
        dispatchFeedbacksChanged(unread);

        setConfirmDelete({ isOpen: false });
        toast.success('پیام با موفقیت حذف گردید.');
        router.refresh();
      } else {
        toast.error(res.error || 'خطا در حذف پیام');
      }
    });
  };

  const handleExportCsv = () => {
    const typeDictionary: Record<string, string> = {
      SUGGESTION: 'پیشنهاد سازنده',
      CRITICISM: 'انتقاد یا شکایت',
      PRODUCT_QUALITY: 'کیفیت محصول',
      OTHER: 'سایر موارد',
    };

    const headers = [
      'کد پیگیری',
      'نام فرستنده',
      'شماره تماس',
      'نوع پیام',
      'متن پیام',
      'وضعیت',
      'یادداشت محرمانه مدیر',
      'پاسخ عمومی',
      'تاریخ ثبت',
    ];

    const rows = filtered.map((f) => [
      f.trackingCode,
      f.name,
      f.phone,
      typeDictionary[f.type] || 'سایر موارد',
      f.message,
      f.status,
      f.adminNote || '',
      f.publicReply || '',
      new Date(f.createdAt).toLocaleDateString('fa-IR'),
    ]);
    exportToCsv('feedbacks_export', headers, rows);
    toast.success('فایل اکسل نظرات با موفقیت دانلود شد.');
  };

  const handleCopyPhone = async (phone: string, id: string) => {
    await copyTextToClipboard(phone);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'SUGGESTION':
        return (
          <span className="px-2.5 py-1 text-xs font-black bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
            💡 پیشنهاد سازنده
          </span>
        );
      case 'CRITICISM':
        return (
          <span className="px-2.5 py-1 text-xs font-black bg-[#FEF2F2] text-[#9E3556] border border-[#FECDD3]">
            ⚠️ انتقاد / شکایت
          </span>
        );
      case 'PRODUCT_QUALITY':
        return (
          <span className="px-2.5 py-1 text-xs font-black bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
            🍯 کیفیت محصول
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 text-xs font-black bg-stone-100 text-stone-700 border border-stone-200">
            📝 سایر موارد
          </span>
        );
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'UNREAD':
        return (
          <span className="px-2.5 py-1 text-xs font-black bg-rose-50 text-rose-800 border border-rose-200">
            خوانده‌نشده
          </span>
        );
      case 'REVIEWED':
        return (
          <span className="px-2.5 py-1 text-xs font-black bg-emerald-50 text-emerald-800 border border-emerald-200">
            بررسی‌شده
          </span>
        );
      case 'ARCHIVED':
        return (
          <span className="px-2.5 py-1 text-xs font-black bg-stone-100 text-stone-600 border border-stone-200">
            بایگانی
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Stats Summary Cards (Single Unified Clickable Filters) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`text-right p-4 shadow-xs transition-all cursor-pointer rounded-none ${
            statusFilter === 'ALL'
              ? 'border-2 border-[#332115] bg-[#FAF6EE]'
              : 'bg-white border border-[#E6DCD0] hover:border-[#D5C7B8]'
          }`}
        >
          <div className="text-xs font-bold text-[#5C5248]">همه پیام‌ها</div>
          <div className="text-2xl font-black text-[#332115] mt-1.5 font-mono">
            {toPersianDigits(counts.all)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('UNREAD')}
          className={`text-right p-4 shadow-xs transition-all cursor-pointer rounded-none ${
            statusFilter === 'UNREAD'
              ? 'border-2 border-rose-600 bg-rose-50/40'
              : 'bg-white border border-[#E6DCD0] hover:border-rose-300'
          }`}
        >
          <div className="text-xs font-bold text-rose-700">خوانده‌نشده</div>
          <div className="text-2xl font-black text-rose-700 mt-1.5 font-mono">
            {toPersianDigits(counts.unread)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('REVIEWED')}
          className={`text-right p-4 shadow-xs transition-all cursor-pointer rounded-none ${
            statusFilter === 'REVIEWED'
              ? 'border-2 border-[#3F8F3B] bg-emerald-50/40'
              : 'bg-white border border-[#E6DCD0] hover:border-emerald-300'
          }`}
        >
          <div className="text-xs font-bold text-[#3F8F3B]">بررسی‌شده</div>
          <div className="text-2xl font-black text-[#3F8F3B] mt-1.5 font-mono">
            {toPersianDigits(counts.reviewed)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('ARCHIVED')}
          className={`text-right p-4 shadow-xs transition-all cursor-pointer rounded-none ${
            statusFilter === 'ARCHIVED'
              ? 'border-2 border-stone-600 bg-stone-100/70'
              : 'bg-white border border-[#E6DCD0] hover:border-stone-400'
          }`}
        >
          <div className="text-xs font-bold text-stone-600">بایگانی‌شده</div>
          <div className="text-2xl font-black text-stone-700 mt-1.5 font-mono">
            {toPersianDigits(counts.archived)}
          </div>
        </button>
      </div>

      {/* Controls Bar */}
      <div className={`${ADMIN_CARD} p-4`}>
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="جستجو بر اساس نام، شماره تماس، کد رهگیری یا متن پیام..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`${ADMIN_INPUT} w-full pr-10 pl-4`}
            />
          </div>

          {/* Type Filter & Export */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-[#5C5248] shrink-0" />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className={`${ADMIN_INPUT} font-bold`}
              >
                <option value="ALL">همه موضوعات</option>
                <option value="SUGGESTION">پیشنهادات</option>
                <option value="CRITICISM">انتقادات</option>
                <option value="PRODUCT_QUALITY">کیفیت محصول</option>
                <option value="OTHER">سایر موارد</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className={ADMIN_BTN_SECONDARY}
            >
              <Download className="w-3.5 h-3.5" />
              <span>خروجی اکسل (CSV)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Feedbacks List */}
      {filtered.length === 0 ? (
        <div className={`${ADMIN_CARD} p-12 text-center text-[#5C5248]`}>
          <AlertCircle className="w-8 h-8 mx-auto mb-2 text-stone-400" />
          <p className="text-sm font-bold">هیچ نظری با فیلترهای انتخابی یافت نشد.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const currentNote =
              notesState[item.id] !== undefined ? notesState[item.id] : item.adminNote || '';

            return (
              <div
                key={item.id}
                className={`bg-white border rounded-none transition-all p-3.5 sm:p-6 shadow-xs ${
                  item.status === 'UNREAD'
                    ? 'border-s-4 border-s-rose-600 border-[#E6DCD0]'
                    : 'border-[#E6DCD0]'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EFE9E0] pb-4 mb-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono font-black text-sm text-[#B45309] bg-[#FFFBEB] px-2.5 py-0.5 border border-[#FDE68A]">
                      {item.trackingCode}
                    </span>
                    <span className="font-black text-base text-[#332115]">{item.name}</span>
                    {getTypeBadge(item.type)}
                    {getStatusBadge(item.status)}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[#5C5248]">
                    <div className="flex items-center gap-1 font-mono">
                      <Calendar className="w-3.5 h-3.5 text-stone-400" />
                      <span>{new Date(item.createdAt).toLocaleDateString('fa-IR')}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id, item.trackingCode)}
                      disabled={isPending}
                      title="حذف بازخورد"
                      className="p-1.5 text-stone-400 hover:text-rose-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Contact and Message */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#332115]">
                    <span className="text-[#5C5248]">شماره تماس:</span>
                    <a
                      href={`tel:${normalizeDigits(item.phone).replace(/[^0-9+]/g, '')}`}
                      className="text-[#D97706] hover:underline font-mono text-sm"
                      dir="ltr"
                    >
                      {item.phone}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyPhone(item.phone, item.id)}
                      className="p-1 text-stone-400 hover:text-[#332115] cursor-pointer"
                      title="کپی شماره"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Quick WhatsApp & SMS Action */}
                    {(() => {
                      const rawPhone = (item.phone || '').trim();
                      const cleanDigits = rawPhone.replace(/\D/g, '');
                      const intlPhone = cleanDigits.startsWith('0')
                        ? `98${cleanDigits.slice(1)}`
                        : cleanDigits.startsWith('98')
                        ? cleanDigits
                        : `98${cleanDigits}`;
                      const greeting = `سلام ${item.name} عزیز، در خصوص پیام ثبت‌شده شما در عسل باباخُرم با کد پیگیری ${item.trackingCode}:`;
                      const waUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(greeting)}`;
                      const smsUrl = `sms:${rawPhone}?body=${encodeURIComponent(greeting)}`;

                      return (
                        <div className="flex items-center gap-1.5 ms-2">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-0.5 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-bold rounded-none"
                          >
                            واتساپ
                          </a>
                          <a
                            href={smsUrl}
                            className="px-2 py-0.5 bg-sky-50 text-sky-800 hover:bg-sky-100 border border-sky-200 text-[10px] font-bold rounded-none"
                          >
                            پیامک (SMS)
                          </a>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Message content */}
                  <div className="bg-[#FDFBF8] border-s-2 border-[#D97706] p-4 text-sm text-[#2B2017] leading-relaxed whitespace-pre-wrap">
                    {item.message}
                  </div>
                </div>

                {/* Footer Controls: Status Changer & Notes / Public Reply */}
                <div className="mt-6 pt-4 border-t border-[#EFE9E0] space-y-4">
                  {/* Status buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#5C5248]">تغییر وضعیت:</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item.id, 'REVIEWED')}
                          disabled={isPending || item.status === 'REVIEWED'}
                          className="px-2.5 py-1 text-xs font-bold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 transition-colors border border-emerald-200 cursor-pointer"
                        >
                          بررسی شد
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item.id, 'ARCHIVED')}
                          disabled={isPending || item.status === 'ARCHIVED'}
                          className="px-2.5 py-1 text-xs font-bold bg-stone-100 text-stone-700 hover:bg-stone-200 disabled:opacity-40 transition-colors border border-stone-200 cursor-pointer"
                        >
                          بایگانی
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item.id, 'UNREAD')}
                          disabled={isPending || item.status === 'UNREAD'}
                          className="px-2.5 py-1 text-xs font-bold bg-rose-50 text-rose-800 hover:bg-rose-100 disabled:opacity-40 transition-colors border border-rose-200 cursor-pointer"
                        >
                          خوانده‌نشده
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSaveNotes(item.id)}
                      disabled={isPending}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#332115] hover:bg-[#4A2C1B] text-white text-xs font-black transition-colors cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>ذخیره پاسخ و یادداشت</span>
                    </button>
                  </div>

                  {/* Dual Notes Row */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block text-[11px] font-bold text-[#5C5248] mb-1">
                        یادداشت محرمانه مدیر (داخلی):
                      </label>
                      <input
                        type="text"
                        placeholder="یادداشت داخلی برای ادمین‌ها..."
                        value={currentNote}
                        onChange={(e) =>
                          setNotesState((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        className="w-full px-3 py-1.5 bg-stone-50 border border-[#EFE9E0] text-xs focus:outline-none focus:border-[#D97706] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#D97706] mb-1">
                        پاسخ عمومی به کاربر (قابل مشاهده با کد رهگیری):
                      </label>
                      <input
                        type="text"
                        placeholder="متن پاسخی که کاربر با کد رهگیری خود مشاهده خواهد کرد..."
                        value={
                          publicReplyState[item.id] !== undefined
                            ? publicReplyState[item.id]
                            : item.publicReply || ''
                        }
                        onChange={(e) =>
                          setPublicReplyState((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        className="w-full px-3 py-1.5 bg-amber-50/40 border border-amber-200 text-xs focus:outline-none focus:border-[#D97706] focus:bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {/* [ADM-UI-01] Universal ConfirmModal */}
      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        title="حذف پیام"
        itemName={confirmDelete.trackingCode ? `کد پیگیری: ${confirmDelete.trackingCode}` : undefined}
        message="آیا از حذف کامل این پیام اطمینان دارید؟ این عملیات غیرقابل بازگشت است."
        confirmLabel="بله، حذف کن"
        cancelLabel="انصراف"
        isLoading={isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete({ isOpen: false })}
      />
    </div>
  );
}

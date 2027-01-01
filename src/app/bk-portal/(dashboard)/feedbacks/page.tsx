/**
 * Admin Feedbacks Management Page (Phase 10.3)
 * Path: /bk-portal/feedbacks
 * Private management screen for reviewing and processing customer feedback and suggestions.
 */

import React from 'react';
import { MessageSquare } from 'lucide-react';
import { requireAdmin } from '@/server/auth/require-admin';
import { db } from '@/server/db/client';
import { FeedbacksManagerClient } from './feedbacks-manager-client';
import { AdminPageHeader } from '@/components/admin/admin-page-header';

export const dynamic = 'force-dynamic';

export default async function AdminFeedbacksPage() {
  await requireAdmin({ allowRedirect: true });

  const feedbacks = await db.feedback.findMany({
    orderBy: { createdAt: 'desc' },
    take: 250,
  });

  const formattedFeedbacks = feedbacks.map((f: any) => ({
    ...f,
    createdAt:
      f.createdAt instanceof Date
        ? f.createdAt.toISOString()
        : typeof f.createdAt === 'string'
          ? f.createdAt
          : new Date(f.createdAt || Date.now()).toISOString(),
  }));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="پیام‌ها و نظرات کاربران"
        description="بررسی، پاسخ‌گویی و مدیریت بازخوردهای محرمانه ثبت‌شده توسط مشتریان"
        icon={<MessageSquare className="w-4 h-4" />}
      />

      {/* Interactive Feedbacks Manager */}
      <FeedbacksManagerClient initialFeedbacks={formattedFeedbacks} />
    </div>
  );
}

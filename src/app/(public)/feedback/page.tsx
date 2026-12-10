/**
 * Public Feedback & Tracking Page (Phase 10.3)
 * Route: /feedback
 * Server component exporting SEO metadata and rendering FeedbackClient.
 */

import React from 'react';
import type { Metadata } from 'next';
import { FeedbackClient } from '@/components/public/feedback-client';
import { DEFAULT_OG_IMAGE_PATH, getSiteUrl, toAbsoluteUrl } from '@/lib/site-url';

const siteUrl = getSiteUrl();
const defaultOgImage = toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH, siteUrl);

export const metadata: Metadata = {
  title: 'انتقادات، پیشنهادات و پیگیری دیدگاه | عسل باباخُرم',
  description:
    'ارسال نظرات، پیشنهادات سازنده، انتقادات کیفی و پیگیری وضعیت رسیدگی به پیام‌ها با کد رهگیری اختصاصی در عسل باباخُرم',
  alternates: {
    canonical: `${siteUrl}/feedback`,
  },
  openGraph: {
    title: 'انتقادات، پیشنهادات و پیگیری دیدگاه | عسل باباخُرم',
    description:
      'ارسال مستقیم دیدگاه‌ها و پیگیری پاسخ مدیریت عسل باباخُرم با کد رهگیری اختصاصی',
    url: `${siteUrl}/feedback`,
    type: 'website',
    locale: 'fa_IR',
    siteName: 'عسل باباخُرم',
    images: [{ url: defaultOgImage, alt: 'عسل باباخُرم' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'انتقادات، پیشنهادات و پیگیری دیدگاه | عسل باباخُرم',
    description:
      'ارسال مستقیم دیدگاه‌ها و پیگیری پاسخ مدیریت عسل باباخُرم با کد رهگیری اختصاصی',
    images: [defaultOgImage],
  },
};

export default function FeedbackPage() {
  return <FeedbackClient />;
}

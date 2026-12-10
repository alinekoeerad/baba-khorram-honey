import type { Metadata } from 'next';
import { MagazineListingClient } from '@/components/public/magazine-listing-client';
import { getPublicMagazineArticles } from '@/server/services/magazine-service';
import { DEFAULT_OG_IMAGE_PATH, getSiteUrl, toAbsoluteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const siteUrl = getSiteUrl();
const defaultOgImage = toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH, siteUrl);

export const metadata: Metadata = {
  title: 'مجله علمی عسل و زنبورداری | عسل باباخُرم',
  description:
    'مقالات علمی و تخصصی درباره رویال ژل، گرده گل، بره‌موم، نان زنبور (پرگا)، فرآیند رس بستن یا شکرک زدن عسل، عسل سفید و طبع‌شناسی عسل‌ها.',
  alternates: {
    canonical: '/magazine',
  },
  openGraph: {
    title: 'مجله علمی عسل و زنبورداری | عسل باباخُرم',
    description:
      'مقالات علمی و تخصصی درباره رویال ژل، گرده گل، بره‌موم، نان زنبور (پرگا)، فرآیند رس بستن یا شکرک زدن عسل، عسل سفید و طبع‌شناسی عسل‌ها.',
    url: `${siteUrl}/magazine`,
    type: 'website',
    locale: 'fa_IR',
    siteName: 'عسل باباخُرم',
    images: [{ url: defaultOgImage, alt: 'مجله علمی عسل و زنبورداری باباخُرم' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'مجله علمی عسل و زنبورداری | عسل باباخُرم',
    description:
      'مقالات علمی و تخصصی درباره رویال ژل، گرده گل، بره‌موم، نان زنبور (پرگا)، فرآیند رس بستن یا شکرک زدن عسل، عسل سفید و طبع‌شناسی عسل‌ها.',
    images: [defaultOgImage],
  },
};

export default async function MagazinePage() {
  const articles = await getPublicMagazineArticles();
  return <MagazineListingClient initialArticles={articles} />;
}

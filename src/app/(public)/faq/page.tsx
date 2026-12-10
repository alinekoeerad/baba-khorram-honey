import type { Metadata } from 'next';
import { FaqDirectoryClient } from '@/components/public/faq-directory-client';
import { getPublicFaqItems } from '@/server/services/faq-service';
import { serializeJsonLd } from '@/lib/utils';
import { DEFAULT_OG_IMAGE_PATH, getSiteUrl, toAbsoluteUrl } from '@/lib/site-url';

export const revalidate = 3600;

const siteUrl = getSiteUrl();
const defaultOgImage = toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH, siteUrl);

export const metadata: Metadata = {
  title: 'سوالات متداول | عسل طبیعی باباخُرم',
  description:
    'پاسخ علمی به سوالات متداول درباره معیار تشخیص عسل اصل از تقلبی، طبع عسل‌ها، علت رقیق بودن عسل، تفاوت طعم در برداشت‌های مختلف و روش نگهداری.',
  alternates: {
    canonical: '/faq',
  },
  openGraph: {
    title: 'سوالات متداول | عسل طبیعی باباخُرم',
    description:
      'پاسخ علمی به سوالات متداول درباره معیار تشخیص عسل اصل از تقلبی، طبع عسل‌ها، علت رقیق بودن عسل، تفاوت طعم در برداشت‌های مختلف و روش نگهداری.',
    url: `${siteUrl}/faq`,
    type: 'website',
    locale: 'fa_IR',
    siteName: 'عسل باباخُرم',
    images: [{ url: defaultOgImage, alt: 'سوالات متداول عسل باباخُرم' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'سوالات متداول | عسل طبیعی باباخُرم',
    description:
      'پاسخ علمی به سوالات متداول درباره معیار تشخیص عسل اصل از تقلبی، طبع عسل‌ها، علت رقیق بودن عسل، تفاوت طعم در برداشت‌های مختلف و روش نگهداری.',
    images: [defaultOgImage],
  },
};

export default async function FaqPage() {
  const faqEntries = await getPublicFaqItems();

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqEntries.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.shortAnswer,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqSchema) }}
      />
      <FaqDirectoryClient initialEntries={faqEntries as any} />
    </>
  );
}

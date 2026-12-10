import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  Compass,
  Heart,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Container } from '@/components/ui/container';
import { WoodBackground } from '@/components/ui/wood-background';
import { PillButton } from '@/components/ui/pill-button';
import { getAboutPageContent } from '@/server/services/about-service';
import type { AboutIconKey } from '@/lib/about-content';
import { DEFAULT_OG_IMAGE_PATH, getSiteUrl, toAbsoluteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const ICON_MAP: Record<AboutIconKey, React.ComponentType<{ className?: string }>> = {
  ShieldCheck,
  Sparkles,
  BookOpen,
  Compass,
  Award,
  Heart,
};

export async function generateMetadata(): Promise<Metadata> {
  const content = await getAboutPageContent();
  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/about`;
  const title = content.seoTitle || 'درباره ما | عسل باباخُرم';
  const description =
    content.seoDescription ||
    'عسل باباخُرم؛ کیفیت، تنوع و آگاهی در انتخاب. یک دهه تجربه در عرضه عسل‌های آزمایش‌شده و فرآورده‌های زنبورعسل.';
  const ogImageUrl = toAbsoluteUrl(content.storeImageUrl || DEFAULT_OG_IMAGE_PATH, siteUrl);

  return {
    title,
    description,
    alternates: {
      canonical: '/about',
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: 'website',
      locale: 'fa_IR',
      siteName: 'عسل باباخُرم',
      images: [{ url: ogImageUrl, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function AboutPage() {
  const content = await getAboutPageContent();
  const storeImg = content.storeImageUrl || '/images/store-interior.jpg';

  return (
    <WoodBackground className="py-12 md:py-16">
      <Container className="max-w-4xl">
        <article className="bg-white border-t-4 border-[#D9A441] shadow-xl rounded-none p-6 sm:p-10 md:p-14 space-y-10 text-[#2B2017]">
          {/* Header */}
          <header className="space-y-5 border-b border-[#EFE9E0] pb-8 text-right">
            {content.badgeText && (
              <div className="inline-flex items-center gap-2 bg-[#FAF5EB] border border-[#E8DEC8] px-3.5 py-1.5 text-xs font-black text-[#B45309]">
                <Award className="w-4 h-4" />
                <span>{content.badgeText}</span>
              </div>
            )}

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#2B2017] leading-tight">
              {content.title}
            </h1>

            <div className="space-y-4 text-[#4A3F35] text-sm sm:text-base leading-8 font-medium">
              {content.introParagraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </header>

          {/* Store Showcase */}
          {content.showStoreImage && storeImg && (
            <figure className="border border-[#E8DEC8] bg-[#FAF5EB] shadow-sm rounded-none overflow-hidden">
              <div className="relative w-full aspect-[16/10] bg-[#EFE9E0]">
                <Image
                  src={storeImg}
                  alt={content.storeImageAlt || content.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 896px"
                  className="object-cover object-center"
                  unoptimized={storeImg.startsWith('/uploads/')}
                  priority
                />
              </div>
              {content.storeImageCaption && (
                <figcaption className="px-4 py-3 text-xs sm:text-sm font-bold text-[#5C5248] border-t border-[#E8DEC8] text-center">
                  {content.storeImageCaption}
                </figcaption>
              )}
            </figure>
          )}

          {/* Content Sections */}
          <div className="space-y-8">
            {content.sections.map((section) => {
              const Icon = ICON_MAP[section.icon] || Award;
              return (
                <section
                  key={section.id}
                  className="bg-[#FFFDF9] border border-[#EFE9E0] p-6 sm:p-8 space-y-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#FAF5EB] border border-[#E8DEC8] flex items-center justify-center shrink-0 text-[#B45309]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-[#2B2017]">
                      {section.title}
                    </h2>
                  </div>

                  <div className="space-y-3 text-[#4A3F35] text-sm sm:text-base leading-8 font-medium">
                    {section.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Bottom Actions */}
          <footer className="pt-4 border-t border-[#EFE9E0] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link href={content.ctaPrimary.href}>
                <PillButton variant="gold">{content.ctaPrimary.label}</PillButton>
              </Link>
              <Link href={content.ctaSecondary.href}>
                <PillButton variant="green">{content.ctaSecondary.label}</PillButton>
              </Link>
            </div>

            <Link
              href="/contact"
              className="inline-flex items-center gap-2 text-sm font-black text-[#B45309] hover:text-[#92400E] transition-colors"
            >
              <Phone className="w-4 h-4" />
              <span>{content.contactLinkText}</span>
            </Link>
          </footer>
        </article>
      </Container>
    </WoodBackground>
  );
}

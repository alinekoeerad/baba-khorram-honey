import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MagazineArticleView } from '@/components/public/magazine-article-view';
import { MAGAZINE_ARTICLES } from '@/content/magazine-articles';
import { getPublicMagazineArticleBySlug } from '@/server/services/magazine-service';
import { serializeJsonLd } from '@/lib/utils';
import { DEFAULT_OG_IMAGE_PATH, getSiteUrl, toAbsoluteUrl } from '@/lib/site-url';

export const revalidate = 3600;

export async function generateStaticParams() {
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    return [];
  }
  return MAGAZINE_ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublicMagazineArticleBySlug(slug);
  if (!article) {
    return { title: 'مقاله یافت نشد | مجله علمی باباخُرم' };
  }

  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/magazine/${article.slug}`;
  const title = article.seoTitle || `${article.shortTitle} | مجله علمی عسل باباخُرم`;
  const description = article.seoDescription || article.excerpt;
  const absoluteImageUrl = toAbsoluteUrl(article.imageUrl || DEFAULT_OG_IMAGE_PATH, siteUrl);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: article.title,
      description,
      url: canonicalUrl,
      type: 'article',
      locale: 'fa_IR',
      siteName: 'عسل باباخُرم',
      images: [{ url: absoluteImageUrl, alt: article.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description,
      images: [absoluteImageUrl],
    },
  };
}

export default async function MagazineArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getPublicMagazineArticleBySlug(slug);
  if (!article) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/magazine/${article.slug}`;
  const absoluteImageUrl = toAbsoluteUrl(article.imageUrl || DEFAULT_OG_IMAGE_PATH, siteUrl);

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.excerpt,
    image: absoluteImageUrl,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    author: {
      '@type': 'Organization',
      name: 'تحریریه علمی عسل باباخُرم',
      url: siteUrl,
    },
    publisher: {
      '@type': 'Organization',
      name: 'عسل باباخُرم',
      url: siteUrl,
      logo: {
        '@type': 'ImageObject',
        url: toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH, siteUrl),
      },
    },
    ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
    ...(article.updatedAt || article.publishedAt
      ? { dateModified: article.updatedAt || article.publishedAt }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleSchema) }}
      />
      <MagazineArticleView article={article} />
    </>
  );
}

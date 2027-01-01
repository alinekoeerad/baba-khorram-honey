import React from 'react';
import type { Metadata } from 'next';
import { getPublicProductBySlug } from '@/server/queries/products';
import { SettingsService } from '@/server/services/settings-service';
import { PriceInquiryClient } from '@/components/public/price-inquiry-client';

export const dynamic = 'force-dynamic';

interface PriceInquiryPageProps {
  searchParams: Promise<{
    product?: string;
    name?: string;
  }>;
}

export async function generateMetadata({ searchParams }: PriceInquiryPageProps): Promise<Metadata> {
  const { product: slug, name } = await searchParams;
  let productName = name || 'محصولات عسل باباخُرم';
  if (slug) {
    const { product } = await getPublicProductBySlug(slug).catch(() => ({ product: null }));
    if (product?.nameFa) {
      productName = product.nameFa;
    }
  }
  return {
    title: `استعلام قیمت ${productName} | عسل باباخُرم`,
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default async function PriceInquiryPage({ searchParams }: PriceInquiryPageProps) {
  const { product: slug, name } = await searchParams;

  const [productResult, channels] = await Promise.all([
    slug ? getPublicProductBySlug(slug).catch(() => ({ product: null })) : Promise.resolve({ product: null }),
    SettingsService.getChannels({ onlyActive: true }).catch(() => []),
  ]);

  const product = productResult?.product || null;
  const productName = product?.nameFa || name || 'عسل طبیعی باباخُرم';
  const baleChannel = (channels || []).find((ch) => ch.type === 'BALE');
  const baleUsername = baleChannel?.value || 'Babakhoram';

  return (
    <PriceInquiryClient
      productName={productName}
      productSlug={product?.slug || slug}
      baleUsername={baleUsername}
    />
  );
}

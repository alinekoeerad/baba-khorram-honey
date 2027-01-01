/**
 * Contact Page (Phase 10 Tasks 3-5)
 * URL: /contact
 *
 * Requirements:
 * - Address, working hours, active contact channels.
 * - Leaflet OSM map with self-hosted assets, lazy-loading, and fallback card.
 * - Route buttons below the map.
 * - Metadata and JSON-LD (LocalBusiness).
 * - No contact form, no messaging.
 */

import React from 'react';
import type { Metadata } from 'next';
import { getPublicSiteSettings } from '@/server/queries/settings';
import { SettingsService, DEFAULT_SETTINGS } from '@/server/services/settings-service';
import { buildChannelUrl } from '@/lib/contact-channels';
import { ContactView } from '@/components/public/contact-view';
import { serializeJsonLd } from '@/lib/utils';
import { DEFAULT_OG_IMAGE_PATH, getSiteUrl, toAbsoluteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/contact`;

  let siteNameFa = 'عسل باباخُرم';
  try {
    const settings = await getPublicSiteSettings();
    if (settings?.siteNameFa) {
      siteNameFa = settings.siteNameFa;
    }
  } catch {
    // Non-blocking fallback
  }

  const title = `تماس با ما | ${siteNameFa}`;
  const description = `راه‌های ارتباطی، نشانی دفتر مرکزی، ساعت کاری و نقشه موقعیت مکانی ${siteNameFa}`;
  const defaultOgImage = toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH, siteUrl);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: 'website',
      locale: 'fa_IR',
      siteName: siteNameFa,
      images: [{ url: defaultOgImage, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [defaultOgImage],
    },
  };
}

export default async function ContactPage() {
  const [settings, rawChannels] = await Promise.all([
    getPublicSiteSettings().catch(() => DEFAULT_SETTINGS),
    SettingsService.getChannels({ onlyActive: true }).catch(() => []),
  ]);

  const channels = (rawChannels || []).map((ch) => ({
    ...ch,
    url: buildChannelUrl(ch.type, ch.value),
  }));

  const siteUrl = getSiteUrl();

  const address =
    settings.address ||
    'استان البرز، کرج، جهانشهر، بلوار مولانا، کنار گذر لاله';
  const workingHours =
    settings.workingHours ||
    'همه‌روزه از ساعت ۹:۰۰ الی ۲۱:۰۰';
  const latitude = settings.latitude ?? 35.8339878;
  const longitude = settings.longitude ?? 50.9915841;
  const zoom = settings.mapZoom ?? 15;

  const phoneChannel = channels.find((c) => c.type === 'PHONE');

  // JSON-LD schema.org/LocalBusiness per Task 5
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: settings.siteNameFa || 'عسل باباخُرم',
    description: settings.tagline || settings.seoDescription || undefined,
    url: siteUrl,
    telephone: phoneChannel?.value || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: address,
      addressCountry: 'IR',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude,
      longitude,
    },
    openingHours: workingHours,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ContactView
        siteNameFa={settings.siteNameFa || 'عسل باباخُرم'}
        address={address}
        workingHours={workingHours}
        latitude={latitude}
        longitude={longitude}
        zoom={zoom}
        channels={channels}
      />
    </>
  );
}

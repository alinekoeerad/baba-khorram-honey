import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Script from 'next/script';
import './globals.css';
import { uiStringsFa } from '@/content/ui-strings.fa';
import { DEFAULT_OG_IMAGE_PATH, getSiteUrl } from '@/lib/site-url';

/**
 * Self-hosted Vazirmatn Variable Font
 * Sourced from official npm package 'vazirmatn' (v33.003, SIL OFL 1.1).
 * Weights 100 to 900, zero external requests at runtime.
 * Loaded with font-display swap and preload.
 * Single canonical copy located in public/fonts/Vazirmatn[wght].woff2.
 */
const vazirmatn = localFont({
  src: '../../public/fonts/Vazirmatn[wght].woff2',
  display: 'swap',
  variable: '--font-vazirmatn',
  weight: '100 900',
  preload: true,
});

const calligraphy = localFont({
  src: '../../public/fonts/Calligraphy.ttf',
  display: 'swap',
  variable: '--font-calligraphy',
  weight: '700',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: `${uiStringsFa.brand.name} | ${uiStringsFa.brand.tagline}`,
  description: uiStringsFa.brand.description,
  openGraph: {
    title: `${uiStringsFa.brand.name} | ${uiStringsFa.brand.tagline}`,
    description: uiStringsFa.brand.description,
    url: getSiteUrl(),
    siteName: uiStringsFa.brand.name,
    images: [
      {
        url: DEFAULT_OG_IMAGE_PATH,
        width: 512,
        height: 512,
        alt: uiStringsFa.brand.name,
      },
    ],
    locale: 'fa_IR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: `${uiStringsFa.brand.name} | ${uiStringsFa.brand.tagline}`,
    description: uiStringsFa.brand.description,
    images: [DEFAULT_OG_IMAGE_PATH],
  },
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    other: [
      { rel: 'android-chrome-192x192', url: '/android-chrome-192x192.png' },
      { rel: 'android-chrome-512x512', url: '/android-chrome-512x512.png' },
    ],
  },
  manifest: '/site.webmanifest',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const analyticsScriptUrl = process.env.NEXT_PUBLIC_ANALYTICS_SCRIPT_URL?.trim();
  const analyticsWebsiteId = process.env.NEXT_PUBLIC_ANALYTICS_WEBSITE_ID?.trim();
  const enableAnalytics = Boolean(
    analyticsScriptUrl &&
      analyticsWebsiteId &&
      analyticsScriptUrl.startsWith('https://')
  );

  return (
    <html lang="fa" dir="rtl" className={`${vazirmatn.variable} ${calligraphy.variable}`} data-scroll-behavior="smooth">
      <body className="min-h-screen bg-warm text-[#2B2017] font-sans font-medium antialiased selection:bg-honey/30">
        {children}
        {enableAnalytics && (
          <Script
            src={analyticsScriptUrl}
            data-website-id={analyticsWebsiteId}
            data-domain={analyticsWebsiteId}
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}

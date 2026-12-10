import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/require-admin';
import { getAboutPageContent } from '@/server/services/about-service';
import { AboutManagerClient } from '@/components/admin/about-manager-client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'مدیریت صفحه درباره ما | پنل مدیریت عسل باباخُرم',
  robots: { index: false, follow: false },
};

export default async function AdminAboutPage() {
  await requireAdmin({ allowRedirect: true });
  const initialContent = await getAboutPageContent();
  return <AboutManagerClient initialContent={initialContent} />;
}

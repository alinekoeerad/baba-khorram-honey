import React from 'react';
import { requireAdmin } from '@/server/auth/require-admin';
import { getAdminFaqItems } from '@/server/services/faq-service';
import { FaqForm } from '@/components/admin/faq-form';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'افزودن پرسش متداول | پنل مدیریت',
};

export default async function AdminNewFaqPage() {
  await requireAdmin({ allowRedirect: true });
  const faqs = await getAdminFaqItems();

  return <FaqForm defaultSortOrder={faqs.length} />;
}

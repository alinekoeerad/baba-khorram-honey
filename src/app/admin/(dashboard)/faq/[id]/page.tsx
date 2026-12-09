import React from 'react';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/auth/require-admin';
import { getAdminFaqItems, getFaqItemById } from '@/server/services/faq-service';
import { FaqForm } from '@/components/admin/faq-form';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'ویرایش پرسش متداول | پنل مدیریت',
};

export default async function AdminEditFaqPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin({ allowRedirect: true });
  const { id } = await params;

  let faq = await getFaqItemById(id);
  if (!faq) {
    const allFaqs = await getAdminFaqItems();
    faq = allFaqs.find((f: any) => f.id === id) || null;
  }

  if (!faq) {
    notFound();
  }

  return <FaqForm initialFaq={faq} isEdit />;
}

/**
 * Admin Orders Management Page
 * Path: /bk-portal/orders
 * Private management screen for reviewing and processing customer honey orders.
 */

import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { requireAdmin } from '@/server/auth/require-admin';
import { db, type OrderRecord } from '@/server/db/client';
import { OrdersManagerClient } from '@/components/admin/orders-manager-client';
import { AdminPageHeader } from '@/components/admin/admin-page-header';

export const dynamic = 'force-dynamic';

export default async function AdminOrdersPage() {
  await requireAdmin({ allowRedirect: true });

  const orders = await db.order.findMany({
    orderBy: { createdAt: 'desc' },
    take: 250,
  });

  const initialOrders = orders.map((order) => ({
    ...order,
    lines: Array.isArray(order.lines) ? (order.lines as OrderRecord['lines']) : [],
  }));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="مدیریت سفارشات عسل باباخُرم"
        description="بررسی، هماهنگی ارسال، پیگیری فاکتورها و تغییر وضعیت سفارش‌های ثبت‌شده مشتریان"
        icon={<ShoppingBag className="w-4 h-4" />}
      />

      {/* Interactive Orders Table & Manager */}
      <OrdersManagerClient initialOrders={initialOrders} />
    </div>
  );
}

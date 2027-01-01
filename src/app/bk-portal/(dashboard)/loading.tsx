import React from 'react';

export default function AdminDashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="در حال بارگذاری پنل مدیریت">
      {/* Page Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EFE9E0] pb-4">
        <div className="space-y-2">
          <div className="h-7 w-48 bg-[#EFE9E0]" />
          <div className="h-4 w-72 bg-[#EFE9E0]/60" />
        </div>
        <div className="h-10 w-32 bg-[#F59E0B]/20" />
      </div>

      {/* KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="bg-white border border-[#EFE9E0] p-5 space-y-3">
            <div className="h-4 w-24 bg-[#EFE9E0]/70" />
            <div className="h-8 w-16 bg-[#EFE9E0]" />
          </div>
        ))}
      </div>

      {/* Table / Main Card Skeleton */}
      <div className="bg-white border border-[#EFE9E0] p-6 space-y-4">
        <div className="h-10 w-full bg-[#EFE9E0]/50" />
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="h-12 w-full bg-[#EFE9E0]/30 border-t border-[#EFE9E0]/50" />
        ))}
      </div>
    </div>
  );
}

import React from 'react';

export default function PublicLoading() {
  return (
    <div className="min-h-[70vh] bg-[#FDFBF8] animate-pulse" aria-busy="true" aria-label="در حال بارگذاری">
      {/* Hero / Banner Skeleton */}
      <div className="w-full h-64 sm:h-80 lg:h-96 bg-[#EFE9E0]/70 border-b border-[#EFE9E0]" />

      {/* Content Grid Skeleton */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="space-y-3 max-w-md mx-auto text-center">
          <div className="h-4 w-28 bg-[#F59E0B]/20 mx-auto" />
          <div className="h-8 w-64 bg-[#EFE9E0] mx-auto" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-[#EFE9E0] p-4 space-y-4 shadow-xs"
            >
              <div className="aspect-[4/3] w-full bg-[#EFE9E0]/70" />
              <div className="h-5 w-3/4 bg-[#EFE9E0]" />
              <div className="h-4 w-1/2 bg-[#EFE9E0]/60" />
              <div className="h-9 w-28 rounded-full bg-[#F59E0B]/20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

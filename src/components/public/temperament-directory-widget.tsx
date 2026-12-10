'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Search } from 'lucide-react';
import { normalizeSearchText } from '@/lib/domain-utils';
import type { HoneyTemperamentItem } from '@/content/magazine-articles';

const TEMPERAMENT_FILTERS: {
  id: 'all' | HoneyTemperamentItem['group'];
  label: string;
}[] = [
  { id: 'all', label: 'همه (۲۹ مورد)' },
  { id: 'warm-dry', label: 'گرم و خشک' },
  { id: 'warm-moderate', label: 'گرم و معتدل' },
  { id: 'warm-wet', label: 'گرم و تر' },
  { id: 'cool', label: 'معتدل مایل به خنک' },
];

const GROUP_BADGE_CLASSES: Record<HoneyTemperamentItem['group'], string> = {
  'warm-dry': 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
  'warm-moderate': 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
  'warm-wet': 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
  cool: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]',
};

export function TemperamentDirectoryWidget({ items }: { items: HoneyTemperamentItem[] }) {
  const [groupFilter, setGroupFilter] = useState<'all' | HoneyTemperamentItem['group']>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    return items.filter((item) => {
      if (groupFilter !== 'all' && item.group !== groupFilter) return false;
      if (!q) return true;
      return normalizeSearchText(`${item.name} ${item.temperament} ${item.note || ''}`).includes(q);
    });
  }, [items, groupFilter, search]);

  return (
    <div className="space-y-4 pt-2">
      <div className="bg-[#FAF6EE] border border-[#EFE9E0] rounded-none p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#78716C] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="نام عسل یا طبع را جستجو کنید (مثلاً: کنار، آویشن، گرم و معتدل، سماق)..."
            className="w-full pr-10 pl-4 py-2 bg-white border border-[#D9A441]/40 rounded-none text-xs sm:text-sm font-bold text-[#2B2017] placeholder:text-[#78716C] focus:outline-none focus:border-[#D97706]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {TEMPERAMENT_FILTERS.map((f) => {
            const active = groupFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setGroupFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-black rounded-none border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#3F2A1D] text-white border-[#3F2A1D]'
                    : 'bg-white text-[#5C3A21] border-[#EFE9E0] hover:border-[#D9A441]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto border border-[#EFE9E0] rounded-none">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="bg-[#3F2A1D] text-white text-xs sm:text-sm font-black">
              <th className="py-3 px-4">نوع عسل / فرآورده</th>
              <th className="py-3 px-4">طبع در طب سنتی</th>
              <th className="py-3 px-4">مشاهده محصول</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE9E0] bg-white text-xs sm:text-sm">
            {filtered.map((item) => (
              <tr key={item.productSlug} className="hover:bg-[#FAF6EE]/70 transition-colors">
                <td className="py-3.5 px-4 font-black text-[#2B2017]">
                  <div>{item.name}</div>
                  {item.note && (
                    <p className="mt-1 text-[11px] sm:text-xs font-medium text-[#6B5A4D] leading-relaxed">
                      {item.note}
                    </p>
                  )}
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span
                    className={`inline-block px-2.5 py-1 border rounded-none text-xs font-black ${GROUP_BADGE_CLASSES[item.group]}`}
                  >
                    {item.temperament}
                  </span>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <Link
                    href={`/products/${item.productSlug}`}
                    className="inline-flex items-center gap-1 text-xs font-black text-[#B45309] hover:text-[#78350F] underline underline-offset-4"
                  >
                    مشاهده صفحه عسل
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

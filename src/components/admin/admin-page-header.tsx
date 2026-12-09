import React from 'react';

export const ADMIN_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#332115] hover:bg-[#4A301F] text-[#FBBF24] border border-[#332115] font-black text-xs rounded-none shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50';

export const ADMIN_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-[#F5EFE6] hover:bg-[#EAE0D2] border border-[#C5B49E] text-[#2B2017] font-bold text-xs rounded-none shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50';

export const ADMIN_CARD = 'bg-white border border-[#E6DCD0] rounded-none shadow-xs';

export const ADMIN_INPUT =
  'h-10 px-3 bg-[#FAF8F5] border border-[#D5C7B8] text-xs sm:text-sm text-[#2B2017] rounded-none focus:outline-none focus:border-[#D97706] focus:bg-white transition-colors';

export const ADMIN_TAB_CONTAINER =
  'bg-white border border-[#E6DCD0] p-1.5 flex items-center gap-1.5 overflow-x-auto rounded-none';

export const ADMIN_TAB_ACTIVE =
  'bg-[#332115] text-[#FBBF24] font-black shadow-xs';

export const ADMIN_TAB_INACTIVE =
  'bg-[#FAF7F2] text-[#3F2A1D] border border-transparent hover:border-[#D5C7B8] hover:bg-[#F2EAE0] font-bold';

export const ADMIN_ROW_BTN_NEUTRAL =
  'inline-flex items-center justify-center whitespace-nowrap shrink-0 px-3 py-1.5 min-w-max text-xs font-bold bg-[#F5EFE6] hover:bg-[#EAE0D2] text-[#2B2017] border border-[#C5B49E] rounded-none transition-colors cursor-pointer disabled:opacity-40';

export const ADMIN_ROW_BTN_EDIT =
  'inline-flex items-center justify-center whitespace-nowrap shrink-0 px-3 py-1.5 min-w-max text-xs font-bold bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] border border-[#F59E0B] rounded-none transition-colors cursor-pointer disabled:opacity-40';

export const ADMIN_ROW_BTN_DANGER =
  'inline-flex items-center justify-center whitespace-nowrap shrink-0 px-3 py-1.5 min-w-max text-xs font-bold bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#9E3556] border border-[#F5B5C5] rounded-none transition-colors cursor-pointer disabled:opacity-40';

export const ADMIN_TABLE_HEAD_ROW =
  'border-b border-[#E6DCD0] text-[#5C5248] bg-[#FAF8F5] text-xs font-bold';

export const ADMIN_TABLE_BODY = 'divide-y divide-[#EFE9E0]';

export const ADMIN_TABLE_ROW = 'hover:bg-[#FFFBEB]/60 transition-colors cursor-pointer';

export interface AdminPageHeaderProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}

export function AdminPageHeader({ title, description, icon, actions }: AdminPageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#E6DCD0]">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-black text-[#2B2017] tracking-tight flex items-center gap-2.5">
          {icon ? (
            <span className="w-9 h-9 bg-[#332115] text-[#FBBF24] flex items-center justify-center shrink-0 rounded-none">
              {icon}
            </span>
          ) : null}
          <span>{title}</span>
        </h1>
        {description ? (
          <p className="text-xs sm:text-sm text-[#5C5248] font-medium mt-1.5">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto justify-end shrink-0">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

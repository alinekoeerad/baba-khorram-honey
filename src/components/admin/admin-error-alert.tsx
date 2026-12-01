'use client';

import React, { useState, useCallback } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, X } from 'lucide-react';

export interface AdminErrorState {
  message: string;
  errorCode?: string;
  fieldErrors?: Record<string, string[]>;
  technicalDetails?: string;
}

/**
 * Shared hook for uniform error state management across admin forms and actions.
 */
export function useAdminError() {
  const [error, setError] = useState<AdminErrorState | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const setErrorFromResult = useCallback(
    (
      result: {
        error?: string;
        errorCode?: string;
        fieldErrors?: Record<string, string[]>;
        technicalDetails?: string;
      },
      fallbackMessage = 'خطا در انجام عملیات. لطفاً مجدداً تلاش نمایید.'
    ) => {
      setError({
        message: result?.error || fallbackMessage,
        errorCode: result?.errorCode,
        fieldErrors: result?.fieldErrors,
        technicalDetails: result?.technicalDetails,
      });
    },
    []
  );

  const setErrorFromException = useCallback(
    (
      err: unknown,
      fallbackMessage = 'خطا در برقراری ارتباط با سرور.'
    ) => {
      const msg = err instanceof Error ? err.message : undefined;
      const isRaw =
        msg &&
        (msg.toLowerCase().includes('prisma') ||
          msg.toLowerCase().includes('invocation') ||
          msg.toLowerCase().includes('select '));

      setError({
        message: msg && !isRaw ? msg : fallbackMessage,
        technicalDetails: msg && isRaw ? msg : undefined,
      });
    },
    []
  );

  return {
    error,
    setError,
    clearError,
    setErrorFromResult,
    setErrorFromException,
  };
}

export interface AdminErrorAlertProps {
  error: AdminErrorState | string | null | undefined;
  onDismiss?: () => void;
  className?: string;
}

/**
 * Unified, overflow-safe Admin Error Alert component.
 * - Handles long/unspaced technical text via `min-w-0 max-w-full break-words [overflow-wrap:anywhere]`.
 * - Hides raw Prisma/technical details behind a collapsible toggle.
 */
export function AdminErrorAlert({ error, onDismiss, className = '' }: AdminErrorAlertProps) {
  const [showDetails, setShowDetails] = useState(false);

  if (!error) return null;

  const normalized: AdminErrorState =
    typeof error === 'string' ? { message: error } : error;

  const fieldErrorEntries = normalized.fieldErrors
    ? Object.entries(normalized.fieldErrors).filter(([, msgs]) => Array.isArray(msgs) && msgs.length > 0)
    : [];

  return (
    <div
      role="alert"
      className={`w-full max-w-full min-w-0 overflow-hidden p-4 bg-[#FEF2F2] border-s-4 border-[#9E3556] text-[#9E3556] rounded-none shadow-xs text-right ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0 max-w-full">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#9E3556]" />
        <div className="flex-1 min-w-0 max-w-full space-y-2">
          <p className="text-xs sm:text-sm font-bold leading-relaxed break-words [overflow-wrap:anywhere]">
            {normalized.message}
          </p>

          {fieldErrorEntries.length > 0 && (
            <ul className="text-xs space-y-1 list-disc list-inside text-[#7F1D1D] break-words [overflow-wrap:anywhere]">
              {fieldErrorEntries.map(([field, msgs]) => (
                <li key={field} className="break-words [overflow-wrap:anywhere]">
                  <span className="font-mono font-bold" dir="ltr">{field}:</span>{' '}
                  {msgs.join('، ')}
                </li>
              ))}
            </ul>
          )}

          {normalized.technicalDetails && (
            <div className="pt-1 min-w-0 max-w-full">
              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#7F1D1D] hover:text-[#9E3556] underline underline-offset-4 cursor-pointer"
              >
                {showDetails ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>بستن جزئیات فنی</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>مشاهده جزئیات فنی{normalized.errorCode ? ` (${normalized.errorCode})` : ''}</span>
                  </>
                )}
              </button>

              {showDetails && (
                <pre
                  dir="ltr"
                  className="mt-2 p-2.5 bg-white/85 border border-[#9E3556]/25 text-[11px] font-mono text-[#44403C] max-h-60 overflow-y-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-w-full text-left"
                >
                  {normalized.technicalDetails}
                </pre>
              )}
            </div>
          )}
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="بستن خطا"
            className="opacity-70 hover:opacity-100 transition-opacity p-0.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

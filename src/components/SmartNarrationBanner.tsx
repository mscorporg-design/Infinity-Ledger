import { AlertCircle, Check, Loader2, Wand2, X } from 'lucide-react';
import type { NarrationSuggestion } from '../types/ledger';

interface SmartNarrationBannerProps {
  loadingRowId: string | null;
  suggestion: NarrationSuggestion | null;
  error: string | null;
  onApply: (rowId: string, narration: string) => void;
  onDismiss: () => void;
}

export function SmartNarrationBanner({
  loadingRowId,
  suggestion,
  error,
  onApply,
  onDismiss,
}: SmartNarrationBannerProps) {
  if (!loadingRowId && !suggestion && !error) {
    return null;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="no-print mb-4 flex items-center justify-between gap-3 rounded-[20px] border border-[#F3BEB6] bg-[#FDF0ED] px-4 py-3 text-xs text-[#8E2A1E] dark:border-[#7B3B3E] dark:bg-[#3A1E22] dark:text-[#FBC4BD]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-medium">{error}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="rounded-full p-1 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (loadingRowId && !suggestion) {
    return (
      <div className="no-print mb-4 flex items-center gap-2.5 rounded-[20px] border border-[#E5DDF5] bg-[#F5F1FC] px-4 py-3 text-xs font-medium text-[#4A3B7A] dark:border-white/12 dark:bg-[#241E34] dark:text-[#CFC5ED]">
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        <span>Analyzing historical ledger patterns for narration suggestion...</span>
      </div>
    );
  }

  if (!suggestion) return null;

  const uniqueOptions = Array.from(
    new Set([suggestion.suggestedNarration, ...suggestion.alternatives].filter(Boolean))
  );

  return (
    <div className="no-print card-elevated mb-4 rounded-[22px] border border-[#E9DDF5] bg-gradient-to-r from-[#FFF7F0] via-[#FFFFFF] to-[#F5F1FC] px-4 py-3.5 dark:border-white/12 dark:from-[#261D1C] dark:via-[#1B1724] dark:to-[#221C32]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FDF2E9] text-[#D9722E] dark:bg-[#32231E] dark:text-[#F6A463]">
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-bold text-[#2E202B] dark:text-[#F6F1FA]">
                {suggestion.autoApplied
                  ? `Auto-filled Row${suggestion.serialNo ? ` #${suggestion.serialNo}` : ''}`
                  : `Smart Suggestion${suggestion.serialNo ? ` for Row #${suggestion.serialNo}` : ''}`}
              </span>
              <span className="text-[#8A7C84] dark:text-[#A99CB5]">·</span>
              <span className="text-[#6C5E66] dark:text-[#C4B8CF]">
                {suggestion.reason || 'Matched from historical ledger patterns'}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              {uniqueOptions.map((option, idx) => {
                const isPrimary = idx === 0;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => onApply(suggestion.rowId, option)}
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      isPrimary
                        ? 'bg-[#EE8942] text-white hover:bg-[#DF7932] dark:text-[#161018]'
                        : 'border border-[#E5DCD4] bg-white text-[#2E202B] hover:bg-[#FAF6F2] dark:border-white/12 dark:bg-[#221C2D] dark:text-[#F6F1FA] dark:hover:bg-[#2B2338]'
                    }`}
                  >
                    {isPrimary && <Check className="h-3 w-3" aria-hidden="true" />}
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss suggestion"
          className="rounded-full p-1.5 text-[#8A7C84] hover:bg-black/5 hover:text-[#2E202B] dark:text-[#A99CB5] dark:hover:bg-white/10 dark:hover:text-white cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

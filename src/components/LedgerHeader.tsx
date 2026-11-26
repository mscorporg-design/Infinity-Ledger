import { BookmarkPlus, Check, FileDown, Printer, Share2 } from 'lucide-react';
import { useState } from 'react';
import { formatHeaderDate, formatStatementDate } from '../utils/ledgerFormat';

interface LedgerHeaderProps {
  fromDate: string;
  toDate: string;
  onSaveStatement?: () => void;
  onShareLedger?: () => Promise<boolean> | void;
  onPrint?: () => void;
}

export function LedgerHeader({
  fromDate,
  toDate,
  onSaveStatement,
  onShareLedger,
  onPrint,
}: LedgerHeaderProps) {
  const [shareCopied, setShareCopied] = useState(false);

  const handleDownloadPdf = () => {
    window.print();
  };

  return (
    <div className="mb-3.5 flex flex-col gap-2.5 px-0.5 sm:flex-row sm:items-end sm:justify-between">
      <div className="no-print min-w-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Statement Sheet
          </div>
          <div className="text-right text-[11px] font-bold tabular-nums text-slate-700 dark:text-slate-300 sm:hidden">
            {fromDate ? formatStatementDate(fromDate) : 'Start'} —{' '}
            {toDate ? formatStatementDate(toDate) : 'Present'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {onSaveStatement && (
            <button
              type="button"
              onClick={onSaveStatement}
              className="inline-flex min-h-[36px] sm:min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-800 transition-colors hover:bg-blue-50 hover:border-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookmarkPlus className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <span>Save</span>
            </button>
          )}

          {onShareLedger && (
            <button
              type="button"
              onClick={async () => {
                await onShareLedger();
                setShareCopied(true);
                window.setTimeout(() => setShareCopied(false), 2000);
              }}
              title="Copy shareable workspace & ledger link for team members"
              className="inline-flex min-h-[36px] sm:min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-800 transition-colors hover:bg-emerald-50 hover:border-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16a34a] focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {shareCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#16a34a]" aria-hidden="true" />
                  <span className="text-[#16a34a] dark:text-[#4ade80]">Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <span>Share</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => (onPrint ? onPrint() : window.print())}
            aria-label="Print Statement"
            title="Open Print & Export Options"
            className="inline-flex min-h-[36px] sm:min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-800 transition-colors hover:bg-slate-100 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 shrink-0 text-slate-700 dark:text-slate-300" aria-hidden="true" />
            <span>Print Statement</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            aria-label="Download PDF"
            title="Print or Save Current Statement as Styled A4 PDF"
            className="inline-flex min-h-[36px] sm:min-h-[34px] items-center gap-1.5 rounded-xl bg-[#16a34a] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#15803d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16a34a] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Download PDF</span>
          </button>
        </div>

        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          <span className="hidden md:inline">Click any cell to edit · Enter moves down · Tab moves across columns</span>
          <span className="md:hidden">Tap any field to edit · Fits your screen cleanly</span>
        </p>
      </div>

      <div className="hidden sm:block ml-auto text-right font-display text-[13px] font-bold leading-[1.35] text-slate-900 dark:text-white print:block print:font-statement-serif print:text-[14px] print:text-black">
        <div>{fromDate ? formatHeaderDate(fromDate) : 'Start'}</div>
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 print:text-[13px] print:font-bold print:text-black">
          To
        </div>
        <div>{toDate ? formatHeaderDate(toDate) : 'Present'}</div>
      </div>
    </div>
  );
}

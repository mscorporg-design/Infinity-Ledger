import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useMemo } from 'react';
import { getCurrencySymbol } from '../data/currenciesAndTaxes';
import type { LedgerEntry, NumberFormatMode } from '../types/ledger';
import { formatAccountingNumber, parseAmount } from '../utils/ledgerFormat';
import { CashflowWaveSvgIcon } from './FinanceSvgIcons';

interface QuickSummaryCardProps {
  entries: LedgerEntry[];
  numberFormat: NumberFormatMode;
  baseCurrency?: string;
}

export function QuickSummaryCard({
  entries,
  numberFormat,
  baseCurrency = 'PKR',
}: QuickSummaryCardProps) {
  const sym = getCurrencySymbol(baseCurrency);
  const { monthLabel, totalDebit, totalCredit, entryCount } = useMemo(() => {
    const now = new Date();
    const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    const currentYearMonth = localNow.toISOString().slice(0, 7);
    const label = now.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    let debit = 0;
    let credit = 0;
    let count = 0;

    for (const entry of entries) {
      if (entry.date && entry.date.startsWith(currentYearMonth)) {
        debit += parseAmount(entry.debit);
        credit += parseAmount(entry.credit);
        count += 1;
      }
    }

    return {
      monthLabel: label,
      totalDebit: debit,
      totalCredit: credit,
      entryCount: count,
    };
  }, [entries]);

  return (
    <section
      aria-label="Quick summary for current month"
      className="no-print card-elevated mb-4 rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CashflowWaveSvgIcon className="h-5 w-5 shrink-0" />
            <h2 className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
              Quick Summary
            </h2>
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{monthLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {entryCount === 0
                ? 'No entries this month'
                : `${entryCount} ${entryCount === 1 ? 'entry' : 'entries'}`}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800 sm:flex sm:items-center sm:gap-0">
          <div className="pr-4 sm:px-5">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>You Gave (Debit)</span>
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums tracking-tight text-red-600 dark:text-red-400 sm:text-base">
              {sym}{' '}
              {formatAccountingNumber(totalDebit, numberFormat, {
                useParentheses: false,
                zeroAsDash: false,
              })}
            </div>
          </div>

          <div className="pl-4 sm:pl-5">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>You Got (Credit)</span>
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums tracking-tight text-emerald-700 dark:text-emerald-400 sm:text-base">
              {sym}{' '}
              {formatAccountingNumber(totalCredit, numberFormat, {
                useParentheses: false,
                zeroAsDash: false,
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

import { ArrowDownLeft, ArrowRight, ArrowUpRight, Plus, Printer } from 'lucide-react';
import { getCurrencySymbol } from '../data/currenciesAndTaxes';
import type { NumberFormatMode } from '../types/ledger';
import { formatAccountingNumber, formatStatementDate } from '../utils/ledgerFormat';

interface OverviewDeckProps {
  fromDate: string;
  toDate: string;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  entryCount: number;
  numberFormat: NumberFormatMode;
  baseCurrency?: string;
  readOnly?: boolean;
  onAddRow: () => void;
  onPrint: () => void;
}

export function OverviewDeck({
  fromDate,
  toDate,
  openingBalance,
  totalDebit,
  totalCredit,
  closingBalance,
  entryCount,
  numberFormat,
  baseCurrency = 'PKR',
  readOnly = false,
  onAddRow,
  onPrint,
}: OverviewDeckProps) {
  const sym = getCurrencySymbol(baseCurrency);
  const totalVolume = totalDebit + totalCredit;
  const debitShare = totalVolume > 0 ? Math.round((totalDebit / totalVolume) * 100) : 50;
  const creditShare = totalVolume > 0 ? 100 - debitShare : 50;

  const balanceLabel =
    closingBalance > 0
      ? 'Receivable (You Will Get)'
      : closingBalance < 0
      ? 'Payable / Advance (You Will Give)'
      : 'Settled Balance';

  const periodText = `${fromDate ? formatStatementDate(fromDate) : 'Start'} — ${
    toDate ? formatStatementDate(toDate) : 'Present'
  }`;

  return (
    <section
      aria-label="Ledger overview"
      className="no-print mb-4 grid grid-cols-1 gap-3.5 sm:mb-5 sm:gap-4 lg:grid-cols-12"
    >
      {/* Hero Fintech Deep Blue Card */}
      <div className="surface-fintech-navy relative min-w-0 overflow-hidden rounded-3xl p-5 text-white shadow-lg lg:col-span-5">
        <div className="relative z-10 flex h-full flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-blue-100/90">
                {periodText} · {balanceLabel}
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold tracking-tight tabular-nums sm:text-3xl lg:text-4xl">
                {sym}{' '}
                {formatAccountingNumber(closingBalance, numberFormat, {
                  useParentheses: true,
                  zeroAsDash: false,
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={readOnly}
              onClick={onAddRow}
              title={readOnly ? 'View-only access' : 'Add new transaction'}
              aria-label="Add new transaction"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#0B2545] shadow-md transition-transform hover:scale-105 active:scale-95 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="text-xs font-medium text-blue-100/90">
              Opening: {sym}{' '}
              <span className="font-mono font-semibold tabular-nums">
                {formatAccountingNumber(openingBalance, numberFormat, {
                  useParentheses: true,
                  zeroAsDash: false,
                })}
              </span>
            </div>

            <button
              type="button"
              disabled={readOnly}
              onClick={onAddRow}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/25 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              Add Transaction
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Cashflow Split Card */}
      <div className="card-elevated relative min-w-0 overflow-hidden rounded-3xl p-4 sm:p-5 lg:col-span-4">
        <div className="flex h-full items-center gap-4 sm:gap-5">
          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
            <svg viewBox="0 0 120 120" className="h-24 w-24 -rotate-90" aria-hidden="true">
              <circle
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke="#E2E8F0"
                className="dark:stroke-slate-800"
                strokeWidth="16"
              />
              <circle
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke="#DC2626"
                strokeWidth="16"
                strokeDasharray={`${(debitShare / 100) * 264} 264`}
                strokeDashoffset="0"
              />
              <circle
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke="#16A34A"
                strokeWidth="16"
                strokeDasharray={`${(creditShare / 100) * 264} 264`}
                strokeDashoffset={`-${(debitShare / 100) * 264}`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                {creditShare}%
              </span>
              <span className="text-[9px] font-semibold text-slate-400">Got</span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-2 sm:space-y-2.5">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Statement at a glance
              </div>
              <div className="truncate font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                {debitShare >= creditShare ? 'Debit / Sales Heavy' : 'Collection Heavy'}
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  You Gave ({debitShare}%)
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatAccountingNumber(totalDebit, numberFormat)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                  <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  You Got ({creditShare}%)
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatAccountingNumber(totalCredit, numberFormat)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dual Split Mini Metric Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-3">
        <div className="card-elevated flex min-w-0 flex-col justify-between rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Entries
            </span>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="my-2 text-center font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {entryCount}
          </div>
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
            <span>Active rows</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onPrint}
          className="card-elevated group flex min-w-0 flex-col justify-between rounded-3xl p-4 text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              PDF Export
            </span>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 transition-colors group-hover:bg-blue-700 group-hover:text-white dark:bg-blue-950/60 dark:text-blue-400">
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="my-2 text-center font-display text-base font-bold leading-tight text-slate-900 dark:text-white sm:text-lg">
            Print Ready
          </div>
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Boxed A4</span>
            <span className="h-2 w-2 rounded-full bg-blue-700" aria-hidden="true" />
          </div>
        </button>
      </div>
    </section>
  );
}

import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Landmark, Wallet } from 'lucide-react';
import { useMemo } from 'react';
import { getCurrencySymbol } from '../../data/currenciesAndTaxes';
import { findPakistanBank, type PakistanBank } from '../../data/pakistanBanks';
import type { ExpenseDoc, LedgerDocument, NumberFormatMode } from '../../types/ledger';
import { formatAccountingNumber, formatStatementDate, parseAmount } from '../../utils/ledgerFormat';
import { BankBadgeIcon } from '../BankPickerDropdown';

interface CashbookModuleProps {
  ledgers: LedgerDocument[];
  expenses: ExpenseDoc[];
  baseCurrency: string;
  numberFormat: NumberFormatMode;
  readOnly: boolean;
  onBackHome: () => void;
  onOpenAddEntry: (kind: 'debit' | 'credit') => void;
  onPreviewReceipt: (imageSrc: string, title: string) => void;
}

export function CashbookModule({
  ledgers,
  expenses,
  baseCurrency,
  numberFormat,
  readOnly,
  onBackHome,
  onOpenAddEntry,
  onPreviewReceipt,
}: CashbookModuleProps) {
  const sym = getCurrencySymbol(baseCurrency);

  const { cashIn, cashOut, netBalance, bankBreakdown, timeline } = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    const banksMap = new Map<
      string,
      { bank: PakistanBank | null; label: string; inflows: number; outflows: number; count: number }
    >();

    const items: Array<{
      id: string;
      date: string;
      title: string;
      party: string;
      bank: PakistanBank | undefined;
      branch?: string;
      inAmount: number;
      outAmount: number;
      receiptImage?: string;
    }> = [];

    for (const l of ledgers) {
      for (const e of l.entries) {
        const c = parseAmount(e.credit);
        const d = parseAmount(e.debit);
        totalIn += c;
        totalOut += d;
        const bank =
          findPakistanBank(e.bankCode) ??
          findPakistanBank(e.remark.split('\n')[0]);

        const bankKey = bank ? bank.code : 'CASH';
        const curr = banksMap.get(bankKey) ?? {
          bank: bank ?? null,
          label: bank ? bank.name : 'Cash in Hand / General',
          inflows: 0,
          outflows: 0,
          count: 0,
        };
        curr.inflows += c;
        curr.outflows += d;
        curr.count += 1;
        banksMap.set(bankKey, curr);

        items.push({
          id: `${l.id}-${e.id}`,
          date: e.date,
          title: e.narration || 'Transaction',
          party: l.company,
          bank,
          branch: e.branchDetail,
          inAmount: c,
          outAmount: d,
          receiptImage: e.receiptImage,
        });
      }
    }

    for (const exp of expenses) {
      totalOut += exp.amount;
      items.push({
        id: `exp-${exp.id}`,
        date: exp.date,
        title: `${exp.category}${exp.vendor ? ` — ${exp.vendor}` : ''}`,
        party: exp.paymentMethod || 'Cash Expense',
        bank: undefined,
        inAmount: 0,
        outAmount: exp.amount,
        receiptImage: exp.receiptImage,
      });
    }

    items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const banks = Array.from(banksMap.values()).sort((a, b) => b.count - a.count);

    return {
      cashIn: totalIn,
      cashOut: totalOut,
      netBalance: totalIn - totalOut,
      bankBreakdown: banks,
      timeline: items.slice(0, 40),
    };
  }, [ledgers, expenses]);

  return (
    <div className="no-print space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </button>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Cashbook &amp; Bank Balances
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Daily Cash-In, Cash-Out &amp; Pakistan Bank Accounts
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenAddEntry('credit')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <ArrowDownLeft className="h-4 w-4" />
              Cash In
            </button>
            <button
              type="button"
              onClick={() => onOpenAddEntry('debit')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
            >
              <ArrowUpRight className="h-4 w-4" />
              Cash Out
            </button>
          </div>
        )}
      </div>

      {/* Summary Banner */}
      <div className="surface-fintech-navy grid grid-cols-1 gap-3 rounded-3xl p-5 text-white shadow-lg sm:grid-cols-3">
        <div className="rounded-2xl bg-slate-950/35 p-4">
          <div className="text-xs font-semibold text-emerald-300">Total Cash / Bank In</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {sym} {formatAccountingNumber(cashIn, numberFormat, { zeroAsDash: false })}
          </div>
        </div>
        <div className="rounded-2xl bg-slate-950/35 p-4">
          <div className="text-xs font-semibold text-red-300">Total Cash / Bank Out</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {sym} {formatAccountingNumber(cashOut, numberFormat, { zeroAsDash: false })}
          </div>
        </div>
        <div className="rounded-2xl bg-white/15 p-4">
          <div className="text-xs font-semibold text-blue-100">Net Cashbook Balance</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {sym}{' '}
            {formatAccountingNumber(netBalance, numberFormat, {
              useParentheses: true,
              zeroAsDash: false,
            })}
          </div>
        </div>
      </div>

      {/* Bank-Wise Balances */}
      <section className="space-y-2.5">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
          <Landmark className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          <span>Account &amp; Bank Breakdown</span>
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {bankBreakdown.map((item) => {
            const net = item.inflows - item.outflows;
            return (
              <div key={item.label} className="card-elevated rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2.5">
                  {item.bank ? (
                    <BankBadgeIcon bank={item.bank} />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                      <Wallet className="h-4 w-4" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-500">{item.count} entries</div>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                  <span className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                    +{formatAccountingNumber(item.inflows, numberFormat)}
                  </span>
                  <span className="text-red-600 dark:text-red-400 font-mono tabular-nums">
                    -{formatAccountingNumber(item.outflows, numberFormat)}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {sym} {formatAccountingNumber(net, numberFormat, { useParentheses: true })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Cashbook Timeline */}
      <section className="card-elevated rounded-3xl p-5">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
          Daily Cashbook Register
        </h3>
        {timeline.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No cashbook transactions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {timeline.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  {row.bank ? (
                    <BankBadgeIcon bank={row.bank} size="sm" />
                  ) : (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Wallet className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {row.title}
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {row.date ? formatStatementDate(row.date) : 'No date'} · {row.party}
                      {row.branch ? ` · ${row.branch}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {row.receiptImage && (
                    <button
                      type="button"
                      onClick={() => onPreviewReceipt(row.receiptImage!, row.title)}
                      className="h-7 w-7 overflow-hidden rounded-lg border border-blue-200 dark:border-blue-800 cursor-pointer"
                    >
                      <img src={row.receiptImage} alt="Receipt" className="h-full w-full object-cover" />
                    </button>
                  )}
                  {row.inAmount > 0 && (
                    <span className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      +{sym} {row.inAmount.toLocaleString('en-US')}
                    </span>
                  )}
                  {row.outAmount > 0 && (
                    <span className="font-mono text-xs font-bold tabular-nums text-red-600 dark:text-red-400">
                      -{sym} {row.outAmount.toLocaleString('en-US')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

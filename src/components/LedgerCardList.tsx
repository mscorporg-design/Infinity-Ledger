import {
  ArrowDownLeft,
  ArrowUpRight,
  Landmark,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  Wand2,
} from 'lucide-react';
import { getCurrencySymbol } from '../data/currenciesAndTaxes';
import { PAKISTAN_BANKS, findPakistanBank } from '../data/pakistanBanks';
import type { ComputedLedgerRow, LedgerEntry, NumberFormatMode } from '../types/ledger';
import { formatAccountingNumber, formatStatementDate } from '../utils/ledgerFormat';
import { BankBadgeIcon } from './BankPickerDropdown';

interface LedgerCardListProps {
  fromDate: string;
  openingBalance: number;
  openingRemark: string;
  showOpeningRow: boolean;
  numberFormat: NumberFormatMode;
  baseCurrency?: string;
  rows: ComputedLedgerRow[];
  unfilteredRowCount?: number;
  hasActiveFilters?: boolean;
  loadingAiRowId: string | null;
  onOpeningBalanceChange: (val: number) => void;
  onOpeningRemarkChange: (val: string) => void;
  onUpdateEntry: (id: string, key: keyof LedgerEntry, value: string) => void;
  onDeleteEntry: (id: string) => void;
  onAddRow: () => void;
  onClearFilters?: () => void;
  onRequestAiSuggest: (entryId: string, serialNo: number) => void;
  onPreviewReceipt?: (imageSrc: string, title: string) => void;
}

export function LedgerCardList({
  fromDate,
  openingBalance,
  openingRemark,
  showOpeningRow,
  numberFormat,
  baseCurrency = 'PKR',
  rows,
  unfilteredRowCount,
  hasActiveFilters = false,
  loadingAiRowId,
  onOpeningBalanceChange,
  onOpeningRemarkChange,
  onUpdateEntry,
  onDeleteEntry,
  onAddRow,
  onClearFilters,
  onRequestAiSuggest,
  onPreviewReceipt,
}: LedgerCardListProps) {
  const sym = getCurrencySymbol(baseCurrency);

  return (
    <div className="no-print space-y-4">
      {showOpeningRow && (
        <div className="card-elevated rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              S.No #1 · {fromDate ? formatStatementDate(fromDate) : 'Start'}
            </div>
            <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              Bal: {sym}{' '}
              {formatAccountingNumber(openingBalance, numberFormat, {
                useParentheses: true,
                zeroAsDash: true,
              })}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Entry
              </div>
              <div className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                OPENING BALANCE
              </div>
            </div>
            <div>
              <label
                htmlFor="card-opening-bal"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Opening Amount ({sym})
              </label>
              <input
                id="card-opening-bal"
                type="number"
                step="any"
                value={openingBalance === 0 ? '' : openingBalance}
                placeholder="0"
                onChange={(e) =>
                  onOpeningBalanceChange(
                    e.target.value === '' ? 0 : Number(e.target.value)
                  )
                }
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="card-opening-remark"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Remark
              </label>
              <input
                id="card-opening-remark"
                type="text"
                value={openingRemark}
                onChange={(e) => onOpeningRemarkChange(e.target.value)}
                placeholder="Optional note"
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="card-elevated rounded-2xl p-10 text-center">
          <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {hasActiveFilters && (unfilteredRowCount ?? 0) > 0
              ? 'No entries match your active filters'
              : 'No transactions in this range'}
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {hasActiveFilters && (unfilteredRowCount ?? 0) > 0
              ? 'Clear or adjust your Date Range, Category, or Amount filters.'
              : 'Add a new You Gave (Debit) or You Got (Credit) entry to build your statement.'}
          </p>
          {hasActiveFilters && onClearFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Clear Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddRow}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add First Transaction
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {rows.map(({ entry, serialNo, debitNum, creditNum, runningBalance }) => {
            const isCredit = creditNum > 0 && debitNum === 0;
            const bankObj =
              findPakistanBank(entry.bankCode) ??
              findPakistanBank(entry.remark.split('\n')[0]);

            return (
              <article
                key={entry.id}
                data-row-id={entry.id}
                data-view-kind="cards"
                className="card-elevated min-w-0 overflow-hidden flex flex-col justify-between rounded-2xl p-5 transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <span>#{serialNo}</span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.date ? formatStatementDate(entry.date) : 'No date'}</span>
                      {entry.invNo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Inv {entry.invNo}</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {entry.receiptImage && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewReceipt?.(
                              entry.receiptImage!,
                              entry.narration || `Receipt #${serialNo}`
                            )
                          }
                          title="View attached receipt"
                          aria-label={`View receipt for row ${serialNo}`}
                          className="group flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-blue-200 bg-blue-50 hover:border-blue-500 dark:border-blue-800 dark:bg-blue-950/60 cursor-pointer"
                        >
                          <img
                            src={entry.receiptImage}
                            alt="Receipt thumbnail"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      )}

                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          isCredit
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                        {isCredit ? 'You Got' : 'You Gave'}
                      </span>

                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        aria-label={`Delete row ${serialNo}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {bankObj && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/70">
                      <BankBadgeIcon bank={bankObj} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">
                          {bankObj.name}
                        </div>
                        {entry.branchDetail && (
                          <div className="truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            Branch: {entry.branchDetail}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="mt-3.5 space-y-3">
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Narration
                        </label>
                        <button
                          type="button"
                          onClick={() => onRequestAiSuggest(entry.id, serialNo)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
                        >
                          {loadingAiRowId === entry.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Wand2 className="h-3 w-3" />
                          )}
                          AI Suggest
                        </button>
                      </div>
                      <input
                        type="text"
                        data-field="narration"
                        value={entry.narration}
                        onChange={(e) => onUpdateEntry(entry.id, 'narration', e.target.value)}
                        placeholder="SALES / PAYMENT TRANSFER IN BAHL"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="min-w-0">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Date
                        </label>
                        <input
                          type="date"
                          value={entry.date}
                          onChange={(e) => onUpdateEntry(entry.id, 'date', e.target.value)}
                          className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Inv No#
                        </label>
                        <input
                          type="text"
                          value={entry.invNo}
                          onChange={(e) => onUpdateEntry(entry.id, 'invNo', e.target.value)}
                          placeholder="-"
                          className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="min-w-0">
                        <label className="mb-1 block text-[11px] font-semibold text-red-600 dark:text-red-400">
                          You Gave / Debit ({sym})
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={entry.debit}
                          onChange={(e) => onUpdateEntry(entry.id, 'debit', e.target.value)}
                          placeholder="0"
                          className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-sm font-semibold tabular-nums text-red-600 focus:border-red-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-red-400"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1 block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          You Got / Credit ({sym})
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={entry.credit}
                          onChange={(e) => onUpdateEntry(entry.id, 'credit', e.target.value)}
                          placeholder="0"
                          className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-sm font-semibold tabular-nums text-emerald-700 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-emerald-400"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Remark (Bank / Cheque)
                        </label>
                        <div className="flex items-center gap-1">
                          <Landmark className="h-3 w-3 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                          <select
                            aria-label={`Select Pakistan bank for row ${serialNo}`}
                            value=""
                            onChange={(e) => {
                              const bank = PAKISTAN_BANKS.find((b) => b.code === e.target.value);
                              if (!bank) return;
                              const existing = entry.remark.trim();
                              const lines = existing ? existing.split('\n') : [];
                              const rest = lines.slice(1);
                              const firstIsBank =
                                lines.length > 0 &&
                                PAKISTAN_BANKS.some(
                                  (b) => lines[0].trim().toUpperCase().startsWith(b.name.toUpperCase())
                                );
                              const nextRemark = firstIsBank
                                ? [bank.name, ...rest].join('\n')
                                : existing
                                ? `${bank.name}\n${existing}`
                                : bank.name;
                              onUpdateEntry(entry.id, 'remark', nextRemark);
                              onUpdateEntry(entry.id, 'bankCode', bank.code);
                            }}
                            className="max-w-[138px] rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          >
                            <option value="">+ PK Bank</option>
                            {PAKISTAN_BANKS.map((b) => (
                              <option key={b.code} value={b.code}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={entry.remark}
                        onChange={(e) => onUpdateEntry(entry.id, 'remark', e.target.value)}
                        placeholder="MEEZAN BANK LTD&#10;CHEQUE NO (...)"
                        className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Running Balance
                  </span>
                  <span
                    className={`font-mono text-base font-bold tabular-nums ${
                      runningBalance < 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {sym}{' '}
                    {formatAccountingNumber(runningBalance, numberFormat, {
                      useParentheses: true,
                      zeroAsDash: true,
                    })}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

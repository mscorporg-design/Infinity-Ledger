import {
  ArrowDown,
  ArrowUp,
  Filter,
  Loader2,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EXPENSE_CATEGORIES, getCurrencySymbol } from '../data/currenciesAndTaxes';
import { PAKISTAN_BANKS, findPakistanBank } from '../data/pakistanBanks';
import type {
  ActiveCell,
  ComputedLedgerRow,
  EditableColumnKey,
  LedgerEntry,
  LedgerSearchFilters,
  NumberFormatMode,
} from '../types/ledger';
import {
  countActiveLedgerFilters,
  createEmptyLedgerFilters,
  formatAccountingNumber,
  formatStatementDate,
  parseAmount,
} from '../utils/ledgerFormat';
import { BankBadgeIcon } from './BankPickerDropdown';
import { LedgerHeader } from './LedgerHeader';

interface LedgerStatementTableProps {
  company: string;
  fromDate: string;
  toDate: string;
  openingBalance: number;
  openingRemark: string;
  showOpeningRow: boolean;
  showSpacerRow: boolean;
  numberFormat: NumberFormatMode;
  baseCurrency?: string;
  rows: ComputedLedgerRow[];
  unfilteredRowCount?: number;
  filters?: LedgerSearchFilters;
  availableCategories?: string[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  activeCell: ActiveCell | null;
  narrationSuggestions: string[];
  loadingAiRowId: string | null;
  onFiltersChange?: (next: LedgerSearchFilters) => void;
  onSetActiveCell: (cell: ActiveCell | null) => void;
  onCompanyChange: (val: string) => void;
  onOpeningBalanceChange: (val: number) => void;
  onOpeningRemarkChange: (val: string) => void;
  onUpdateEntry: (id: string, key: keyof LedgerEntry, value: string) => void;
  onDeleteEntry: (id: string) => void;
  onInsertBelow: (afterId: string) => void;
  onMoveSameDate: (id: string, direction: 'up' | 'down') => void;
  onAddFirstEntry: () => void;
  onRequestAiSuggest: (entryId: string, serialNo: number) => void;
  onSaveStatement?: () => void;
  onShareLedger?: () => Promise<boolean> | void;
  onPrint?: () => void;
  highlightedRowId?: string | null;
  hideSearchToolbarOnMobile?: boolean;
  onPreviewReceipt?: (imageSrc: string, title: string) => void;
}

function AutoResizeTextarea({
  value,
  placeholder,
  ariaLabel,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  inputRef,
}: {
  value: string;
  placeholder?: string;
  ariaLabel: string;
  onChange: (val: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  inputRef?: (el: HTMLTextAreaElement | null) => void;
}) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={(el) => {
        localRef.current = el;
        inputRef?.(el);
      }}
      rows={1}
      aria-label={ariaLabel}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      className="w-full resize-none overflow-hidden bg-transparent px-2.5 py-1 text-center text-[11.5px] font-semibold leading-[1.4] text-slate-700 placeholder:font-normal placeholder:text-slate-400 focus:outline-none dark:text-slate-200 dark:placeholder:text-slate-500 print:text-[11px] print:font-bold print:text-black"
    />
  );
}

export function LedgerStatementTable({
  company,
  fromDate,
  toDate,
  openingBalance,
  openingRemark,
  showOpeningRow,
  showSpacerRow,
  numberFormat,
  baseCurrency = 'PKR',
  rows,
  unfilteredRowCount,
  filters,
  availableCategories,
  totalDebit,
  totalCredit,
  closingBalance,
  activeCell,
  narrationSuggestions,
  loadingAiRowId,
  onFiltersChange,
  onSetActiveCell,
  onCompanyChange,
  onOpeningBalanceChange,
  onOpeningRemarkChange,
  onUpdateEntry,
  onDeleteEntry,
  onInsertBelow,
  onMoveSameDate,
  onAddFirstEntry,
  onRequestAiSuggest,
  onSaveStatement,
  onShareLedger,
  onPrint,
  highlightedRowId = null,
  hideSearchToolbarOnMobile = false,
  onPreviewReceipt,
}: LedgerStatementTableProps) {
  const cellRefs = useRef<Record<string, HTMLElement | null>>({});
  const activeCellRef = useRef<ActiveCell | null>(activeCell);
  activeCellRef.current = activeCell;
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const sym = getCurrencySymbol(baseCurrency);
  const currentFilters = filters ?? createEmptyLedgerFilters();
  const activeFilterCount = countActiveLedgerFilters(currentFilters);
  const hasActiveFilters = activeFilterCount > 0;
  const totalBaseRows = unfilteredRowCount ?? rows.length;

  const categoryOptions = useMemo(() => {
    const merged = new Set<string>(EXPENSE_CATEGORIES);
    for (const c of availableCategories ?? []) {
      if (c && c.trim()) merged.add(c.trim());
    }
    return Array.from(merged);
  }, [availableCategories]);

  const updateFilter = (patch: Partial<LedgerSearchFilters>) => {
    if (!onFiltersChange) return;
    onFiltersChange({ ...currentFilters, ...patch });
  };

  const handleResetFilters = () => {
    if (!onFiltersChange) return;
    onFiltersChange(createEmptyLedgerFilters());
  };

  const registerRef = (rowId: string, col: EditableColumnKey) => (el: HTMLElement | null) => {
    cellRefs.current[`${rowId}:${col}`] = el;
  };

  const clearActiveCellIfMatches = (rowId: string, col: EditableColumnKey) => {
    const current = activeCellRef.current;
    if (current?.rowId === rowId && current?.col === col) {
      onSetActiveCell(null);
    }
  };

  const focusCell = (rowId: string, col: EditableColumnKey) => {
    onSetActiveCell({ rowId, col });
    requestAnimationFrame(() => {
      const el = cellRefs.current[`${rowId}:${col}`];
      if (el) {
        el.focus();
      }
    });
  };

  useEffect(() => {
    if (!activeCell || activeCell.col !== 'narration') return;
    const raf = requestAnimationFrame(() => {
      const el = cellRefs.current[`${activeCell.rowId}:${activeCell.col}`];
      if (el && document.activeElement !== el) {
        el.focus();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [activeCell]);

  const isCellActive = (rowId: string, col: EditableColumnKey) =>
    activeCell?.rowId === rowId && activeCell?.col === col;

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLElement>,
    rowIndex: number,
    col: EditableColumnKey
  ) => {
    const rowIds = rows.map((r) => r.entry.id);
    if (e.key === 'Enter' && !e.shiftKey && col !== 'remark') {
      e.preventDefault();
      if (rowIndex + 1 < rowIds.length) {
        focusCell(rowIds[rowIndex + 1], col);
      } else if (rowIndex === rowIds.length - 1) {
        onInsertBelow(rowIds[rowIndex]);
      }
      return;
    }

    if (e.key === 'ArrowDown' && col !== 'remark' && col !== 'date') {
      e.preventDefault();
      if (rowIndex + 1 < rowIds.length) {
        focusCell(rowIds[rowIndex + 1], col);
      }
    } else if (e.key === 'ArrowUp' && col !== 'remark' && col !== 'date') {
      e.preventDefault();
      if (rowIndex - 1 >= 0) {
        focusCell(rowIds[rowIndex - 1], col);
      }
    } else if (e.key === 'Escape') {
      (e.target as HTMLElement).blur();
      onSetActiveCell(null);
    }
  };

  const canMoveUp = (idx: number) =>
    idx > 0 && rows[idx].entry.date === rows[idx - 1].entry.date;
  const canMoveDown = (idx: number) =>
    idx < rows.length - 1 && rows[idx].entry.date === rows[idx + 1].entry.date;

  return (
    <div className="print-sheet card-elevated min-w-0 rounded-3xl p-3.5 sm:p-7">
      <datalist id="ledger-narration-options">
        {narrationSuggestions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <datalist id="pakistan-banks-list">
        {PAKISTAN_BANKS.map((bank) => (
          <option key={bank.code} value={bank.name} />
        ))}
      </datalist>

      {/* Top Statement Header Bar + Action Controls + Period Block */}
      <LedgerHeader
        fromDate={fromDate}
        toDate={toDate}
        onSaveStatement={onSaveStatement}
        onShareLedger={onShareLedger}
        onPrint={onPrint}
      />

      {/* Statement Search & Advanced Filter Toolbar (Screen Only) */}
      {onFiltersChange && (
        <div
          aria-label="Statement advanced search and filters"
          className={`no-print mb-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60 ${
            hideSearchToolbarOnMobile ? 'hidden md:block' : ''
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Search statement entries"
                value={currentFilters.query}
                onChange={(e) => updateFilter({ query: e.target.value })}
                placeholder="Search narration, inv#, bank, category..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {currentFilters.query && (
                <button
                  type="button"
                  onClick={() => updateFilter({ query: '' })}
                  aria-label="Clear search text"
                  className="absolute right-2 top-2 rounded-full p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setAdvancedOpen((prev) => !prev)}
              aria-expanded={advancedOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                advancedOpen || activeFilterCount > 0
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500/70 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{advancedOpen ? 'Hide Filters' : 'Filters'}</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-md bg-blue-700 px-1 text-[10px] font-bold tabular-nums text-white dark:bg-blue-500">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-red-950/40 dark:hover:text-red-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Filters</span>
              </button>
            )}

            {hasActiveFilters && (
              <span className="ml-auto text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                Showing {rows.length} of {totalBaseRows} entries
              </span>
            )}
          </div>

          {advancedOpen && (
            <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-800 sm:grid-cols-2 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-3">
                <label
                  htmlFor="stmt-filter-date-from"
                  className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  Filter From Date
                </label>
                <input
                  id="stmt-filter-date-from"
                  type="date"
                  value={currentFilters.dateFrom}
                  onChange={(e) => updateFilter({ dateFrom: e.target.value })}
                  className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:[color-scheme:dark]"
                />
              </div>

              <div className="min-w-0 lg:col-span-3">
                <label
                  htmlFor="stmt-filter-date-to"
                  className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  Filter To Date
                </label>
                <input
                  id="stmt-filter-date-to"
                  type="date"
                  value={currentFilters.dateTo}
                  onChange={(e) => updateFilter({ dateTo: e.target.value })}
                  className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:[color-scheme:dark]"
                />
              </div>

              <div className="min-w-0 lg:col-span-2">
                <label
                  htmlFor="stmt-filter-category"
                  className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  Category
                </label>
                <select
                  id="stmt-filter-category"
                  value={currentFilters.category}
                  onChange={(e) => updateFilter({ category: e.target.value })}
                  className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="">All Categories</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0 lg:col-span-2">
                <label
                  htmlFor="stmt-filter-min-amt"
                  className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap"
                >
                  Amount &gt; ({sym})
                </label>
                <input
                  id="stmt-filter-min-amt"
                  type="number"
                  step="any"
                  min="0"
                  value={currentFilters.minAmount}
                  onChange={(e) => updateFilter({ minAmount: e.target.value })}
                  placeholder="Greater than..."
                  className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="min-w-0 lg:col-span-2">
                <label
                  htmlFor="stmt-filter-max-amt"
                  className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap"
                >
                  Amount &lt; ({sym})
                </label>
                <input
                  id="stmt-filter-max-amt"
                  type="number"
                  step="any"
                  min="0"
                  value={currentFilters.maxAmount}
                  onChange={(e) => updateFilter({ maxAmount: e.target.value })}
                  placeholder="Less than..."
                  className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mobile Compact Statement Sheet */}
      <div className="no-print md:hidden overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 bg-gradient-to-r from-blue-50 via-white to-slate-50 px-3 py-2.5 text-center dark:border-slate-800 dark:from-blue-950/50 dark:via-slate-900 dark:to-slate-900">
          <input
            type="text"
            aria-label="Company Name Mobile Sheet"
            value={company}
            onChange={(e) => onCompanyChange(e.target.value)}
            placeholder="COMPANY NAME"
            className="w-full bg-transparent text-center font-display text-base font-bold text-slate-900 focus:outline-none dark:text-white"
          />
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {showOpeningRow && (
            <div className="bg-slate-50/70 px-3 py-2.5 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <span>#1 · OPENING BALANCE</span>
                <span className="font-mono tabular-nums">
                  {sym}{' '}
                  {formatAccountingNumber(openingBalance, numberFormat, {
                    useParentheses: true,
                    zeroAsDash: true,
                  })}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="any"
                  aria-label="Mobile sheet opening balance"
                  value={openingBalance === 0 ? '' : openingBalance}
                  placeholder={`Opening (${sym})`}
                  onChange={(e) =>
                    onOpeningBalanceChange(
                      e.target.value === '' ? 0 : Number(e.target.value)
                    )
                  }
                  className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <input
                  type="text"
                  aria-label="Mobile sheet opening remark"
                  value={openingRemark}
                  placeholder="Opening note"
                  onChange={(e) => onOpeningRemarkChange(e.target.value)}
                  className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {rows.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {hasActiveFilters && totalBaseRows > 0
                  ? 'No entries match your active filters'
                  : 'No transactions in this range'}
              </div>
              {hasActiveFilters && onFiltersChange ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onAddFirstEntry}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add First Transaction
                </button>
              )}
            </div>
          ) : (
            rows.map(({ entry, serialNo, runningBalance }, idx) => {
              const bankObj =
                findPakistanBank(entry.bankCode) ??
                findPakistanBank(entry.remark.split('\n')[0]);

              return (
                <div
                  key={`mob-${entry.id}`}
                  data-row-id={entry.id}
                  data-view-kind="table"
                  className={`px-3 py-3 space-y-2 transition-colors ${
                    highlightedRowId === entry.id
                      ? 'bg-emerald-50/80 ring-2 ring-inset ring-[#16a34a]/50 dark:bg-emerald-950/30'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                      #{serialNo}
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      {entry.receiptImage && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewReceipt?.(
                              entry.receiptImage!,
                              entry.narration || `Receipt #${serialNo}`
                            )
                          }
                          aria-label={`View receipt for row ${serialNo}`}
                          className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/60 cursor-pointer"
                        >
                          <img
                            src={entry.receiptImage}
                            alt="Receipt thumbnail"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      )}
                      {canMoveUp(idx) && (
                        <button
                          type="button"
                          aria-label={`Move row ${serialNo} up`}
                          onClick={() => onMoveSameDate(entry.id, 'up')}
                          className="rounded-lg p-1 text-slate-500 dark:text-slate-400 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canMoveDown(idx) && (
                        <button
                          type="button"
                          aria-label={`Move row ${serialNo} down`}
                          onClick={() => onMoveSameDate(entry.id, 'down')}
                          className="rounded-lg p-1 text-slate-500 dark:text-slate-400 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Insert row below ${serialNo}`}
                        onClick={() => onInsertBelow(entry.id)}
                        className="rounded-lg p-1 text-blue-700 dark:text-blue-400 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete row ${serialNo}`}
                        onClick={() => onDeleteEntry(entry.id)}
                        className="rounded-lg p-1 text-red-600 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-2">
                    <input
                      type="date"
                      aria-label={`Mobile row ${serialNo} date`}
                      value={entry.date}
                      onChange={(e) => onUpdateEntry(entry.id, 'date', e.target.value)}
                      className="h-8 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
                    />
                    <input
                      type="text"
                      aria-label={`Mobile row ${serialNo} invoice`}
                      value={entry.invNo}
                      placeholder="Inv#"
                      onChange={(e) => onUpdateEntry(entry.id, 'invNo', e.target.value)}
                      className="h-8 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2 text-center font-mono text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    />
                  </div>

                  {bankObj && (
                    <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/60">
                      <BankBadgeIcon bank={bankObj} size="sm" />
                      <span className="truncate text-[10px] font-bold text-slate-700 dark:text-slate-200">
                        {bankObj.name}
                        {entry.branchDetail ? ` · ${entry.branchDetail}` : ''}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      list="ledger-narration-options"
                      aria-label={`Mobile row ${serialNo} narration`}
                      value={entry.narration}
                      placeholder="Narration..."
                      onChange={(e) => onUpdateEntry(entry.id, 'narration', e.target.value)}
                      className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="button"
                      aria-label={`AI suggest for row ${serialNo}`}
                      onClick={() => onRequestAiSuggest(entry.id, serialNo)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-blue-700 dark:border-slate-700 dark:bg-slate-950 dark:text-blue-400 cursor-pointer"
                    >
                      {loadingAiRowId === entry.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="min-w-0">
                      <div className="mb-0.5 text-[10px] font-semibold text-red-600 dark:text-red-400">
                        You Gave (Dr)
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Mobile row ${serialNo} debit`}
                        value={entry.debit}
                        placeholder="0"
                        onChange={(e) => onUpdateEntry(entry.id, 'debit', e.target.value)}
                        className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2 text-right font-mono text-xs font-semibold tabular-nums text-red-600 focus:border-red-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-red-400"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="mb-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        You Got (Cr)
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Mobile row ${serialNo} credit`}
                        value={entry.credit}
                        placeholder="0"
                        onChange={(e) => onUpdateEntry(entry.id, 'credit', e.target.value)}
                        className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2 text-right font-mono text-xs font-semibold tabular-nums text-emerald-700 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-emerald-400"
                      />
                    </div>
                    <div className="min-w-0 rounded-xl bg-blue-50/70 px-2 py-1 text-right dark:bg-slate-800">
                      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Balance
                      </div>
                      <div
                        className={`truncate font-mono text-xs font-bold tabular-nums ${
                          runningBalance < 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {formatAccountingNumber(runningBalance, numberFormat, {
                          useParentheses: true,
                          zeroAsDash: true,
                        })}
                      </div>
                    </div>
                  </div>

                  <input
                    type="text"
                    list="pakistan-banks-list"
                    aria-label={`Mobile row ${serialNo} remark`}
                    value={entry.remark}
                    placeholder="Select or type Pakistan Bank / Cheque note"
                    onChange={(e) => onUpdateEntry(entry.id, 'remark', e.target.value)}
                    className="h-8 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                </div>
              );
            })
          )}
        </div>

        {/* Mobile Totals Footer */}
        <div className="grid grid-cols-3 gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2.5 text-right dark:border-slate-800 dark:bg-slate-800/70">
          <div>
            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              TOTAL DEBIT
            </div>
            <div className="font-mono text-xs font-bold tabular-nums text-red-600 dark:text-red-400">
              {formatAccountingNumber(totalDebit, numberFormat, { zeroAsDash: false })}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              TOTAL CREDIT
            </div>
            <div className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatAccountingNumber(totalCredit, numberFormat, { zeroAsDash: false })}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              CLOSING BAL
            </div>
            <div className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
              {formatAccountingNumber(closingBalance, numberFormat, {
                useParentheses: true,
                zeroAsDash: true,
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Rounded Table Container on Desktop & Print */}
      <div className="print-table-wrap hidden md:block print:block w-full max-w-full overflow-x-hidden rounded-2xl border border-slate-200 bg-white pb-1 dark:border-slate-800 dark:bg-slate-900">
        <table className="statement-table w-full border-collapse text-slate-900 dark:text-slate-100">
          <thead>
            {/* Company Title Banner Row */}
            <tr>
              <th
                colSpan={8}
                className="border-b border-slate-200 bg-gradient-to-r from-blue-50 via-white to-slate-50 px-4 py-3 text-center dark:border-slate-800 dark:from-blue-950/60 dark:via-slate-900 dark:to-slate-900 print:bg-white"
              >
                <input
                  type="text"
                  aria-label="Company Name"
                  value={company}
                  onChange={(e) => onCompanyChange(e.target.value)}
                  placeholder="COMPANY NAME"
                  className="w-full bg-transparent text-center font-display text-[20px] font-bold tracking-[0.01em] text-slate-900 focus:outline-none dark:text-white print:font-statement-serif print:text-[21px] print:text-black"
                />
              </th>
              <th
                className="no-print print-border-none w-[96px] border-b border-slate-200 bg-slate-50 p-0 dark:border-slate-800 dark:bg-slate-800/80"
                aria-label="Row actions"
              />
            </tr>

            {/* Column Headers */}
            <tr className="bg-slate-50 text-[12px] font-bold tracking-wide text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
              <th className="w-[54px] border-b border-r border-slate-200 px-2 py-3 text-center whitespace-nowrap dark:border-slate-800">
                S.No#
              </th>
              <th className="w-[106px] border-b border-r border-slate-200 px-2.5 py-3 text-center whitespace-nowrap dark:border-slate-800">
                Date
              </th>
              <th className="w-[82px] border-b border-r border-slate-200 px-2 py-3 text-center whitespace-nowrap dark:border-slate-800">
                Inv No#
              </th>
              <th className="min-w-[220px] border-b border-r border-slate-200 px-3.5 py-3 text-left dark:border-slate-800 print:text-center">
                Narration
              </th>
              <th className="w-[122px] border-b border-r border-slate-200 px-3 py-3 text-right text-red-600 whitespace-nowrap dark:border-slate-800 dark:text-red-400 print:text-center print:text-black">
                DEBIT ({sym})
              </th>
              <th className="w-[122px] border-b border-r border-slate-200 px-3 py-3 text-right text-emerald-700 whitespace-nowrap dark:border-slate-800 dark:text-emerald-400 print:text-center print:text-black">
                CREDIT ({sym})
              </th>
              <th className="w-[132px] border-b border-r border-slate-200 bg-blue-50/70 px-3 py-3 text-right text-slate-900 whitespace-nowrap dark:border-slate-800 dark:bg-slate-800 dark:text-white print:bg-white print:text-center">
                BALANCE ({sym})
              </th>
              <th className="min-w-[225px] border-b border-r border-slate-200 px-3 py-3 text-center dark:border-slate-800">
                REMARK
              </th>
              <th className="no-print print-border-none w-[96px] border-b border-slate-200 bg-slate-50 px-2 py-3 text-center text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-400">
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {/* Row 1: OPENING BALANCE */}
            {showOpeningRow && (
              <tr className="bg-slate-50/50 transition-colors hover:bg-blue-50/30 dark:bg-slate-900 dark:hover:bg-slate-800/50">
                <td className="border-b border-r border-slate-200 px-2 py-2.5 text-center text-[12.5px] font-semibold tabular-nums text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  1
                </td>
                <td className="border-b border-r border-slate-200 px-2.5 py-2.5 text-center text-[12.5px] font-semibold tabular-nums text-slate-600 whitespace-nowrap dark:border-slate-800 dark:text-slate-300">
                  {fromDate ? formatStatementDate(fromDate) : '-'}
                </td>
                <td className="border-b border-r border-slate-200 px-2 py-2.5 text-center text-[12.5px] text-slate-500 dark:border-slate-800 dark:text-slate-400" />
                <td className="border-b border-r border-slate-200 px-3.5 py-2.5 text-left text-[13px] font-bold tracking-[0.01em] text-slate-900 dark:border-slate-800 dark:text-white">
                  OPENING BALANCE
                </td>

                {/* Opening Debit Cell */}
                <td
                  className={`border-b border-r border-slate-200 p-0 text-right dark:border-slate-800 ${
                    isCellActive('opening', 'debit') ? 'ledger-cell-active' : ''
                  }`}
                >
                  {isCellActive('opening', 'debit') ? (
                    <input
                      ref={registerRef('opening', 'debit')}
                      type="number"
                      step="any"
                      aria-label="Opening balance debit"
                      value={openingBalance > 0 ? openingBalance : ''}
                      onChange={(e) =>
                        onOpeningBalanceChange(
                          e.target.value === '' ? 0 : Math.abs(Number(e.target.value))
                        )
                      }
                      onBlur={() => clearActiveCellIfMatches('opening', 'debit')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') {
                          (e.target as HTMLElement).blur();
                          onSetActiveCell(null);
                        }
                      }}
                      className="h-full min-h-[42px] w-full bg-transparent px-3 py-2 text-right font-mono text-[13px] font-semibold tabular-nums text-red-600 focus:outline-none dark:text-red-400 print:text-black"
                      autoFocus
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => focusCell('opening', 'debit')}
                      onFocus={() => focusCell('opening', 'debit')}
                      className="h-full min-h-[42px] w-full cursor-text px-3 py-2 text-right font-mono text-[13px] font-semibold tabular-nums text-red-600 transition-colors hover:bg-red-50/60 dark:text-red-400 dark:hover:bg-red-950/20 print:text-black"
                    >
                      {openingBalance > 0 ? (
                        formatAccountingNumber(openingBalance, numberFormat)
                      ) : openingBalance === 0 ? (
                        <span className="text-slate-400 dark:text-slate-500 print:text-black">
                          -
                        </span>
                      ) : (
                        ''
                      )}
                    </button>
                  )}
                </td>

                {/* Opening Credit Cell */}
                <td
                  className={`border-b border-r border-slate-200 p-0 text-right dark:border-slate-800 ${
                    isCellActive('opening', 'credit') ? 'ledger-cell-active' : ''
                  }`}
                >
                  {isCellActive('opening', 'credit') ? (
                    <input
                      ref={registerRef('opening', 'credit')}
                      type="number"
                      step="any"
                      aria-label="Opening balance credit"
                      value={openingBalance < 0 ? Math.abs(openingBalance) : ''}
                      onChange={(e) =>
                        onOpeningBalanceChange(
                          e.target.value === '' ? 0 : -Math.abs(Number(e.target.value))
                        )
                      }
                      onBlur={() => clearActiveCellIfMatches('opening', 'credit')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') {
                          (e.target as HTMLElement).blur();
                          onSetActiveCell(null);
                        }
                      }}
                      className="h-full min-h-[42px] w-full bg-transparent px-3 py-2 text-right font-mono text-[13px] font-semibold tabular-nums text-emerald-700 focus:outline-none dark:text-emerald-400 print:text-black"
                      autoFocus
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => focusCell('opening', 'credit')}
                      onFocus={() => focusCell('opening', 'credit')}
                      className="h-full min-h-[42px] w-full cursor-text px-3 py-2 text-right font-mono text-[13px] font-semibold tabular-nums text-emerald-700 transition-colors hover:bg-emerald-50/60 dark:text-emerald-400 dark:hover:bg-emerald-950/20 print:text-black"
                    >
                      {openingBalance < 0
                        ? formatAccountingNumber(Math.abs(openingBalance), numberFormat)
                        : ''}
                    </button>
                  )}
                </td>

                {/* Opening Balance Column */}
                <td className="border-b border-r border-slate-200 bg-blue-50/40 px-3 py-2.5 text-right font-mono text-[13px] font-bold tabular-nums text-slate-900 dark:border-slate-800 dark:bg-slate-800/50 dark:text-white print:bg-white">
                  {formatAccountingNumber(openingBalance, numberFormat, {
                    useParentheses: true,
                    zeroAsDash: true,
                  })}
                </td>

                {/* Opening Remark */}
                <td
                  className={`border-b border-r border-slate-200 p-0 align-middle dark:border-slate-800 ${
                    isCellActive('opening', 'remark') ? 'ledger-cell-active' : ''
                  }`}
                >
                  <AutoResizeTextarea
                    value={openingRemark}
                    ariaLabel="Opening balance remark"
                    onChange={onOpeningRemarkChange}
                    onFocus={() => onSetActiveCell({ rowId: 'opening', col: 'remark' })}
                    onBlur={() => clearActiveCellIfMatches('opening', 'remark')}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        (e.target as HTMLElement).blur();
                        onSetActiveCell(null);
                      }
                    }}
                  />
                </td>
                <td className="no-print print-border-none border-b border-slate-200 bg-transparent dark:border-slate-800" />
              </tr>
            )}

            {/* Empty State when no transaction rows match */}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={9}
                  className="border-b border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400"
                >
                  <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {hasActiveFilters && totalBaseRows > 0
                      ? 'No entries match your active filters'
                      : 'No transactions in the selected date range or filter'}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {hasActiveFilters && totalBaseRows > 0
                      ? 'Adjust or clear your Date Range, Category, or Amount filters to view entries.'
                      : 'Add a debit (You Gave) or credit (You Got) row to populate your ledger statement.'}
                  </p>
                  {hasActiveFilters && onFiltersChange ? (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="no-print mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Clear Filters
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onAddFirstEntry}
                      className="no-print mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      Add First Transaction
                    </button>
                  )}
                </td>
              </tr>
            )}

            {/* Transaction Rows */}
            {rows.map((row, idx) => {
              const { entry, serialNo, debitNum, creditNum, runningBalance } = row;
              const dateActive = isCellActive(entry.id, 'date');
              const debitActive = isCellActive(entry.id, 'debit');
              const creditActive = isCellActive(entry.id, 'credit');
              const bankObj =
                findPakistanBank(entry.bankCode) ??
                findPakistanBank(entry.remark.split('\n')[0]);

              return (
                <tr
                  key={entry.id}
                  data-row-id={entry.id}
                  data-view-kind="table"
                  className={`group transition-colors hover:bg-blue-50/35 dark:hover:bg-slate-800/60 ${
                    highlightedRowId === entry.id
                      ? 'bg-emerald-50/90 ring-2 ring-inset ring-[#16a34a]/50 dark:bg-emerald-950/30'
                      : ''
                  }`}
                >
                  {/* S.No# */}
                  <td className="border-b border-r border-slate-200 px-2 py-2.5 text-center text-[12.5px] font-semibold tabular-nums text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    {serialNo}
                  </td>

                  {/* Date */}
                  <td
                    className={`border-b border-r border-slate-200 p-0 text-center dark:border-slate-800 ${
                      dateActive ? 'ledger-cell-active' : ''
                    }`}
                  >
                    {dateActive ? (
                      <input
                        ref={registerRef(entry.id, 'date')}
                        type="date"
                        aria-label={`Row ${serialNo} date`}
                        value={entry.date}
                        onChange={(e) => onUpdateEntry(entry.id, 'date', e.target.value)}
                        onBlur={() => clearActiveCellIfMatches(entry.id, 'date')}
                        onKeyDown={(e) => handleCellKeyDown(e, idx, 'date')}
                        className="h-full min-h-[44px] w-full bg-transparent px-1.5 text-center text-[12px] font-semibold tabular-nums text-slate-900 focus:outline-none dark:text-white dark:[color-scheme:dark]"
                        autoFocus
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => focusCell(entry.id, 'date')}
                        onFocus={() => focusCell(entry.id, 'date')}
                        className="h-full min-h-[44px] w-full cursor-pointer px-2.5 py-2 text-center text-[12.5px] font-semibold tabular-nums text-slate-700 whitespace-nowrap transition-colors hover:bg-blue-50/50 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {entry.date ? formatStatementDate(entry.date) : 'Pick date'}
                      </button>
                    )}
                  </td>

                  {/* Inv No# */}
                  <td
                    className={`border-b border-r border-slate-200 p-0 text-center dark:border-slate-800 ${
                      isCellActive(entry.id, 'invNo') ? 'ledger-cell-active' : ''
                    }`}
                  >
                    <input
                      ref={registerRef(entry.id, 'invNo')}
                      type="text"
                      aria-label={`Row ${serialNo} invoice number`}
                      value={entry.invNo}
                      placeholder="—"
                      onChange={(e) => onUpdateEntry(entry.id, 'invNo', e.target.value)}
                      onFocus={() => onSetActiveCell({ rowId: entry.id, col: 'invNo' })}
                      onBlur={() => clearActiveCellIfMatches(entry.id, 'invNo')}
                      onKeyDown={(e) => handleCellKeyDown(e, idx, 'invNo')}
                      className="h-full min-h-[44px] w-full bg-transparent px-2 py-2 text-center font-mono text-[12px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-slate-200 dark:placeholder:text-slate-600 print:placeholder:text-transparent"
                    />
                  </td>

                  {/* Narration + Receipt Thumbnail Icon */}
                  <td
                    className={`border-b border-r border-slate-200 p-0 text-left dark:border-slate-800 ${
                      isCellActive(entry.id, 'narration') ? 'ledger-cell-active' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1 pr-1.5">
                      <input
                        ref={registerRef(entry.id, 'narration')}
                        type="text"
                        list="ledger-narration-options"
                        aria-label={`Row ${serialNo} narration`}
                        value={entry.narration}
                        placeholder="Enter narration..."
                        onChange={(e) => onUpdateEntry(entry.id, 'narration', e.target.value)}
                        onFocus={() => onSetActiveCell({ rowId: entry.id, col: 'narration' })}
                        onBlur={() => clearActiveCellIfMatches(entry.id, 'narration')}
                        onKeyDown={(e) => handleCellKeyDown(e, idx, 'narration')}
                        className="h-full min-h-[44px] w-full flex-1 bg-transparent pl-3.5 pr-1 py-2 text-left text-[13px] font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500"
                      />
                      {entry.receiptImage && (
                        <button
                          type="button"
                          title="View attached receipt photo"
                          aria-label={`View receipt attachment for row ${serialNo}`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            onPreviewReceipt?.(
                              entry.receiptImage!,
                              entry.narration || `Receipt #${serialNo}`
                            )
                          }
                          className="no-print group/rcp relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-blue-200 bg-blue-50 transition-transform hover:scale-105 hover:border-blue-600 dark:border-blue-800 dark:bg-blue-950/60 cursor-pointer"
                        >
                          <img
                            src={entry.receiptImage}
                            alt="Receipt thumbnail"
                            className="h-full w-full object-cover"
                          />
                          <Receipt className="pointer-events-none absolute right-0.5 bottom-0.5 h-2.5 w-2.5 text-white drop-shadow" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Suggest narration with AI"
                        aria-label={`Suggest narration for row ${serialNo}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onRequestAiSuggest(entry.id, serialNo)}
                        className="no-print flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 opacity-85 transition-all hover:bg-blue-50 hover:text-blue-700 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 dark:text-slate-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 cursor-pointer"
                      >
                        {loadingAiRowId === entry.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
                        ) : (
                          <Wand2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </td>

                  {/* DEBIT */}
                  <td
                    className={`border-b border-r border-slate-200 p-0 text-right dark:border-slate-800 ${
                      debitActive ? 'ledger-cell-active' : ''
                    }`}
                  >
                    {debitActive ? (
                      <input
                        ref={registerRef(entry.id, 'debit')}
                        type="text"
                        inputMode="decimal"
                        aria-label={`Row ${serialNo} debit`}
                        value={entry.debit}
                        onChange={(e) => onUpdateEntry(entry.id, 'debit', e.target.value)}
                        onBlur={() => clearActiveCellIfMatches(entry.id, 'debit')}
                        onKeyDown={(e) => handleCellKeyDown(e, idx, 'debit')}
                        className="h-full min-h-[44px] w-full bg-transparent px-3 py-2 text-right font-mono text-[13px] font-semibold tabular-nums text-red-600 focus:outline-none dark:text-red-400 print:text-black"
                        autoFocus
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => focusCell(entry.id, 'debit')}
                        onFocus={() => focusCell(entry.id, 'debit')}
                        className="h-full min-h-[44px] w-full cursor-text px-3 py-2 text-right font-mono text-[13px] font-semibold tabular-nums text-red-600 transition-colors hover:bg-red-50/60 dark:text-red-400 dark:hover:bg-red-950/20 print:text-black"
                      >
                        {parseAmount(entry.debit) > 0
                          ? formatAccountingNumber(debitNum, numberFormat)
                          : entry.debit.trim() === '-' || entry.debit.trim() === '0'
                          ? '-'
                          : ''}
                      </button>
                    )}
                  </td>

                  {/* CREDIT */}
                  <td
                    className={`border-b border-r border-slate-200 p-0 text-right dark:border-slate-800 ${
                      creditActive ? 'ledger-cell-active' : ''
                    }`}
                  >
                    {creditActive ? (
                      <input
                        ref={registerRef(entry.id, 'credit')}
                        type="text"
                        inputMode="decimal"
                        aria-label={`Row ${serialNo} credit`}
                        value={entry.credit}
                        onChange={(e) => onUpdateEntry(entry.id, 'credit', e.target.value)}
                        onBlur={() => clearActiveCellIfMatches(entry.id, 'credit')}
                        onKeyDown={(e) => handleCellKeyDown(e, idx, 'credit')}
                        className="h-full min-h-[44px] w-full bg-transparent px-3 py-2 text-right font-mono text-[13px] font-semibold tabular-nums text-emerald-700 focus:outline-none dark:text-emerald-400 print:text-black"
                        autoFocus
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => focusCell(entry.id, 'credit')}
                        onFocus={() => focusCell(entry.id, 'credit')}
                        className="h-full min-h-[44px] w-full cursor-text px-3 py-2 text-right font-mono text-[13px] font-semibold tabular-nums text-emerald-700 transition-colors hover:bg-emerald-50/60 dark:text-emerald-400 dark:hover:bg-emerald-950/20 print:text-black"
                      >
                        {parseAmount(entry.credit) > 0
                          ? formatAccountingNumber(creditNum, numberFormat)
                          : entry.credit.trim() === '-' || entry.credit.trim() === '0'
                          ? '-'
                          : ''}
                      </button>
                    )}
                  </td>

                  {/* BALANCE */}
                  <td
                    className={`border-b border-r border-slate-200 bg-blue-50/40 px-3 py-2.5 text-right font-mono text-[13px] font-bold tabular-nums dark:border-slate-800 dark:bg-slate-800/50 print:bg-white ${
                      runningBalance < 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {formatAccountingNumber(runningBalance, numberFormat, {
                      useParentheses: true,
                      zeroAsDash: true,
                    })}
                  </td>

                  {/* REMARK + Bank Badge + Pakistan Bank quick picker when active */}
                  <td
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        clearActiveCellIfMatches(entry.id, 'remark');
                      }
                    }}
                    className={`border-b border-r border-slate-200 p-0 align-middle dark:border-slate-800 ${
                      isCellActive(entry.id, 'remark') ? 'ledger-cell-active' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5 px-1.5">
                      {bankObj && (
                        <span className="no-print shrink-0" title={bankObj.name}>
                          <BankBadgeIcon bank={bankObj} size="sm" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <AutoResizeTextarea
                          inputRef={registerRef(entry.id, 'remark')}
                          value={entry.remark}
                          placeholder="Add bank / cheque note"
                          ariaLabel={`Row ${serialNo} remark`}
                          onChange={(val) => onUpdateEntry(entry.id, 'remark', val)}
                          onFocus={() => onSetActiveCell({ rowId: entry.id, col: 'remark' })}
                          onBlur={() => {}}
                          onKeyDown={(e) => handleCellKeyDown(e, idx, 'remark')}
                        />
                      </div>
                    </div>
                    {isCellActive(entry.id, 'remark') && (
                      <div className="no-print border-t border-slate-200 px-1.5 py-1 dark:border-slate-700">
                        <select
                          aria-label={`Select Pakistan bank for row ${serialNo}`}
                          value=""
                          onFocus={() => onSetActiveCell({ rowId: entry.id, col: 'remark' })}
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
                          className="w-full rounded-md bg-slate-50 px-1 py-0.5 text-[10px] font-semibold text-slate-700 focus:outline-none dark:bg-slate-950 dark:text-slate-200"
                        >
                          <option value="">+ Select Pakistan Bank...</option>
                          {PAKISTAN_BANKS.map((b) => (
                            <option key={b.code} value={b.code}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </td>

                  {/* Screen-only Row Action Column */}
                  <td className="no-print print-border-none border-b border-slate-200 px-1.5 py-2 align-middle dark:border-slate-800">
                    <div className="flex items-center justify-center gap-0.5 opacity-90 transition-opacity sm:opacity-50 sm:group-hover:opacity-100 focus-within:opacity-100">
                      {canMoveUp(idx) && (
                        <button
                          type="button"
                          title="Move row up (same date)"
                          aria-label={`Move row ${serialNo} up`}
                          onClick={() => onMoveSameDate(entry.id, 'up')}
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canMoveDown(idx) && (
                        <button
                          type="button"
                          title="Move row down (same date)"
                          aria-label={`Move row ${serialNo} down`}
                          onClick={() => onMoveSameDate(entry.id, 'down')}
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Insert row below"
                        aria-label={`Insert row below row ${serialNo}`}
                        onClick={() => onInsertBelow(entry.id)}
                        className="rounded-lg p-1 text-slate-500 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete row"
                        aria-label={`Delete row ${serialNo}`}
                        onClick={() => onDeleteEntry(entry.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {/* Spacer row before totals (full statement row on print) */}
            {showSpacerRow && rows.length > 0 && (
              <tr className="hidden h-[26px] print:table-row">
                <td className="border-b border-r border-slate-200" />
                <td className="border-b border-r border-slate-200" />
                <td className="border-b border-r border-slate-200" />
                <td className="border-b border-r border-slate-200" />
                <td className="border-b border-r border-slate-200" />
                <td className="border-b border-r border-slate-200" />
                <td className="border-b border-r border-slate-200" />
                <td className="border-b border-r border-slate-200" />
                <td className="no-print print-border-none" />
              </tr>
            )}
          </tbody>

          {/* Totals Footer Row */}
          <tfoot>
            <tr className="bg-slate-50 dark:bg-slate-800/70 print:bg-white">
              <td
                colSpan={4}
                className="border-t border-r border-slate-200 px-4 py-3 text-right text-xs font-bold tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-300 print:text-transparent"
              >
                TOTAL
              </td>
              <td className="border-t border-r border-slate-200 px-3 py-3 text-right font-mono text-[14px] font-bold tabular-nums text-red-600 dark:border-slate-800 dark:text-red-400 print:text-black">
                {formatAccountingNumber(totalDebit, numberFormat, { zeroAsDash: false })}
              </td>
              <td className="border-t border-r border-slate-200 px-3 py-3 text-right font-mono text-[14px] font-bold tabular-nums text-emerald-700 dark:border-slate-800 dark:text-emerald-400 print:text-black">
                {formatAccountingNumber(totalCredit, numberFormat, { zeroAsDash: false })}
              </td>
              <td className="border-t border-r border-slate-200 bg-blue-50/70 px-3 py-3 text-right font-mono text-[14px] font-bold tabular-nums text-slate-900 dark:border-slate-800 dark:bg-slate-800 dark:text-white print:bg-white print:text-black">
                {formatAccountingNumber(closingBalance, numberFormat, {
                  useParentheses: true,
                  zeroAsDash: true,
                })}
              </td>
              <td className="border-t border-r border-slate-200 px-3 py-3 dark:border-slate-800" />
              <td className="no-print print-border-none border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/70" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Download,
  FileDown,
  FileSpreadsheet,
  LayoutGrid,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table2,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { getCurrencySymbol } from '../data/currenciesAndTaxes';
import type { NumberFormatMode } from '../types/ledger';

interface StatementControlsProps {
  company: string;
  fromDate: string;
  toDate: string;
  openingBalance: number;
  searchQuery: string;
  numberFormat: NumberFormatMode;
  baseCurrency?: string;
  showOpeningRow: boolean;
  autoCategorize: boolean;
  autoSuggestCategory: boolean;
  autoSortByDate: boolean;
  viewMode: 'table' | 'cards';
  canUndo: boolean;
  canRedo: boolean;
  confirmClear: boolean;
  priorEntriesCount: number;
  priorEntriesNet: number;
  onCompanyChange: (val: string) => void;
  onFromDateChange: (val: string) => void;
  onToDateChange: (val: string) => void;
  onOpeningBalanceChange: (val: number) => void;
  onSearchChange: (val: string) => void;
  onNumberFormatChange: (mode: NumberFormatMode) => void;
  onToggleOpeningRow: () => void;
  onToggleAutoCategorize: () => void;
  onToggleAutoSuggestCategory: () => void;
  onToggleAutoSortByDate: () => void;
  onViewModeChange: (mode: 'table' | 'cards') => void;
  onApplyPresetRange: (preset: 'picture' | 'month' | 'all') => void;
  onAddRow: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onPrint?: () => void;
  onExportCsv: () => void;
  onImportCsv: (file: File) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetSample: () => void;
  onRequestClear: () => void;
  onConfirmClear: () => void;
  onCancelClear: () => void;
  onCarryForwardPrior: () => void;
  savedStatementsCount: number;
  onOpenSavedStatements: () => void;
  activeFilterCount?: number;
  onResetFilters?: () => void;
}

export function StatementControls({
  company,
  fromDate,
  toDate,
  openingBalance,
  searchQuery,
  numberFormat,
  baseCurrency = 'PKR',
  showOpeningRow,
  autoCategorize,
  autoSuggestCategory,
  autoSortByDate,
  viewMode,
  canUndo,
  canRedo,
  confirmClear,
  priorEntriesCount,
  priorEntriesNet,
  onCompanyChange,
  onFromDateChange,
  onToDateChange,
  onOpeningBalanceChange,
  onSearchChange,
  onNumberFormatChange,
  onToggleOpeningRow,
  onToggleAutoCategorize,
  onToggleAutoSuggestCategory,
  onToggleAutoSortByDate,
  onViewModeChange,
  onApplyPresetRange,
  onAddRow,
  onUndo,
  onRedo,
  onPrint,
  onExportCsv,
  onImportCsv,
  onExportBackup,
  onImportBackup,
  onResetSample,
  onRequestClear,
  onConfirmClear,
  onCancelClear,
  onCarryForwardPrior,
  savedStatementsCount,
  onOpenSavedStatements,
  activeFilterCount = 0,
  onResetFilters,
}: StatementControlsProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const sym = getCurrencySymbol(baseCurrency);

  return (
    <section
      aria-label="Ledger controls"
      className="no-print card-elevated mb-4 rounded-3xl p-3.5 sm:mb-5 sm:p-5"
    >
      {/* Mobile Quick Bar */}
      <div className="flex items-center gap-2 sm:hidden">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search entries"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search narration, bank..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear filter"
              className="absolute right-2.5 top-2.5 rounded-full p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileFiltersOpen((prev) => !prev)}
          aria-expanded={mobileFiltersOpen}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          <span>Options</span>
          {mobileFiltersOpen ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Primary statement parameters */}
      <div
        className={`${
          mobileFiltersOpen ? 'mt-3 grid' : 'hidden'
        } grid-cols-2 gap-3 sm:mt-0 sm:grid lg:grid-cols-12`}
      >
        <div className="col-span-2 min-w-0 lg:col-span-4">
          <label
            htmlFor="ledger-company"
            className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Account / Party Name
          </label>
          <input
            id="ledger-company"
            type="text"
            value={company}
            onChange={(e) => onCompanyChange(e.target.value)}
            placeholder="MY TRADING CO. (PVT) LTD"
            className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="min-w-0 lg:col-span-2">
          <label
            htmlFor="ledger-from"
            className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            From Date
          </label>
          <input
            id="ledger-from"
            type="date"
            value={fromDate}
            onChange={(e) => onFromDateChange(e.target.value)}
            className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark] sm:px-3 sm:text-sm"
          />
        </div>

        <div className="min-w-0 lg:col-span-2">
          <label
            htmlFor="ledger-to"
            className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            To Date
          </label>
          <input
            id="ledger-to"
            type="date"
            value={toDate}
            onChange={(e) => onToDateChange(e.target.value)}
            className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark] sm:px-3 sm:text-sm"
          />
        </div>

        <div className="col-span-2 min-w-0 sm:col-span-1 lg:col-span-2">
          <label
            htmlFor="ledger-opening"
            className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Opening Balance ({sym})
          </label>
          <input
            id="ledger-opening"
            type="number"
            step="any"
            value={Number.isFinite(openingBalance) && openingBalance !== 0 ? openingBalance : ''}
            placeholder="0"
            onChange={(e) => {
              const v = e.target.value;
              onOpeningBalanceChange(v === '' ? 0 : Number(v));
            }}
            className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-right text-sm font-semibold tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="hidden min-w-0 sm:block lg:col-span-2">
          <label
            htmlFor="ledger-search"
            className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Search Entries
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="ledger-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Narration, Inv, Bank..."
              className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear filter"
                className="absolute right-2.5 top-2.5 rounded-full p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {activeFilterCount > 0 && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>
                Clear {activeFilterCount} active {activeFilterCount === 1 ? 'filter' : 'filters'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Prior entries helper */}
      {priorEntriesCount > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-blue-50 px-4 py-2.5 text-xs text-blue-950 dark:bg-blue-950/40 dark:text-blue-200">
          <span>
            {priorEntriesCount} {priorEntriesCount === 1 ? 'entry exists' : 'entries exist'} before{' '}
            <strong className="font-semibold">{fromDate}</strong> (net{' '}
            <span className="font-mono font-semibold tabular-nums">
              {sym} {priorEntriesNet.toLocaleString('en-US')}
            </span>
            ).
          </span>
          <button
            type="button"
            onClick={onCarryForwardPrior}
            className="font-semibold text-blue-700 hover:underline dark:text-blue-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Carry forward as Opening Balance
          </button>
        </div>
      )}

      {/* Action toolbar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800 sm:mt-4 sm:gap-3 sm:pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddRow}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 sm:px-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Transaction
          </button>

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-white disabled:opacity-35 disabled:pointer-events-none dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-white disabled:opacity-35 disabled:pointer-events-none dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSavedStatements}
            title="Save current statement snapshot or open saved statements"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <span>
              Save Statement{savedStatementsCount > 0 ? ` (${savedStatementsCount})` : ''}
            </span>
          </button>

          <div
            className={`${
              mobileFiltersOpen ? 'flex' : 'hidden'
            } sm:flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs dark:border-slate-700 dark:bg-slate-950`}
          >
            <button
              type="button"
              onClick={() => onApplyPresetRange('all')}
              className={`rounded-lg px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:px-3 ${
                !fromDate && !toDate
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              All Dates
            </button>
            <button
              type="button"
              onClick={() => onApplyPresetRange('month')}
              className="rounded-lg px-2.5 py-1.5 font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white sm:px-3 whitespace-nowrap shrink-0 cursor-pointer"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => onApplyPresetRange('picture')}
              className={`rounded-lg px-2.5 py-1.5 font-medium transition-colors sm:px-3 whitespace-nowrap shrink-0 cursor-pointer ${
                fromDate === '2026-10-21' && toDate === '2026-11-10'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Oct–Nov Statement
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs dark:border-slate-700 dark:bg-slate-950"
            role="group"
            aria-label="Ledger view mode"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              Sheet
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('cards')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Cards
            </button>
          </div>

          <div
            className={`${
              mobileFiltersOpen ? 'flex' : 'hidden'
            } sm:flex flex-wrap items-center gap-2`}
          >
            <label
              title="Automatically keep ledger rows ordered chronologically by date in real-time"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer select-none whitespace-nowrap shrink-0"
            >
              <input
                type="checkbox"
                checked={autoSortByDate}
                onChange={onToggleAutoSortByDate}
                className="h-3.5 w-3.5 rounded accent-[#16a34a]"
              />
              Auto-Sort by Date
            </label>

            <label className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer select-none whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={showOpeningRow}
                onChange={onToggleOpeningRow}
                className="h-3.5 w-3.5 rounded accent-blue-700"
              />
              Opening Row
            </label>

            <label
              title="Automatically suggest or fill Narration based on historical patterns"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer select-none whitespace-nowrap shrink-0"
            >
              <input
                type="checkbox"
                checked={autoCategorize}
                onChange={onToggleAutoCategorize}
                className="h-3.5 w-3.5 rounded accent-blue-700"
              />
              AI Auto-Fill
            </label>

            <label
              title="Automatically suggest expense category (Utilities, Stationery, Food, etc.) from narration text"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer select-none whitespace-nowrap shrink-0"
            >
              <input
                type="checkbox"
                checked={autoSuggestCategory}
                onChange={onToggleAutoSuggestCategory}
                className="h-3.5 w-3.5 rounded accent-blue-700"
              />
              AI Category Suggest
            </label>

            {onPrint && (
              <button
                type="button"
                onClick={onPrint}
                title="Save / Print styled A4 PDF statement"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#16a34a] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#15803d] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print PDF
              </button>
            )}

            <div
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs dark:border-slate-700 dark:bg-slate-950"
              role="group"
              aria-label="Number display format"
            >
              {(['auto', 'whole', 'decimals'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onNumberFormatChange(mode)}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    numberFormat === mode
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {mode === 'auto' ? 'Auto' : mode === 'whole' ? 'Whole' : '.00'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer sm:hidden"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              CSV
            </button>

            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportCsv(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              title="Upload a CSV file to populate ledger entries"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Import CSV
            </button>

            <button
              type="button"
              onClick={onExportBackup}
              title="Download all ledgers as a local JSON backup file"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              Backup
            </button>

            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              title="Restore ledgers from a saved JSON backup file"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              Restore
            </button>

            <button
              type="button"
              onClick={onResetSample}
              title="Restore sample statement"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Sample
            </button>

            {!confirmClear ? (
              <button
                type="button"
                onClick={onRequestClear}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs dark:border-red-900 dark:bg-red-950/50">
                <span className="font-semibold text-red-700 dark:text-red-300 whitespace-nowrap">
                  Clear all?
                </span>
                <button
                  type="button"
                  onClick={onConfirmClear}
                  className="rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={onCancelClear}
                  className="rounded-lg px-2 py-1 font-semibold text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

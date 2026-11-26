import {
  BookmarkPlus,
  ChevronRight,
  Cloud,
  CloudOff,
  Download,
  FileDown,
  FileSpreadsheet,
  HelpCircle,
  LayoutGrid,
  Plus,
  Printer,
  QrCode,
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
import { useMemo, useRef, useState } from 'react';
import { EXPENSE_CATEGORIES } from '../data/currenciesAndTaxes';
import type {
  AppModuleId,
  ComputedLedgerRow,
  ExpenseDoc,
  FinanceSettings,
  InventoryItem,
  InvoiceDoc,
  LedgerDocument,
  LedgerEntry,
  LedgerSearchFilters,
  NumberFormatMode,
  PurchaseOrderDoc,
  QuotationDoc,
} from '../types/ledger';
import {
  countActiveLedgerFilters,
  createEmptyLedgerFilters,
} from '../utils/ledgerFormat';
import { AnalyticsView } from './AnalyticsView';
import {
  CashbookWalletSvgIcon,
  CloudBackupSvgIcon,
  CurrencyGlobeSvgIcon,
  ExpenseReceiptSvgIcon,
  InventoryBoxSvgIcon,
  InvoiceDocSvgIcon,
  MasterCrownSvgIcon,
  PurchaseOrderSvgIcon,
  QuotationSvgIcon,
  RecurringSyncSvgIcon,
  RemindersBellSvgIcon,
  ReportsChartSvgIcon,
  TaxPercentSvgIcon,
  TeamUsersSvgIcon,
} from './FinanceSvgIcons';
import { HomeDashboard } from './HomeDashboard';
import { LedgerCardList } from './LedgerCardList';
import { LedgerStatementTable } from './LedgerStatementTable';

export type MobileTab = 'home' | 'entries' | 'analytics' | 'parties' | 'more';

interface MobileAppViewProps {
  activeTab: MobileTab;
  onTabChange: (tab: MobileTab) => void;
  onSelectModule: (mod: AppModuleId) => void;
  ledger: LedgerDocument;
  ledgers: LedgerDocument[];
  activeLedgerId: string;
  businessName: string;
  isCloudSignedIn: boolean;
  isMasterAdmin?: boolean;
  isOnline: boolean;
  pendingInvitesCount: number;
  saveLabel: string;
  readOnly: boolean;
  rows: ComputedLedgerRow[];
  unfilteredRowCount?: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  invoices: InvoiceDoc[];
  quotations: QuotationDoc[];
  purchaseOrders?: PurchaseOrderDoc[];
  expenses: ExpenseDoc[];
  inventory: InventoryItem[];
  recurringCount?: number;
  overBudgetCount?: number;
  financeSettings: FinanceSettings;
  viewMode: 'table' | 'cards';
  filters: LedgerSearchFilters;
  autoCategorize: boolean;
  autoSuggestCategory: boolean;
  autoSortByDate: boolean;
  canUndo: boolean;
  canRedo: boolean;
  confirmClear: boolean;
  loadingAiRowId: string | null;
  highlightedRowId?: string | null;
  narrationSuggestions: string[];
  savedStatementsCount: number;
  onViewModeChange: (mode: 'table' | 'cards') => void;
  onFiltersChange: (next: LedgerSearchFilters) => void;
  onOpenAddSheet: (defaultKind?: 'debit' | 'credit') => void;
  onOpenBusinessTeam: () => void;
  onOpenGuide: () => void;
  onOpenSavedStatements: () => void;
  onOpenQr: () => void;
  onShareLedger?: () => Promise<boolean> | void;
  onPreviewReceipt: (imageSrc: string, title: string) => void;
  onPrint: () => void;
  onExportCsv: () => void;
  onImportCsv: (file: File) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onSelectLedger: (id: string) => void;
  onCreateLedger: (companyName: string) => void;
  onDeleteLedger: (id: string) => void;
  onCompanyChange: (val: string) => void;
  onFromDateChange: (val: string) => void;
  onToDateChange: (val: string) => void;
  onOpeningBalanceChange: (val: number) => void;
  onOpeningRemarkChange: (val: string) => void;
  onToggleOpeningRow: () => void;
  onToggleAutoCategorize: () => void;
  onToggleAutoSuggestCategory: () => void;
  onToggleAutoSortByDate: () => void;
  onNumberFormatChange: (mode: NumberFormatMode) => void;
  onApplyPresetRange: (preset: 'picture' | 'month' | 'all') => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetSample: () => void;
  onRequestClear: () => void;
  onConfirmClear: () => void;
  onCancelClear: () => void;
  onUpdateEntry: (id: string, key: keyof LedgerEntry, value: string) => void;
  onDeleteEntry: (id: string) => void;
  onInsertBelow: (afterId: string) => void;
  onMoveSameDate: (id: string, direction: 'up' | 'down') => void;
  onRequestAiSuggest: (entryId: string, serialNo: number) => void;
}

export function MobileAppView({
  activeTab,
  onTabChange,
  onSelectModule,
  ledger,
  ledgers,
  activeLedgerId,
  businessName,
  isCloudSignedIn,
  isMasterAdmin = false,
  isOnline,
  pendingInvitesCount,
  readOnly,
  rows,
  unfilteredRowCount,
  totalDebit,
  totalCredit,
  closingBalance,
  invoices,
  quotations,
  purchaseOrders = [],
  expenses,
  inventory,
  recurringCount = 0,
  overBudgetCount = 0,
  financeSettings,
  viewMode,
  filters,
  autoCategorize,
  autoSuggestCategory,
  autoSortByDate,
  canUndo,
  canRedo,
  confirmClear,
  loadingAiRowId,
  highlightedRowId = null,
  narrationSuggestions,
  savedStatementsCount,
  onViewModeChange,
  onFiltersChange,
  onOpenAddSheet,
  onOpenBusinessTeam,
  onOpenGuide,
  onOpenSavedStatements,
  onOpenQr,
  onShareLedger,
  onPreviewReceipt,
  onPrint,
  onExportCsv,
  onImportCsv,
  onExportBackup,
  onImportBackup,
  onSelectLedger,
  onCreateLedger,
  onDeleteLedger,
  onCompanyChange,
  onFromDateChange,
  onToDateChange,
  onOpeningBalanceChange,
  onOpeningRemarkChange,
  onToggleOpeningRow,
  onToggleAutoCategorize,
  onToggleAutoSuggestCategory,
  onToggleAutoSortByDate,
  onNumberFormatChange,
  onApplyPresetRange,
  onUndo,
  onRedo,
  onResetSample,
  onRequestClear,
  onConfirmClear,
  onCancelClear,
  onUpdateEntry,
  onDeleteEntry,
  onInsertBelow,
  onMoveSameDate,
  onRequestAiSuggest,
}: MobileAppViewProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [newPartyName, setNewPartyName] = useState('');
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const baseCurrency = financeSettings.baseCurrency || 'PKR';
  const activeFilterCount = countActiveLedgerFilters(filters);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(EXPENSE_CATEGORIES);
    for (const entry of ledger.entries) {
      if (entry.expenseCategory && entry.expenseCategory.trim()) {
        set.add(entry.expenseCategory.trim());
      }
    }
    return Array.from(set);
  }, [ledger.entries]);

  return (
    <div className="no-print md:hidden space-y-4">
      {activeTab === 'home' && (
        <HomeDashboard
          ledgers={ledgers}
          activeLedgerId={activeLedgerId}
          invoices={invoices}
          quotations={quotations}
          purchaseOrders={purchaseOrders}
          expenses={expenses}
          inventory={inventory}
          recurringCount={recurringCount}
          overBudgetCount={overBudgetCount}
          financeSettings={financeSettings}
          numberFormat={ledger.numberFormat}
          readOnly={readOnly}
          isOnline={isOnline}
          isCloudSignedIn={isCloudSignedIn}
          isMasterAdmin={isMasterAdmin}
          onSelectModule={onSelectModule}
          onSelectLedgerAndOpen={(id) => {
            onSelectLedger(id);
            onTabChange('entries');
          }}
          onOpenAddSheet={(kind) => onOpenAddSheet(kind)}
          onOpenBusinessTeam={onOpenBusinessTeam}
          onPreviewReceipt={onPreviewReceipt}
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsView
          ledgers={ledgers}
          invoices={invoices}
          expenses={expenses}
          financeSettings={financeSettings}
          readOnly={readOnly}
          onOpenAddSheet={() => onOpenAddSheet('debit')}
        />
      )}

      {activeTab === 'entries' && (
        <>
          <div className="card-elevated rounded-3xl p-3.5 space-y-3">
            {/* Active Party Switcher Bar */}
            <div className="flex items-center justify-between gap-2">
              <select
                aria-label="Select active party ledger"
                value={activeLedgerId}
                onChange={(e) => onSelectLedger(e.target.value)}
                className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {ledgers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.company || 'Untitled Party'} ({item.entries.length})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onTabChange('parties')}
                className="inline-flex h-9 shrink-0 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400 cursor-pointer"
              >
                Parties
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Search mobile entries"
                  value={filters.query}
                  onChange={(e) => onFiltersChange({ ...filters, query: e.target.value })}
                  placeholder="Search narration, bank, branch..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                {filters.query && (
                  <button
                    type="button"
                    onClick={() => onFiltersChange({ ...filters, query: '' })}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-2.5 rounded-full p-1 text-slate-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                aria-label="Toggle date and filter options"
                className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border cursor-pointer ${
                  filtersOpen || activeFilterCount > 0
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                {activeFilterCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-700 px-1 text-[9px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs dark:border-slate-800 dark:bg-slate-950 shrink-0">
                <button
                  type="button"
                  onClick={() => onViewModeChange('cards')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold cursor-pointer whitespace-nowrap ${
                    viewMode === 'cards'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange('table')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold cursor-pointer whitespace-nowrap ${
                    viewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  Sheet
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {viewMode === 'cards' && (
                  <button
                    type="button"
                    onClick={onPrint}
                    aria-label="Print PDF"
                    title="Print / Download A4 PDF"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#16a34a] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#4ade80] cursor-pointer shrink-0"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  aria-label="Undo"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 disabled:opacity-35 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 shrink-0"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  aria-label="Redo"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 disabled:opacity-35 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 shrink-0"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => onOpenAddSheet('debit')}
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-blue-700 px-3 text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                )}
              </div>
            </div>

            {filtersOpen && (
              <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/70">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Filter Entries
                    </span>
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onFiltersChange(createEmptyLedgerFilters())}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Clear ({activeFilterCount})
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="min-w-0">
                      <label className="mb-1 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Filter Date From
                      </label>
                      <input
                        type="date"
                        value={filters.dateFrom}
                        onChange={(e) => onFiltersChange({ ...filters, dateFrom: e.target.value })}
                        className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:[color-scheme:dark]"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="mb-1 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Filter Date To
                      </label>
                      <input
                        type="date"
                        value={filters.dateTo}
                        onChange={(e) => onFiltersChange({ ...filters, dateTo: e.target.value })}
                        className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:[color-scheme:dark]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      Category
                    </label>
                    <select
                      value={filters.category}
                      onChange={(e) => onFiltersChange({ ...filters, category: e.target.value })}
                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="">All Categories</option>
                      {availableCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="min-w-0">
                      <label className="mb-1 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Amount &gt; (Min)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={filters.minAmount}
                        onChange={(e) => onFiltersChange({ ...filters, minAmount: e.target.value })}
                        placeholder="e.g. 5000"
                        className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="mb-1 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Amount &lt; (Max)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={filters.maxAmount}
                        onChange={(e) => onFiltersChange({ ...filters, maxAmount: e.target.value })}
                        placeholder="e.g. 50000"
                        className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Statement From
                    </label>
                    <input
                      type="date"
                      value={ledger.fromDate}
                      onChange={(e) => onFromDateChange(e.target.value)}
                      className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Statement To
                    </label>
                    <input
                      type="date"
                      value={ledger.toDate}
                      onChange={(e) => onToDateChange(e.target.value)}
                      className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onApplyPresetRange('all')}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    All Dates
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyPresetRange('month')}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    This Month
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyPresetRange('picture')}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    Oct–Nov Statement
                  </button>
                </div>
              </div>
            )}
          </div>

          {viewMode === 'cards' ? (
            <LedgerCardList
              fromDate={ledger.fromDate}
              openingBalance={ledger.openingBalance}
              openingRemark={ledger.openingRemark}
              showOpeningRow={ledger.showOpeningRow}
              numberFormat={ledger.numberFormat}
              baseCurrency={baseCurrency}
              rows={rows}
              unfilteredRowCount={unfilteredRowCount}
              hasActiveFilters={activeFilterCount > 0}
              loadingAiRowId={loadingAiRowId}
              onOpeningBalanceChange={onOpeningBalanceChange}
              onOpeningRemarkChange={onOpeningRemarkChange}
              onUpdateEntry={onUpdateEntry}
              onDeleteEntry={onDeleteEntry}
              onAddRow={() => onOpenAddSheet('debit')}
              onClearFilters={() => onFiltersChange(createEmptyLedgerFilters())}
              onRequestAiSuggest={onRequestAiSuggest}
              onPreviewReceipt={onPreviewReceipt}
            />
          ) : (
            <LedgerStatementTable
              company={ledger.company}
              fromDate={ledger.fromDate}
              toDate={ledger.toDate}
              openingBalance={ledger.openingBalance}
              openingRemark={ledger.openingRemark}
              showOpeningRow={ledger.showOpeningRow}
              showSpacerRow={ledger.showSpacerRow}
              numberFormat={ledger.numberFormat}
              baseCurrency={baseCurrency}
              rows={rows}
              unfilteredRowCount={unfilteredRowCount}
              filters={filters}
              availableCategories={availableCategories}
              totalDebit={totalDebit}
              totalCredit={totalCredit}
              closingBalance={closingBalance}
              activeCell={null}
              narrationSuggestions={narrationSuggestions}
              loadingAiRowId={loadingAiRowId}
              onFiltersChange={onFiltersChange}
              onSetActiveCell={() => {}}
              onCompanyChange={onCompanyChange}
              onOpeningBalanceChange={onOpeningBalanceChange}
              onOpeningRemarkChange={onOpeningRemarkChange}
              onUpdateEntry={onUpdateEntry}
              onDeleteEntry={onDeleteEntry}
              onInsertBelow={onInsertBelow}
              onMoveSameDate={onMoveSameDate}
              onAddFirstEntry={() => onOpenAddSheet('debit')}
              onRequestAiSuggest={onRequestAiSuggest}
              onSaveStatement={onOpenSavedStatements}
              onShareLedger={onShareLedger}
              onPrint={onPrint}
              highlightedRowId={highlightedRowId}
              hideSearchToolbarOnMobile={true}
              onPreviewReceipt={onPreviewReceipt}
            />
          )}
        </>
      )}

      {activeTab === 'parties' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={onOpenBusinessTeam}
            className="surface-fintech-navy flex w-full items-center justify-between gap-3 rounded-3xl p-4 text-left text-white shadow-md cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white">
                {isCloudSignedIn ? (
                  <Cloud className="h-5 w-5 text-emerald-300" />
                ) : (
                  <CloudOff className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold">
                  {businessName}
                </div>
                <div className="text-xs font-medium text-blue-100">
                  {isCloudSignedIn
                    ? 'Cloud DB Synced · Tap to manage businesses & team'
                    : 'Sign in with Google to sync Cloud DB'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {pendingInvitesCount > 0 && (
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#0B2545]">
                  {pendingInvitesCount}
                </span>
              )}
              <ChevronRight className="h-4 w-4" />
            </div>
          </button>

          <section className="card-elevated rounded-3xl p-4">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Party Ledgers ({ledgers.length})
            </h2>
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {ledgers.map((item) => {
                const isSelected = item.id === activeLedgerId;
                return (
                  <div
                    key={item.id}
                    className="flex min-h-[54px] items-center justify-between gap-2 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLedger(item.id);
                        onTabChange('entries');
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {item.company || 'Untitled Ledger'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.entries.length} entries ·{' '}
                        {isSelected ? 'Active now' : 'Tap to open'}
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {isSelected && (
                        <span className="text-xs font-bold text-blue-700 dark:text-blue-400">
                          Active
                        </span>
                      )}
                      {ledgers.length > 1 && !readOnly && (
                        <button
                          type="button"
                          onClick={() => onDeleteLedger(item.id)}
                          aria-label={`Delete ${item.company}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 dark:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {!readOnly && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newPartyName.trim()) return;
                  onCreateLedger(newPartyName);
                  setNewPartyName('');
                  onTabChange('entries');
                }}
                className="mt-3 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={newPartyName}
                  onChange={(e) => setNewPartyName(e.target.value)}
                  placeholder="New Party / Company name..."
                  className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl bg-blue-700 px-4 text-xs font-bold text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </button>
              </form>
            )}
          </section>

          <button
            type="button"
            onClick={onOpenSavedStatements}
            className="card-elevated flex min-h-[58px] w-full items-center justify-between rounded-2xl px-4 py-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <BookmarkPlus className="h-5 w-5 text-blue-700 dark:text-blue-400" />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Saved Statements ({savedStatementsCount})
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Save snapshots or reopen past statements
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>
        </div>
      )}

      {activeTab === 'more' && (
        <div className="space-y-4">
          {/* Quick Modules Launcher */}
          <section className="card-elevated rounded-3xl p-4 space-y-2.5">
            <h3 className="font-display text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Accounting Modules
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'invoices' as const, label: 'Invoices', icon: InvoiceDocSvgIcon },
                { id: 'quotations' as const, label: 'Quotations', icon: QuotationSvgIcon },
                { id: 'purchaseOrders' as const, label: 'Purchase Orders', icon: PurchaseOrderSvgIcon },
                { id: 'cashbook' as const, label: 'Cashbook', icon: CashbookWalletSvgIcon },
                { id: 'expenses' as const, label: 'Expenses', icon: ExpenseReceiptSvgIcon },
                { id: 'inventory' as const, label: 'Inventory', icon: InventoryBoxSvgIcon },
                { id: 'recurring' as const, label: 'Recurring', icon: RecurringSyncSvgIcon },
                { id: 'reports' as const, label: 'Reports', icon: ReportsChartSvgIcon },
                { id: 'reminders' as const, label: 'Reminders', icon: RemindersBellSvgIcon },
                { id: 'currency' as const, label: 'Multi-Currency', icon: CurrencyGlobeSvgIcon },
                { id: 'tax' as const, label: 'Tax Settings', icon: TaxPercentSvgIcon },
                { id: 'backup' as const, label: 'Cloud Backup', icon: CloudBackupSvgIcon },
                ...(isCloudSignedIn && isMasterAdmin
                  ? [{ id: 'masterAdmin' as const, label: 'Master Admin', icon: MasterCrownSvgIcon }]
                  : []),
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectModule(m.id)}
                    className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs font-bold text-slate-800 hover:bg-emerald-50/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 cursor-pointer"
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card-elevated divide-y divide-slate-100 rounded-3xl px-4 dark:divide-slate-800">
            <button
              type="button"
              onClick={onOpenBusinessTeam}
              className="flex min-h-[54px] w-full items-center justify-between py-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-3 text-xs font-bold text-slate-800 dark:text-slate-100">
                <TeamUsersSvgIcon className="h-5 w-5 shrink-0" />
                Staff Access &amp; Businesses
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={onPrint}
              className="flex min-h-[54px] w-full items-center justify-between py-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-3 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Printer className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                Save / Print A4 PDF Statement
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={onOpenQr}
              className="flex min-h-[54px] w-full items-center justify-between py-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-3 text-xs font-bold text-slate-800 dark:text-slate-100">
                <QrCode className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                Share or Scan Ledger QR Code
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="flex min-h-[54px] w-full items-center justify-between py-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-3 text-xs font-bold text-slate-800 dark:text-slate-100">
                <FileSpreadsheet className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                Import Bank / Party CSV File
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={onExportCsv}
              className="flex min-h-[54px] w-full items-center justify-between py-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-3 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Download className="h-4 w-4 text-emerald-600" />
                Download CSV Statement
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={onExportBackup}
              className="flex min-h-[54px] w-full items-center justify-between py-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-3 text-xs font-bold text-slate-800 dark:text-slate-100">
                <FileDown className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                Download Full JSON Backup
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="flex min-h-[54px] w-full items-center justify-between py-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-3 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Upload className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                Restore JSON Backup
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={onOpenGuide}
              className="flex min-h-[54px] w-full items-center justify-between py-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-3 text-xs font-bold text-slate-800 dark:text-slate-100">
                <HelpCircle className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                How to Add — 4-Step Guide
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
          </section>

          <section className="card-elevated space-y-3 rounded-3xl p-4">
            <h3 className="font-display text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Ledger Preferences
            </h3>

            <label className="flex min-h-[40px] items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>Auto-Sort Entries by Date</span>
              <input
                type="checkbox"
                checked={autoSortByDate}
                onChange={onToggleAutoSortByDate}
                className="h-4 w-4 accent-[#16a34a]"
              />
            </label>

            <label className="flex min-h-[40px] items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>Show Opening Balance Row</span>
              <input
                type="checkbox"
                checked={ledger.showOpeningRow}
                onChange={onToggleOpeningRow}
                className="h-4 w-4 accent-blue-700"
              />
            </label>

            <label className="flex min-h-[40px] items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>AI Auto-Fill Narration</span>
              <input
                type="checkbox"
                checked={autoCategorize}
                onChange={onToggleAutoCategorize}
                className="h-4 w-4 accent-blue-700"
              />
            </label>

            <label className="flex min-h-[40px] items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>AI Auto-Suggest Expense Category</span>
              <input
                type="checkbox"
                checked={autoSuggestCategory}
                onChange={onToggleAutoSuggestCategory}
                className="h-4 w-4 accent-blue-700"
              />
            </label>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Number Format
              </span>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-950">
                {(['auto', 'whole', 'decimals'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onNumberFormatChange(mode)}
                    className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                      ledger.numberFormat === mode
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-500'
                    }`}
                  >
                    {mode === 'auto' ? 'Auto' : mode === 'whole' ? 'Whole' : '.00'}
                  </button>
                ))}
              </div>
            </div>

            {!readOnly && (
              <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onResetSample}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Load Sample
                </button>
                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={onRequestClear}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-50 px-3 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Ledger
                  </button>
                ) : (
                  <div className="flex w-full items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs dark:bg-red-950/60">
                    <span className="font-bold text-red-700 dark:text-red-300">
                      Clear all entries?
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={onConfirmClear}
                        className="rounded-lg bg-red-600 px-3 py-1 font-bold text-white"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={onCancelClear}
                        className="rounded-lg px-2 py-1 font-semibold text-slate-800 dark:text-white"
                      >
                        No
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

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
        </div>
      )}

      {/* Suppress unused Building2 warning if needed - actually Building2 isn't needed now */}
    </div>
  );
}

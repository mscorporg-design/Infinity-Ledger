import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import { convertCurrencyAmount, getCurrencySymbol } from '../data/currenciesAndTaxes';
import { findPakistanBank } from '../data/pakistanBanks';
import type {
  AppModuleId,
  ExpenseDoc,
  FinanceSettings,
  InventoryItem,
  InvoiceDoc,
  LedgerDocument,
  NumberFormatMode,
  PurchaseOrderDoc,
  QuotationDoc,
} from '../types/ledger';
import {
  computeLedgerStatement,
  formatAccountingNumber,
  formatStatementDate,
  parseAmount,
} from '../utils/ledgerFormat';
import { BankBadgeIcon } from './BankPickerDropdown';
import {
  ArrowRightSvgIcon,
  CashbookWalletSvgIcon,
  CashflowWaveSvgIcon,
  CloudBackupSvgIcon,
  CurrencyGlobeSvgIcon,
  ExpenseReceiptSvgIcon,
  InventoryBoxSvgIcon,
  InvoiceDocSvgIcon,
  LedgerBookSvgIcon,
  MasterCrownSvgIcon,
  PurchaseOrderSvgIcon,
  QuotationSvgIcon,
  RecurringSyncSvgIcon,
  RemindersBellSvgIcon,
  ReportsChartSvgIcon,
  TaxPercentSvgIcon,
  TeamUsersSvgIcon,
} from './FinanceSvgIcons';

interface HomeDashboardProps {
  ledgers: LedgerDocument[];
  activeLedgerId: string;
  invoices: InvoiceDoc[];
  quotations: QuotationDoc[];
  purchaseOrders?: PurchaseOrderDoc[];
  expenses: ExpenseDoc[];
  inventory: InventoryItem[];
  recurringCount?: number;
  overBudgetCount?: number;
  financeSettings: FinanceSettings;
  numberFormat: NumberFormatMode;
  readOnly: boolean;
  isOnline: boolean;
  isCloudSignedIn: boolean;
  isMasterAdmin?: boolean;
  onSelectModule: (mod: AppModuleId) => void;
  onSelectLedgerAndOpen: (ledgerId: string) => void;
  onOpenAddSheet: (defaultKind?: 'debit' | 'credit') => void;
  onOpenBusinessTeam: () => void;
  onPreviewReceipt: (imageSrc: string, title: string) => void;
}

interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  onClick: () => void;
}

export function HomeDashboard({
  ledgers,
  activeLedgerId,
  invoices,
  quotations,
  purchaseOrders = [],
  expenses,
  inventory,
  recurringCount = 0,
  overBudgetCount = 0,
  financeSettings,
  numberFormat,
  readOnly,
  isOnline,
  isCloudSignedIn,
  isMasterAdmin = false,
  onSelectModule,
  onSelectLedgerAndOpen,
  onOpenAddSheet,
  onOpenBusinessTeam,
  onPreviewReceipt,
}: HomeDashboardProps) {
  const [globalQuery, setGlobalQuery] = useState('');
  const baseCurrency = financeSettings.baseCurrency || 'PKR';
  const sym = getCurrencySymbol(baseCurrency);
  const rates = financeSettings.exchangeRates;

  // Compute global business totals and 6-month mini cashflow wave across party ledgers, invoices & expenses
  const summary = useMemo(() => {
    let totalReceivable = 0; // You Will Get
    let totalPayable = 0; // You Will Give
    let cashInflows = 0;
    let cashOutflows = 0;

    const now = new Date();
    const months: Array<{ key: string; label: string; income: number; expenses: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      months.push({
        key: `${yyyy}-${mm}`,
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        income: 0,
        expenses: 0,
      });
    }
    const monthMap = new Map(months.map((m) => [m.key, m]));

    for (const l of ledgers) {
      const st = computeLedgerStatement({
        entries: l.entries,
        fromDate: '',
        toDate: '',
        openingBalance: l.openingBalance,
        showOpeningRow: l.showOpeningRow,
      });
      if (st.closingBalance > 0) {
        totalReceivable += st.closingBalance;
      } else if (st.closingBalance < 0) {
        totalPayable += Math.abs(st.closingBalance);
      }
      for (const e of l.entries) {
        const cr = parseAmount(e.credit);
        const dr = parseAmount(e.debit);
        cashInflows += cr;
        cashOutflows += dr;
        const ym = e.date ? e.date.slice(0, 7) : '';
        const bucket = monthMap.get(ym);
        if (bucket) {
          bucket.income += cr;
          bucket.expenses += dr;
        }
      }
    }

    for (const inv of invoices) {
      if (inv.status === 'cancelled' || inv.kind === 'challan') continue;
      const converted = convertCurrencyAmount(inv.total, inv.currency, baseCurrency, rates);
      if (inv.kind === 'purchase_bill') {
        if (inv.status === 'paid') {
          cashOutflows += converted;
        } else {
          const paidPart = convertCurrencyAmount(inv.paidAmount || 0, inv.currency, baseCurrency, rates);
          cashOutflows += paidPart;
          totalPayable += Math.max(0, converted - paidPart);
        }
        continue;
      }
      if (inv.kind === 'credit_note') {
        totalReceivable = Math.max(0, totalReceivable - converted);
        continue;
      }
      if (inv.status === 'paid') {
        cashInflows += converted;
        const ym = inv.date ? inv.date.slice(0, 7) : '';
        const bucket = monthMap.get(ym);
        if (bucket) bucket.income += converted;
      } else {
        const paidPart = convertCurrencyAmount(inv.paidAmount || 0, inv.currency, baseCurrency, rates);
        cashInflows += paidPart;
        totalReceivable += Math.max(0, converted - paidPart);
      }
    }

    for (const exp of expenses) {
      const converted = convertCurrencyAmount(exp.amount, exp.currency, baseCurrency, rates);
      cashOutflows += converted;
      const ym = exp.date ? exp.date.slice(0, 7) : '';
      const bucket = monthMap.get(ym);
      if (bucket) bucket.expenses += converted;
    }

    const cashBankBalance = cashInflows - cashOutflows;
    return {
      totalReceivable,
      totalPayable,
      cashInflows: Math.round(cashInflows),
      cashOutflows: Math.round(cashOutflows),
      cashBankBalance,
      sparkline: months.map((m) => ({
        month: m.label,
        income: Math.round(m.income),
        expenses: Math.round(m.expenses),
      })),
    };
  }, [ledgers, invoices, expenses, baseCurrency, rates]);

  // Fast Global Search across all modules
  const searchHits = useMemo<SearchHit[]>(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];

    for (const l of ledgers) {
      if (l.company.toLowerCase().includes(q)) {
        hits.push({
          id: `l-${l.id}`,
          title: l.company || 'Untitled Party',
          subtitle: `${l.entries.length} entries`,
          tag: 'Party Ledger',
          onClick: () => onSelectLedgerAndOpen(l.id),
        });
      }
      for (const e of l.entries) {
        if (
          e.narration.toLowerCase().includes(q) ||
          e.remark.toLowerCase().includes(q) ||
          e.invNo.toLowerCase().includes(q) ||
          (e.branchDetail && e.branchDetail.toLowerCase().includes(q))
        ) {
          hits.push({
            id: `e-${l.id}-${e.id}`,
            title: e.narration || 'Ledger Entry',
            subtitle: `${l.company} · ${formatStatementDate(e.date)}`,
            tag: e.credit ? 'You Got' : 'You Gave',
            onClick: () => onSelectLedgerAndOpen(l.id),
          });
        }
      }
    }

    for (const inv of invoices) {
      if (
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.partyName.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `inv-${inv.id}`,
          title: `${inv.invoiceNo} — ${inv.partyName}`,
          subtitle: `${getCurrencySymbol(inv.currency)} ${inv.total.toLocaleString('en-US')} · ${inv.status}`,
          tag: 'Invoice',
          onClick: () => onSelectModule('invoices'),
        });
      }
    }

    for (const qt of quotations) {
      if (
        qt.quoteNo.toLowerCase().includes(q) ||
        qt.partyName.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `qt-${qt.id}`,
          title: `${qt.quoteNo} — ${qt.partyName}`,
          subtitle: `${getCurrencySymbol(qt.currency)} ${qt.total.toLocaleString('en-US')} · ${qt.status}`,
          tag: 'Quotation',
          onClick: () => onSelectModule('quotations'),
        });
      }
    }

    for (const exp of expenses) {
      if (
        exp.category.toLowerCase().includes(q) ||
        exp.vendor.toLowerCase().includes(q) ||
        exp.notes.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `exp-${exp.id}`,
          title: `${exp.category}${exp.vendor ? ` — ${exp.vendor}` : ''}`,
          subtitle: `${getCurrencySymbol(exp.currency)} ${exp.amount.toLocaleString('en-US')}`,
          tag: 'Expense',
          onClick: () => onSelectModule('expenses'),
        });
      }
    }

    for (const item of inventory) {
      if (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `sku-${item.id}`,
          title: `${item.name} (${item.sku})`,
          subtitle: `Stock: ${item.stock} ${item.unit}`,
          tag: 'Inventory',
          onClick: () => onSelectModule('inventory'),
        });
      }
    }

    for (const po of purchaseOrders) {
      if (
        po.poNo.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        (po.warehouse || '').toLowerCase().includes(q)
      ) {
        hits.push({
          id: `po-${po.id}`,
          title: `${po.poNo} — ${po.supplierName}`,
          subtitle: `${getCurrencySymbol(po.currency)} ${po.total.toLocaleString('en-US')} · Expected ${po.expectedDeliveryDate}`,
          tag: 'Purchase Order',
          onClick: () => onSelectModule('purchaseOrders'),
        });
      }
    }

    return hits.slice(0, 12);
  }, [
    globalQuery,
    ledgers,
    invoices,
    quotations,
    purchaseOrders,
    expenses,
    inventory,
    onSelectLedgerAndOpen,
    onSelectModule,
  ]);

  const activeLedger = useMemo(
    () => ledgers.find((l) => l.id === activeLedgerId) ?? ledgers[0],
    [ledgers, activeLedgerId]
  );

  const recentEntries = useMemo(() => {
    const combined = ledgers.flatMap((l) =>
      l.entries.map((entry) => ({
        ledgerId: l.id,
        company: l.company,
        entry,
      }))
    );
    combined.sort((a, b) => (b.entry.date || '').localeCompare(a.entry.date || ''));
    return combined.slice(0, 6);
  }, [ledgers]);

  const lowStockCount = useMemo(
    () => inventory.filter((i) => i.stock <= i.minStock).length,
    [inventory]
  );

  const MODULES: Array<{
    id: string;
    label: string;
    subtitle: string;
    icon: typeof LedgerBookSvgIcon;
    iconBg: string;
    badge?: string;
    onClick: () => void;
  }> = [
    {
      id: 'ledger',
      label: 'Parties / Ledger',
      subtitle: `${ledgers.length} accounts`,
      icon: LedgerBookSvgIcon,
      iconBg: 'bg-blue-50/90 dark:bg-blue-950/60',
      onClick: () => onSelectModule('ledger'),
    },
    {
      id: 'invoices',
      label: 'Invoices',
      subtitle: `${invoices.length} saved`,
      icon: InvoiceDocSvgIcon,
      iconBg: 'bg-emerald-50/90 dark:bg-emerald-950/50',
      onClick: () => onSelectModule('invoices'),
    },
    {
      id: 'quotations',
      label: 'Quotations',
      subtitle: `${quotations.length} estimates`,
      icon: QuotationSvgIcon,
      iconBg: 'bg-sky-50/90 dark:bg-sky-950/50',
      onClick: () => onSelectModule('quotations'),
    },
    {
      id: 'purchaseOrders',
      label: 'Purchase Orders',
      subtitle: `${purchaseOrders.length} orders · Incoming`,
      icon: PurchaseOrderSvgIcon,
      iconBg: 'bg-indigo-50/90 dark:bg-indigo-950/50',
      badge: (() => {
        const incoming = purchaseOrders.filter(
          (p) => p.status === 'ordered' || p.status === 'in_transit'
        ).length;
        return incoming > 0 ? `${incoming} incoming` : undefined;
      })(),
      onClick: () => onSelectModule('purchaseOrders'),
    },
    {
      id: 'cashbook',
      label: 'Cashbook',
      subtitle: 'Cash & PK Banks',
      icon: CashbookWalletSvgIcon,
      iconBg: 'bg-indigo-50/90 dark:bg-indigo-950/50',
      onClick: () => onSelectModule('cashbook'),
    },
    {
      id: 'expenses',
      label: 'Expenses',
      subtitle: `${expenses.length} receipts · Budgets`,
      icon: ExpenseReceiptSvgIcon,
      iconBg: 'bg-rose-50/90 dark:bg-rose-950/45',
      badge: overBudgetCount > 0 ? `${overBudgetCount} over` : undefined,
      onClick: () => onSelectModule('expenses'),
    },
    {
      id: 'inventory',
      label: 'Inventory',
      subtitle: `${inventory.length} SKUs`,
      icon: InventoryBoxSvgIcon,
      iconBg: 'bg-amber-50/90 dark:bg-amber-950/45',
      badge: lowStockCount > 0 ? `${lowStockCount} low` : undefined,
      onClick: () => onSelectModule('inventory'),
    },
    {
      id: 'recurring',
      label: 'Recurring',
      subtitle: `${recurringCount} active`,
      icon: RecurringSyncSvgIcon,
      iconBg: 'bg-violet-50/90 dark:bg-violet-950/50',
      onClick: () => onSelectModule('recurring'),
    },
    {
      id: 'reports',
      label: 'Reports',
      subtitle: 'P&L, Daybook, Tax',
      icon: ReportsChartSvgIcon,
      iconBg: 'bg-teal-50/90 dark:bg-teal-950/50',
      onClick: () => onSelectModule('reports'),
    },
    {
      id: 'reminders',
      label: 'Reminders',
      subtitle: 'WhatsApp / SMS',
      icon: RemindersBellSvgIcon,
      iconBg: 'bg-emerald-50/90 dark:bg-emerald-950/50',
      onClick: () => onSelectModule('reminders'),
    },
    {
      id: 'currency',
      label: 'Multi-Currency',
      subtitle: `Base: ${baseCurrency}`,
      icon: CurrencyGlobeSvgIcon,
      iconBg: 'bg-blue-50/90 dark:bg-blue-950/60',
      onClick: () => onSelectModule('currency'),
    },
    {
      id: 'tax',
      label: 'Tax Settings',
      subtitle: `${financeSettings.taxName} ${financeSettings.taxRate}%`,
      icon: TaxPercentSvgIcon,
      iconBg: 'bg-slate-100/90 dark:bg-slate-800/80',
      onClick: () => onSelectModule('tax'),
    },
    {
      id: 'staff',
      label: 'Staff Access',
      subtitle: 'Roles & Team',
      icon: TeamUsersSvgIcon,
      iconBg: 'bg-indigo-50/90 dark:bg-indigo-950/50',
      onClick: onOpenBusinessTeam,
    },
    {
      id: 'backup',
      label: 'Cloud Backup',
      subtitle: isCloudSignedIn && isOnline ? 'Auto-Synced' : 'Offline Ready',
      icon: CloudBackupSvgIcon,
      iconBg: 'bg-sky-50/90 dark:bg-sky-950/50',
      onClick: () => onSelectModule('backup'),
    },
    ...(isCloudSignedIn && isMasterAdmin
      ? [
          {
            id: 'masterAdmin',
            label: 'Master Admin',
            subtitle: 'All Users, Companies & Charts',
            icon: MasterCrownSvgIcon,
            iconBg: 'bg-amber-50/90 dark:bg-amber-950/50',
            badge: 'Owner',
            onClick: () => onSelectModule('masterAdmin'),
          },
        ]
      : []),
  ];

  const hasChartFlow = summary.cashInflows > 0 || summary.cashOutflows > 0;
  const totalExposure = Math.max(1, summary.totalReceivable + summary.totalPayable);
  const receivablePct = Math.round((summary.totalReceivable / totalExposure) * 100);

  return (
    <div className="no-print space-y-5">
      {/* Fast Global Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="text"
          value={globalQuery}
          onChange={(e) => setGlobalQuery(e.target.value)}
          placeholder="Fast search parties, banks, invoices, quotes, expenses, SKUs..."
          aria-label="Global fast search"
          className="h-11 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-10 text-sm font-medium text-slate-900 shadow-xs focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
        />
        {globalQuery && (
          <button
            type="button"
            onClick={() => setGlobalQuery('')}
            aria-label="Clear search"
            className="absolute right-3 top-3 rounded-full p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {globalQuery.trim() && (
          <div className="card-elevated absolute left-0 right-0 z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl p-2 shadow-xl">
            {searchHits.length === 0 ? (
              <div className="py-6 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                No matching records found for &ldquo;{globalQuery}&rdquo;
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {searchHits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      setGlobalQuery('');
                      hit.onClick();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-blue-50/70 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {hit.title}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {hit.subtitle}
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {hit.tag}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top Fintech Summary Card: Receivable, Payable & Cash/Bank Balance */}
      <section
        aria-label="Business Financial Summary"
        className="surface-fintech-navy relative overflow-hidden rounded-3xl p-5 text-white shadow-xl sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-200/90">
              Current Cash / Bank Balance ({baseCurrency})
            </div>
            <div className="mt-1 font-display text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
              {sym}{' '}
              {formatAccountingNumber(summary.cashBankBalance, numberFormat, {
                useParentheses: true,
                zeroAsDash: false,
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectModule('analytics')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-xs font-bold text-white backdrop-blur-xs hover:bg-white/25 cursor-pointer"
            >
              <CashflowWaveSvgIcon className="h-4 w-4" />
              <span>Analytics</span>
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onOpenAddSheet('debit')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-bold text-[#0B2545] shadow-md hover:bg-blue-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Entry</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onSelectModule('ledger')}
            className="flex items-center justify-between gap-3 rounded-2xl bg-slate-950/35 p-4 text-left transition-colors hover:bg-slate-950/50 cursor-pointer"
          >
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                <span>Total Receivable (You Will Get)</span>
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white sm:text-2xl">
                {sym}{' '}
                {formatAccountingNumber(summary.totalReceivable, numberFormat, {
                  zeroAsDash: false,
                })}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-blue-200" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onSelectModule('ledger')}
            className="flex items-center justify-between gap-3 rounded-2xl bg-slate-950/35 p-4 text-left transition-colors hover:bg-slate-950/50 cursor-pointer"
          >
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-red-300">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                <span>Total Payable (You Will Give)</span>
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white sm:text-2xl">
                {sym}{' '}
                {formatAccountingNumber(summary.totalPayable, numberFormat, {
                  zeroAsDash: false,
                })}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-blue-200" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Compact Live Cashflow Graph Preview Card */}
      {hasChartFlow && (
        <section
          aria-label="6-Month Cashflow Wave Preview"
          className="card-elevated rounded-3xl p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/50">
                <CashflowWaveSvgIcon className="h-6 w-6" />
              </span>
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                  Cashflow Pulse · Last 6 Months
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Inflows {sym} {summary.cashInflows.toLocaleString('en-US')} · Outflows {sym}{' '}
                  {summary.cashOutflows.toLocaleString('en-US')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectModule('analytics')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 cursor-pointer"
            >
              <span>Full Graph UI</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
            <div className="h-[135px] w-full lg:col-span-8">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={summary.sparkline}
                  margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="homePulseIn" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A34A" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#16A34A" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="homePulseOut" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => `${sym} ${Number(value ?? 0).toLocaleString('en-US')}`}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '11px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Income"
                    stroke="#16A34A"
                    strokeWidth={2.4}
                    fillOpacity={1}
                    fill="url(#homePulseIn)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Outflows"
                    stroke="#4F46E5"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#homePulseOut)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5 rounded-2xl bg-slate-50/90 p-3.5 dark:bg-slate-800/55 lg:col-span-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  Receivable Share
                </span>
                <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {receivablePct}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-rose-200/80 dark:bg-rose-950/60">
                <div
                  className="h-full rounded-full bg-[#16a34a] transition-all"
                  style={{ width: `${receivablePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>Got {sym} {summary.cashInflows.toLocaleString('en-US')}</span>
                <span>Gave {sym} {summary.cashOutflows.toLocaleString('en-US')}</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 14 Accounting Modules Custom SVG Icon Grid */}
      <section aria-label="Accounting Modules" className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Business Modules
          </h2>
          <button
            type="button"
            onClick={() => onSelectModule('analytics')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
          >
            <CashflowWaveSvgIcon className="h-4 w-4" />
            <span>Open Financial Analytics</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={mod.onClick}
                className="card-elevated group relative flex min-h-[104px] flex-col justify-between rounded-2xl p-4 text-left transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md dark:hover:border-emerald-700 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${mod.iconBg}`}
                  >
                    <Icon className="h-6 w-6" />
                  </span>
                  {mod.badge && (
                    <span className="text-[11px] font-bold text-red-600 dark:text-red-400">
                      {mod.badge}
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  <div className="font-display text-sm font-bold text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-400">
                    {mod.label}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {mod.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Party Quick View & Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="card-elevated rounded-3xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Active Party Ledger
            </h2>
            <button
              type="button"
              onClick={() => onSelectModule('ledger')}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
            >
              <span>Open Statement</span>
              <ArrowRightSvgIcon className="h-3.5 w-3.5" />
            </button>
          </div>
          {activeLedger && (
            <div className="mt-3 space-y-2.5">
              <div className="rounded-2xl bg-slate-50/90 p-3.5 dark:bg-slate-800/55">
                <div className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                  {activeLedger.company || 'Untitled Ledger'}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {activeLedger.entries.length} entries · Opening {sym}{' '}
                  {activeLedger.openingBalance.toLocaleString('en-US')}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {!readOnly && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenAddSheet('debit')}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      You Gave (Dr)
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAddSheet('credit')}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <ArrowDownLeft className="h-3.5 w-3.5" />
                      You Got (Cr)
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="card-elevated rounded-3xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 pb-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Recent Ledger Activity
            </h2>
            <button
              type="button"
              onClick={() => onSelectModule('ledger')}
              className="text-xs font-bold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
            >
              View All
            </button>
          </div>

          {recentEntries.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No transactions yet. Tap &ldquo;Add Entry&rdquo; to log your first debit or credit.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentEntries.map(({ ledgerId, company, entry }) => {
                const debitNum = parseAmount(entry.debit);
                const creditNum = parseAmount(entry.credit);
                const isCredit = creditNum > 0 && debitNum === 0;
                const amt = isCredit ? creditNum : debitNum;
                const bankObj =
                  findPakistanBank(entry.bankCode) ??
                  findPakistanBank(entry.remark.split('\n')[0]);

                return (
                  <div
                    key={`${ledgerId}-${entry.id}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLedgerAndOpen(ledgerId)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                    >
                      {bankObj ? (
                        <BankBadgeIcon bank={bankObj} size="sm" />
                      ) : (
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            isCredit
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {entry.narration || company}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {company} · {entry.date ? formatStatementDate(entry.date) : 'No date'}
                          {entry.branchDetail ? ` · ${entry.branchDetail}` : ''}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-2">
                      {entry.receiptImage && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewReceipt(
                              entry.receiptImage!,
                              entry.narration || 'Attached Receipt'
                            )
                          }
                          aria-label="Preview receipt photo"
                          className="h-7 w-7 overflow-hidden rounded-lg border border-blue-200 dark:border-blue-800 cursor-pointer"
                        >
                          <img
                            src={entry.receiptImage}
                            alt="Receipt"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      )}
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          isCredit
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {sym}{' '}
                        {formatAccountingNumber(amt, numberFormat, { zeroAsDash: false })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

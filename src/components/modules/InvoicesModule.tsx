import {
  ArrowLeft,
  BookCheck,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  FileText,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  GLOBAL_CURRENCIES,
  convertCurrencyAmount,
  getCurrencySymbol,
} from '../../data/currenciesAndTaxes';
import type {
  DocumentLineItem,
  FinanceSettings,
  InventoryItem,
  InvoiceDoc,
  InvoiceKind,
  InvoiceStatus,
} from '../../types/ledger';
import {
  INVOICE_KIND_LABELS,
  downloadTradeDocumentPdf,
} from '../../utils/pdfTradeDoc';

interface LedgerOption {
  id: string;
  company: string;
}

interface InvoicesModuleProps {
  businessName: string;
  invoices: InvoiceDoc[];
  financeSettings: FinanceSettings;
  partyNames: string[];
  inventory?: InventoryItem[];
  ledgers?: LedgerOption[];
  readOnly: boolean;
  onBackHome: () => void;
  onSaveInvoice: (inv: InvoiceDoc, isNew: boolean) => Promise<void>;
  onDeleteInvoice: (id: string) => Promise<void>;
  onPostToLedger?: (inv: InvoiceDoc, targetLedgerId: string) => Promise<void>;
}

const INVOICE_KIND_CONFIG: Array<{
  id: InvoiceKind;
  label: string;
  shortLabel: string;
  prefix: string;
  defaultTaxZero?: boolean;
}> = [
  { id: 'tax', label: 'Tax Invoice (GST)', shortLabel: 'Tax Invoice', prefix: 'INV' },
  { id: 'commercial', label: 'Commercial / Sales Invoice', shortLabel: 'Commercial', prefix: 'CINV' },
  { id: 'proforma', label: 'Proforma Invoice', shortLabel: 'Proforma', prefix: 'PI' },
  { id: 'challan', label: 'Delivery Challan / Dispatch', shortLabel: 'Delivery Challan', prefix: 'DC', defaultTaxZero: true },
  { id: 'credit_note', label: 'Credit Note (Return)', shortLabel: 'Credit Note', prefix: 'CN' },
  { id: 'debit_note', label: 'Debit Note (Charge)', shortLabel: 'Debit Note', prefix: 'DN' },
  { id: 'purchase_bill', label: 'Purchase Bill (Vendor)', shortLabel: 'Purchase Bill', prefix: 'PB' },
  { id: 'recurring', label: 'Recurring Invoice', shortLabel: 'Recurring', prefix: 'RINV' },
];

const KIND_BADGE_MAP: Record<InvoiceKind, string> = {
  tax: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  commercial: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  proforma: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  challan: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  credit_note: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  debit_note: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  purchase_bill: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  recurring: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
};

const STATUS_BADGE_MAP: Record<InvoiceStatus, string> = {
  unpaid: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  partial: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  paid: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  overdue: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  cancelled: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  const now = new Date();
  now.setDate(now.getDate() + days);
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function makeInvoiceNo(kind: InvoiceKind): string {
  const cfg = INVOICE_KIND_CONFIG.find((k) => k.id === kind);
  const prefix = cfg?.prefix || 'INV';
  return `${prefix}-${Date.now().toString().slice(-4)}`;
}

export function InvoicesModule({
  businessName,
  invoices,
  financeSettings,
  partyNames,
  inventory = [],
  ledgers = [],
  readOnly,
  onBackHome,
  onSaveInvoice,
  onDeleteInvoice,
  onPostToLedger,
}: InvoicesModuleProps) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<'all' | InvoiceKind>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPrintId, setSelectedPrintId] = useState<string | null>(null);

  const [kind, setKind] = useState<InvoiceKind>('tax');
  const [invoiceNo, setInvoiceNo] = useState(() => makeInvoiceNo('tax'));
  const [partyName, setPartyName] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [date, setDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(() => addDaysIso(15));
  const [currency, setCurrency] = useState(financeSettings.baseCurrency || 'PKR');
  const [taxRate, setTaxRate] = useState<number>(financeSettings.taxRate ?? 18);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [status, setStatus] = useState<InvoiceStatus>('unpaid');
  const [deliveryTerms, setDeliveryTerms] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<DocumentLineItem[]>([
    { id: 'li-1', description: '', qty: 1, rate: 0 },
  ]);
  const [autoPostLedger, setAutoPostLedger] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [postingInvoiceId, setPostingInvoiceId] = useState<string | null>(null);
  const [ledgerPickId, setLedgerPickId] = useState<string>(ledgers[0]?.id ?? '');

  const baseCurrency = financeSettings.baseCurrency || 'PKR';
  const baseSym = getCurrencySymbol(baseCurrency);
  const rates = financeSettings.exchangeRates;

  const stats = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let receivable = 0;
    let credits = 0;

    for (const inv of invoices) {
      if (inv.status === 'cancelled' || inv.kind === 'challan') continue;
      const amt = convertCurrencyAmount(inv.total, inv.currency, baseCurrency, rates);
      if (inv.kind === 'credit_note') {
        credits += amt;
        continue;
      }
      if (inv.kind === 'purchase_bill') continue;

      billed += amt;
      if (inv.status === 'paid') {
        collected += amt;
      } else {
        const paidPart = convertCurrencyAmount(inv.paidAmount || 0, inv.currency, baseCurrency, rates);
        collected += Math.min(amt, paidPart);
        receivable += Math.max(0, amt - paidPart);
      }
    }

    return {
      billed: Math.round(billed),
      collected: Math.round(collected),
      receivable: Math.round(receivable),
      credits: Math.round(credits),
    };
  }, [invoices, baseCurrency, rates]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (kindFilter !== 'all' && inv.kind !== kindFilter) return false;
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (q) {
        const hit =
          inv.invoiceNo.toLowerCase().includes(q) ||
          inv.partyName.toLowerCase().includes(q) ||
          (inv.poNumber || '').toLowerCase().includes(q) ||
          inv.notes.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [invoices, kindFilter, statusFilter, searchQuery]);

  const subtotal = useMemo(
    () =>
      lineItems.reduce(
        (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.rate) || 0),
        0
      ),
    [lineItems]
  );
  const safeDiscount = Math.max(0, Math.min(subtotal, Number(discountAmount) || 0));
  const taxableBase = Math.max(0, subtotal - safeDiscount);
  const taxAmount = Math.round(((taxableBase * (Number(taxRate) || 0)) / 100) * 100) / 100;
  const total = Math.round((taxableBase + taxAmount) * 100) / 100;

  const printInvoice = useMemo(
    () => invoices.find((i) => i.id === selectedPrintId) ?? null,
    [invoices, selectedPrintId]
  );

  const resetForm = (nextKind: InvoiceKind = 'tax') => {
    const cfg = INVOICE_KIND_CONFIG.find((k) => k.id === nextKind);
    setEditingId(null);
    setKind(nextKind);
    setInvoiceNo(makeInvoiceNo(nextKind));
    setPartyName('');
    setPoNumber('');
    setDate(todayIso());
    setDueDate(addDaysIso(15));
    setCurrency(financeSettings.baseCurrency || 'PKR');
    setTaxRate(cfg?.defaultTaxZero ? 0 : (financeSettings.taxRate ?? 18));
    setDiscountAmount(0);
    setPaidAmount(0);
    setStatus('unpaid');
    setDeliveryTerms('');
    setPaymentTerms('');
    setNotes('');
    setLineItems([{ id: `li-${Date.now()}`, description: '', qty: 1, rate: 0 }]);
    setAutoPostLedger(false);
    setError(null);
  };

  const handleKindChange = (nextKind: InvoiceKind) => {
    setKind(nextKind);
    if (!editingId) {
      setInvoiceNo(makeInvoiceNo(nextKind));
      const cfg = INVOICE_KIND_CONFIG.find((k) => k.id === nextKind);
      if (cfg?.defaultTaxZero) {
        setTaxRate(0);
      } else if (taxRate === 0) {
        setTaxRate(financeSettings.taxRate ?? 18);
      }
    }
  };

  const startEdit = (inv: InvoiceDoc) => {
    setEditingId(inv.id);
    setKind(inv.kind);
    setInvoiceNo(inv.invoiceNo);
    setPartyName(inv.partyName);
    setPoNumber(inv.poNumber || '');
    setDate(inv.date);
    setDueDate(inv.dueDate);
    setCurrency(inv.currency);
    setTaxRate(inv.taxRate);
    setDiscountAmount(inv.discountAmount || 0);
    setPaidAmount(inv.paidAmount || 0);
    setStatus(inv.status);
    setDeliveryTerms(inv.deliveryTerms || '');
    setPaymentTerms(inv.paymentTerms || '');
    setNotes(inv.notes || '');
    setLineItems(
      inv.lineItems.length > 0
        ? inv.lineItems.map((li) => ({ ...li }))
        : [{ id: `li-${Date.now()}`, description: '', qty: 1, rate: 0 }]
    );
    setAutoPostLedger(false);
    setError(null);
    setCreating(true);
  };

  const handleDuplicate = async (inv: InvoiceDoc) => {
    if (readOnly) return;
    const copyDoc: InvoiceDoc = {
      ...inv,
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      invoiceNo: makeInvoiceNo(inv.kind),
      date: todayIso(),
      dueDate: addDaysIso(15),
      status: 'unpaid',
      paidAmount: 0,
      postedLedgerId: '',
      updatedAt: Date.now(),
    };
    await onSaveInvoice(copyDoc, true);
    setNotice(`Duplicated as ${copyDoc.invoiceNo}.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!partyName.trim()) {
      setError('Please enter customer / party name.');
      return;
    }
    const cleanItems = lineItems.filter((i) => i.description.trim() || i.rate > 0);
    if (cleanItems.length === 0) {
      setError('Add at least one line item.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const existing = editingId ? invoices.find((i) => i.id === editingId) : undefined;
      const computedStatus: InvoiceStatus =
        paidAmount >= total && total > 0 && status === 'unpaid'
          ? 'paid'
          : paidAmount > 0 && paidAmount < total && status === 'unpaid'
            ? 'partial'
            : status;

      const inv: InvoiceDoc = {
        id: editingId || `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        invoiceNo: invoiceNo.trim() || makeInvoiceNo(kind),
        kind,
        partyName: partyName.trim(),
        date,
        dueDate,
        currency,
        taxName: financeSettings.taxName || 'GST',
        taxRate: Number(taxRate) || 0,
        status: computedStatus,
        notes: notes.trim(),
        lineItems: cleanItems,
        subtotal,
        discountAmount: safeDiscount,
        taxAmount,
        total,
        paidAmount: Math.max(0, Number(paidAmount) || 0),
        poNumber: poNumber.trim(),
        deliveryTerms: deliveryTerms.trim(),
        paymentTerms: paymentTerms.trim(),
        postedLedgerId: existing?.postedLedgerId || '',
        updatedAt: Date.now(),
      };

      await onSaveInvoice(inv, !editingId);

      if (autoPostLedger && onPostToLedger && !inv.postedLedgerId && ledgers.length > 0) {
        const matched = ledgers.find(
          (l) => l.company.trim().toLowerCase() === inv.partyName.trim().toLowerCase()
        );
        const targetId = matched?.id ?? ledgers[0]?.id;
        if (targetId) {
          await onPostToLedger(inv, targetId);
        }
      }

      setNotice(editingId ? `Updated ${inv.invoiceNo}.` : `Saved ${inv.invoiceNo}.`);
      setCreating(false);
      resetForm('tax');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleCycleStatus = async (inv: InvoiceDoc) => {
    if (readOnly) return;
    const order: InvoiceStatus[] = ['unpaid', 'partial', 'paid', 'overdue', 'cancelled'];
    const next = order[(order.indexOf(inv.status) + 1) % order.length];
    await onSaveInvoice(
      {
        ...inv,
        status: next,
        paidAmount: next === 'paid' ? inv.total : next === 'unpaid' ? 0 : inv.paidAmount || 0,
        updatedAt: Date.now(),
      },
      false
    );
  };

  const handleDownloadPdf = (inv: InvoiceDoc) => {
    const filename = downloadTradeDocumentPdf({
      businessName,
      taxRegNo: financeSettings.taxRegNo,
      docTitle: INVOICE_KIND_LABELS[inv.kind] || 'INVOICE',
      docNumber: inv.invoiceNo,
      partyLabel: inv.kind === 'purchase_bill' ? 'Vendor / Supplier' : 'Bill To / Party',
      partyName: inv.partyName,
      issueDate: inv.date,
      secondaryDateLabel: inv.kind === 'challan' ? 'Dispatch Date' : 'Due Date',
      secondaryDate: inv.dueDate,
      poNumber: inv.poNumber,
      currency: inv.currency,
      taxName: inv.taxName,
      taxRate: inv.taxRate,
      statusLabel: inv.status,
      lineItems: inv.lineItems,
      subtotal: inv.subtotal,
      discountAmount: inv.discountAmount || 0,
      taxAmount: inv.taxAmount,
      total: inv.total,
      paidAmount: inv.paidAmount || 0,
      deliveryTerms: inv.deliveryTerms,
      paymentTerms: inv.paymentTerms,
      notes: inv.notes,
    });
    setNotice(`Downloaded PDF: ${filename}`);
  };

  const handleQuickPostLedger = async (inv: InvoiceDoc, targetId: string) => {
    if (!onPostToLedger || !targetId) return;
    setError(null);
    try {
      await onPostToLedger(inv, targetId);
      const targetName = ledgers.find((l) => l.id === targetId)?.company || 'Ledger';
      setNotice(`Posted ${inv.invoiceNo} to ${targetName}.`);
      setPostingInvoiceId(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to post to ledger.');
    }
  };

  const handleAddInventoryItemToLine = (idx: number, skuId: string) => {
    const found = inventory.find((item) => item.id === skuId);
    if (!found) return;
    setLineItems((prev) =>
      prev.map((li, i) =>
        i === idx
          ? {
              ...li,
              description: found.sku ? `${found.name} (${found.sku})` : found.name,
              rate: found.unitPrice,
            }
          : li
      )
    );
  };

  return (
    <div className="space-y-5">
      {/* Module Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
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
              Invoices &amp; Trade Docs
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tax, Commercial, Proforma, Delivery Challan, Credit/Debit Notes &amp; Purchase Bills
            </p>
          </div>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={() => {
              if (!creating) {
                resetForm(kindFilter === 'all' ? 'tax' : kindFilter);
                setCreating(true);
              } else {
                setCreating(false);
                setEditingId(null);
              }
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#16a34a] px-4 text-xs font-bold text-white hover:bg-[#15803d] cursor-pointer whitespace-nowrap shrink-0"
          >
            {creating ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{creating ? 'Close Builder' : 'New Document'}</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="no-print grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-elevated rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Total Billed ({baseCurrency})
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {baseSym} {stats.billed.toLocaleString('en-US')}
          </div>
        </div>
        <div className="card-elevated rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Collected / Paid
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#16a34a] dark:text-[#4ade80]">
            {baseSym} {stats.collected.toLocaleString('en-US')}
          </div>
        </div>
        <div className="card-elevated rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Receivable Due
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {baseSym} {stats.receivable.toLocaleString('en-US')}
          </div>
        </div>
        <div className="card-elevated rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Credit Notes / Returns
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-400">
            {baseSym} {stats.credits.toLocaleString('en-US')}
          </div>
        </div>
      </div>

      {notice && (
        <div className="no-print flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span className="flex items-center gap-1.5">
            <Check className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:opacity-75 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search + Document Type Tabs + Status Filter */}
      <div className="no-print space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice #, party, PO#, notes..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-2 rounded-full p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by invoice status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | InvoiceStatus)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial Paid</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setKindFilter('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              kindFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            All ({invoices.length})
          </button>
          {INVOICE_KIND_CONFIG.map((cfg) => {
            const count = invoices.filter((i) => i.kind === cfg.id).length;
            return (
              <button
                key={cfg.id}
                type="button"
                onClick={() => setKindFilter(cfg.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  kindFilter === cfg.id
                    ? 'bg-blue-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {cfg.shortLabel}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Invoice / Trade Document Builder */}
      {creating && !readOnly && (
        <form onSubmit={handleSubmit} className="no-print card-elevated rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {editingId ? `Edit ${invoiceNo}` : 'Create New Invoice / Trade Document'}
            </h3>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {INVOICE_KIND_LABELS[kind]}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Document Type
              </label>
              <select
                value={kind}
                onChange={(e) => handleKindChange(e.target.value as InvoiceKind)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {INVOICE_KIND_CONFIG.map((cfg) => (
                  <option key={cfg.id} value={cfg.id}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Document #
              </label>
              <input
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                PO / Gate Pass / Ref #
              </label>
              <input
                type="text"
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                placeholder="Optional PO# or Truck#"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold capitalize text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="unpaid">Unpaid</option>
                <option value="partial">Partial Paid</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {kind === 'purchase_bill' ? 'Vendor / Supplier Name' : 'Customer / Party Name'}
              </label>
              <input
                type="text"
                list="invoice-party-options"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Select or type party..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <datalist id="invoice-party-options">
                {partyNames.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Issue Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {kind === 'challan' ? 'Dispatch Date' : 'Due Date'}
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {GLOBAL_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Line Items
              </span>
              <button
                type="button"
                onClick={() =>
                  setLineItems((prev) => [
                    ...prev,
                    { id: `li-${Date.now()}-${prev.length}`, description: '', qty: 1, rate: 0 },
                  ])
                }
                className="text-xs font-bold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
              >
                + Add Item
              </button>
            </div>

            {lineItems.map((item, idx) => (
              <div key={item.id} className="space-y-1.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_76px_108px_36px] items-center">
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      setLineItems((prev) =>
                        prev.map((li, i) => (i === idx ? { ...li, description: e.target.value } : li))
                      )
                    }
                    placeholder="Item or service description..."
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <div className="grid grid-cols-[1fr_1fr_36px] gap-2 sm:contents">
                    <input
                      type="number"
                      min="1"
                      value={item.qty}
                      onChange={(e) =>
                        setLineItems((prev) =>
                          prev.map((li, i) => (i === idx ? { ...li, qty: Number(e.target.value) || 0 } : li))
                        )
                      }
                      placeholder="Qty"
                      className="h-10 rounded-xl border border-slate-200 bg-white px-2 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.rate || ''}
                      onChange={(e) =>
                        setLineItems((prev) =>
                          prev.map((li, i) => (i === idx ? { ...li, rate: Number(e.target.value) || 0 } : li))
                        )
                      }
                      placeholder="Rate"
                      className="h-10 rounded-xl border border-slate-200 bg-white px-2 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={lineItems.length <= 1}
                      onClick={() => setLineItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-red-500 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {inventory.length > 0 && (
                  <div className="flex items-center gap-2">
                    <select
                      value=""
                      onChange={(e) => handleAddInventoryItemToLine(idx, e.target.value)}
                      className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <option value="">Quick-fill from Inventory SKU...</option>
                      {inventory.map((sku) => (
                        <option key={sku.id} value={sku.id}>
                          {sku.sku ? `${sku.sku} — ` : ''}{sku.name} ({getCurrencySymbol(sku.currency)} {sku.unitPrice})
                        </option>
                      ))}
                    </select>
                    <span className="ml-auto font-mono text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                      Line: {getCurrencySymbol(currency)} {((Number(item.qty) || 0) * (Number(item.rate) || 0)).toLocaleString('en-US')}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Discount, Tax, Paid Amount, Terms */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Discount ({getCurrencySymbol(currency)})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={discountAmount || ''}
                onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
                placeholder="0"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {financeSettings.taxName || 'Tax'} Rate (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Paid / Advance ({getCurrencySymbol(currency)})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={paidAmount || ''}
                onChange={(e) => setPaidAmount(Number(e.target.value) || 0)}
                placeholder="0"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Payment Terms
              </label>
              <input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="e.g. 50% Advance / Net 15"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Delivery Terms
              </label>
              <input
                type="text"
                value={deliveryTerms}
                onChange={(e) => setDeliveryTerms(e.target.value)}
                placeholder="e.g. Ex-Factory / Biltee"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Notes / Bank &amp; Dispatch Remarks
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Warranty, transport biltee#, carton count, or bank instructions..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
            <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300">
              <div>
                Subtotal:{' '}
                <strong className="font-mono tabular-nums">
                  {getCurrencySymbol(currency)} {subtotal.toLocaleString('en-US')}
                </strong>
                {safeDiscount > 0 && (
                  <>
                    {' '}· Discount:{' '}
                    <strong className="font-mono tabular-nums text-red-600 dark:text-red-400">
                      -{getCurrencySymbol(currency)} {safeDiscount.toLocaleString('en-US')}
                    </strong>
                  </>
                )}
                {' '}· Tax ({taxRate}%):{' '}
                <strong className="font-mono tabular-nums">
                  {getCurrencySymbol(currency)} {taxAmount.toLocaleString('en-US')}
                </strong>
              </div>
              <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                Grand Total:{' '}
                <span className="font-mono tabular-nums text-[#16a34a] dark:text-[#4ade80]">
                  {getCurrencySymbol(currency)} {total.toLocaleString('en-US')}
                </span>
                {paidAmount > 0 && (
                  <span className="ml-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    (Due: {getCurrencySymbol(currency)} {Math.max(0, total - paidAmount).toLocaleString('en-US')})
                  </span>
                )}
              </div>
              {!editingId && onPostToLedger && ledgers.length > 0 && (
                <label className="inline-flex items-center gap-2 pt-1 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoPostLedger}
                    onChange={(e) => setAutoPostLedger(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#16a34a]"
                  />
                  Also post entry to matching Party Ledger automatically
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#16a34a] px-5 text-xs font-bold text-white hover:bg-[#15803d] disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{saving ? 'Saving...' : editingId ? 'Update Document' : 'Save Document'}</span>
            </button>
          </div>
          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
        </form>
      )}

      {/* Printable Active Invoice / Challan / Note Sheet */}
      {printInvoice && (
        <div className="print-sheet card-elevated rounded-3xl p-6 space-y-4 border-2 border-[#16a34a]/40 dark:border-[#16a34a]/50">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <div className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {businessName}
              </div>
              {financeSettings.taxRegNo && (
                <div className="text-xs text-slate-500">NTN / Tax Reg#: {financeSettings.taxRegNo}</div>
              )}
              <div className="mt-2 text-xs font-bold uppercase tracking-wider text-[#16a34a] dark:text-[#4ade80]">
                {INVOICE_KIND_LABELS[printInvoice.kind] || printInvoice.kind} · {printInvoice.invoiceNo}
              </div>
              {printInvoice.poNumber && (
                <div className="text-[11px] text-slate-500">PO / Ref#: {printInvoice.poNumber}</div>
              )}
            </div>
            <div className="text-right text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
              <div className="font-bold text-slate-900 dark:text-white">
                {printInvoice.kind === 'purchase_bill' ? 'Vendor' : 'Bill To'}: {printInvoice.partyName}
              </div>
              <div>Issue Date: {printInvoice.date}</div>
              <div>{printInvoice.kind === 'challan' ? 'Dispatch Date' : 'Due Date'}: {printInvoice.dueDate}</div>
              {printInvoice.paymentTerms && <div>Terms: {printInvoice.paymentTerms}</div>}
              {printInvoice.deliveryTerms && <div>Delivery: {printInvoice.deliveryTerms}</div>}
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-700">
                <th className="py-2">#</th>
                <th className="py-2">Description</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Rate</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {printInvoice.lineItems.map((li, i) => (
                <tr key={li.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-2 text-slate-500">{i + 1}</td>
                  <td className="py-2 font-semibold">{li.description}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{li.qty}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{li.rate.toLocaleString('en-US')}</td>
                  <td className="py-2 text-right font-mono font-bold tabular-nums">
                    {(li.qty * li.rate).toLocaleString('en-US')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {printInvoice.notes && <div>Notes: {printInvoice.notes}</div>}
              <div className="no-print flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(printInvoice)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#16a34a] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#15803d] cursor-pointer"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  Download A4 PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  System Print
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPrintId(null)}
                  className="text-xs font-semibold text-slate-500 hover:underline cursor-pointer"
                >
                  Close Preview
                </button>
              </div>
            </div>

            <div className="text-right text-xs space-y-1">
              <div>Subtotal: {getCurrencySymbol(printInvoice.currency)} {printInvoice.subtotal.toLocaleString('en-US')}</div>
              {(printInvoice.discountAmount || 0) > 0 && (
                <div className="text-red-600 dark:text-red-400">
                  Discount: -{getCurrencySymbol(printInvoice.currency)} {(printInvoice.discountAmount || 0).toLocaleString('en-US')}
                </div>
              )}
              <div>
                {printInvoice.taxName} ({printInvoice.taxRate}%): {getCurrencySymbol(printInvoice.currency)}{' '}
                {printInvoice.taxAmount.toLocaleString('en-US')}
              </div>
              <div className="text-base font-bold text-slate-900 dark:text-white">
                Total: {getCurrencySymbol(printInvoice.currency)} {printInvoice.total.toLocaleString('en-US')}
              </div>
              {(printInvoice.paidAmount || 0) > 0 && (
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Paid: {getCurrencySymbol(printInvoice.currency)} {(printInvoice.paidAmount || 0).toLocaleString('en-US')} ·
                  Due: {getCurrencySymbol(printInvoice.currency)} {Math.max(0, printInvoice.total - (printInvoice.paidAmount || 0)).toLocaleString('en-US')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Invoices List */}
      <div className="no-print space-y-3">
        {filtered.length === 0 ? (
          <div className="card-elevated rounded-3xl p-10 text-center">
            <FileText className="mx-auto h-10 w-10 text-blue-700 dark:text-blue-400" />
            <div className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
              {invoices.length === 0 ? 'No invoices or trade documents yet' : 'No matching documents'}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Create Tax Invoices, Commercial Bills, Proforma, Delivery Challans, Credit/Debit Notes, or Purchase Bills.
            </p>
          </div>
        ) : (
          filtered.map((inv) => {
            const sym = getCurrencySymbol(inv.currency);
            const cfg = INVOICE_KIND_CONFIG.find((k) => k.id === inv.kind);
            const isPickingLedger = postingInvoiceId === inv.id;

            return (
              <div
                key={inv.id}
                className="card-elevated rounded-2xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                        {inv.invoiceNo}
                      </span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${KIND_BADGE_MAP[inv.kind] || KIND_BADGE_MAP.tax}`}>
                        {cfg?.shortLabel || inv.kind}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCycleStatus(inv)}
                        title="Tap to cycle status"
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${STATUS_BADGE_MAP[inv.status] || STATUS_BADGE_MAP.unpaid}`}
                      >
                        {inv.status}
                      </button>
                      {inv.postedLedgerId && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <BookCheck className="h-3 w-3" />
                          Posted to Ledger
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                      {inv.partyName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Date: {inv.date} · {inv.kind === 'challan' ? 'Dispatch' : 'Due'}: {inv.dueDate} · {inv.lineItems.length} item(s)
                      {inv.poNumber ? ` · PO: ${inv.poNumber}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="text-right pr-2">
                      <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                        {sym} {inv.total.toLocaleString('en-US')}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        incl. {inv.taxName} {inv.taxRate}%
                        {(inv.paidAmount || 0) > 0 && inv.status !== 'paid'
                          ? ` · Due: ${sym} ${Math.max(0, inv.total - (inv.paidAmount || 0)).toLocaleString('en-US')}`
                          : ''}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(inv)}
                      title="Download A4 PDF"
                      className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#16a34a] px-3 text-xs font-bold text-white hover:bg-[#15803d] cursor-pointer whitespace-nowrap"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      PDF
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPrintId(inv.id);
                        requestAnimationFrame(() => window.print());
                      }}
                      title="Open Print Preview"
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                    </button>

                    {!readOnly && onPostToLedger && !inv.postedLedgerId && ledgers.length > 0 && inv.kind !== 'challan' && (
                      <button
                        type="button"
                        onClick={() => {
                          const matched = ledgers.find(
                            (l) => l.company.trim().toLowerCase() === inv.partyName.trim().toLowerCase()
                          );
                          if (matched) {
                            void handleQuickPostLedger(inv, matched.id);
                          } else {
                            setLedgerPickId(ledgers[0]?.id ?? '');
                            setPostingInvoiceId(isPickingLedger ? null : inv.id);
                          }
                        }}
                        title="Post this document directly into Party Ledger"
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer whitespace-nowrap"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>Post</span>
                      </button>
                    )}

                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEdit(inv)}
                          aria-label={`Edit ${inv.invoiceNo}`}
                          title="Edit document"
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(inv)}
                          aria-label={`Duplicate ${inv.invoiceNo}`}
                          title="Duplicate document"
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteInvoice(inv.id)}
                          aria-label={`Delete ${inv.invoiceNo}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Party Ledger Picker when exact name match wasn't found */}
                {isPickingLedger && !readOnly && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                    <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                      Select Party Ledger for {inv.invoiceNo}:
                    </span>
                    <select
                      value={ledgerPickId}
                      onChange={(e) => setLedgerPickId(e.target.value)}
                      className="h-8 rounded-lg border border-emerald-300 bg-white px-2 text-xs font-semibold text-slate-900 dark:border-emerald-800 dark:bg-slate-900 dark:text-white"
                    >
                      {ledgers.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.company || 'Untitled Party'}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleQuickPostLedger(inv, ledgerPickId)}
                      className="h-8 rounded-lg bg-[#16a34a] px-3 text-xs font-bold text-white hover:bg-[#15803d] cursor-pointer"
                    >
                      Confirm Post
                    </button>
                    <button
                      type="button"
                      onClick={() => setPostingInvoiceId(null)}
                      className="h-8 rounded-lg px-2 text-xs font-semibold text-slate-500 hover:underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

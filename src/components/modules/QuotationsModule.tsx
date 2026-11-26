import {
  ArrowLeft,
  ArrowRightCircle,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileDown,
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
  QuotationDoc,
  QuotationKind,
  QuotationStatus,
} from '../../types/ledger';
import {
  QUOTATION_KIND_LABELS,
  downloadTradeDocumentPdf,
} from '../../utils/pdfTradeDoc';

interface QuotationsModuleProps {
  businessName: string;
  quotations: QuotationDoc[];
  financeSettings: FinanceSettings;
  partyNames: string[];
  inventory?: InventoryItem[];
  readOnly: boolean;
  onBackHome: () => void;
  onSaveQuotation: (quote: QuotationDoc, isNew: boolean) => Promise<void>;
  onDeleteQuotation: (id: string) => Promise<void>;
  onConvertToInvoice: (quote: QuotationDoc, targetKind?: InvoiceKind) => Promise<InvoiceDoc>;
}

const QUOTE_KIND_CONFIG: Array<{
  id: QuotationKind;
  label: string;
  shortLabel: string;
  prefix: string;
}> = [
  { id: 'quotation', label: 'Sales Quotation', shortLabel: 'Quotation', prefix: 'QT' },
  { id: 'estimate', label: 'Cost Estimate / BOQ', shortLabel: 'Estimate', prefix: 'EST' },
  { id: 'tender', label: 'Tender / RFQ Bid', shortLabel: 'Tender Bid', prefix: 'RFQ' },
  { id: 'work_order', label: 'Job / Custom Order Quote', shortLabel: 'Job Quote', prefix: 'WO' },
];

const QUOTE_STATUS_BADGE: Record<QuotationStatus, string> = {
  draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  sent: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  approved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  converted: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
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

function makeQuoteNo(kind: QuotationKind): string {
  const cfg = QUOTE_KIND_CONFIG.find((k) => k.id === kind);
  return `${cfg?.prefix || 'QT'}-${Date.now().toString().slice(-4)}`;
}

export function QuotationsModule({
  businessName,
  quotations,
  financeSettings,
  partyNames,
  inventory = [],
  readOnly,
  onBackHome,
  onSaveQuotation,
  onDeleteQuotation,
  onConvertToInvoice,
}: QuotationsModuleProps) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<'all' | QuotationKind>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPrintId, setSelectedPrintId] = useState<string | null>(null);

  const [quoteKind, setQuoteKind] = useState<QuotationKind>('quotation');
  const [quoteNo, setQuoteNo] = useState(() => makeQuoteNo('quotation'));
  const [partyName, setPartyName] = useState('');
  const [date, setDate] = useState(todayIso());
  const [validUntil, setValidUntil] = useState(() => addDaysIso(15));
  const [currency, setCurrency] = useState(financeSettings.baseCurrency || 'PKR');
  const [taxRate, setTaxRate] = useState<number>(financeSettings.taxRate ?? 18);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [status, setStatus] = useState<QuotationStatus>('sent');
  const [deliveryTerms, setDeliveryTerms] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<DocumentLineItem[]>([
    { id: 'qli-1', description: '', qty: 1, rate: 0 },
  ]);

  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const baseCurrency = financeSettings.baseCurrency || 'PKR';
  const baseSym = getCurrencySymbol(baseCurrency);
  const rates = financeSettings.exchangeRates;
  const today = todayIso();

  const stats = useMemo(() => {
    let openPipeline = 0;
    let approvedValue = 0;
    let convertedCount = 0;

    for (const qt of quotations) {
      const amt = convertCurrencyAmount(qt.total, qt.currency, baseCurrency, rates);
      if (qt.status === 'converted') {
        convertedCount += 1;
      } else if (qt.status === 'approved') {
        approvedValue += amt;
        openPipeline += amt;
      } else if (qt.status === 'draft' || qt.status === 'sent') {
        openPipeline += amt;
      }
    }

    return {
      totalCount: quotations.length,
      openPipeline: Math.round(openPipeline),
      approvedValue: Math.round(approvedValue),
      convertedCount,
    };
  }, [quotations, baseCurrency, rates]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quotations.filter((qt) => {
      const qKind = qt.quoteKind || 'quotation';
      if (kindFilter !== 'all' && qKind !== kindFilter) return false;
      if (statusFilter !== 'all' && qt.status !== statusFilter) return false;
      if (q) {
        const hit =
          qt.quoteNo.toLowerCase().includes(q) ||
          qt.partyName.toLowerCase().includes(q) ||
          qt.notes.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [quotations, kindFilter, statusFilter, searchQuery]);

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

  const printQuote = useMemo(
    () => quotations.find((q) => q.id === selectedPrintId) ?? null,
    [quotations, selectedPrintId]
  );

  const resetForm = (nextKind: QuotationKind = 'quotation') => {
    setEditingId(null);
    setQuoteKind(nextKind);
    setQuoteNo(makeQuoteNo(nextKind));
    setPartyName('');
    setDate(todayIso());
    setValidUntil(addDaysIso(15));
    setCurrency(financeSettings.baseCurrency || 'PKR');
    setTaxRate(financeSettings.taxRate ?? 18);
    setDiscountAmount(0);
    setStatus('sent');
    setDeliveryTerms('');
    setPaymentTerms('');
    setNotes('');
    setLineItems([{ id: `qli-${Date.now()}`, description: '', qty: 1, rate: 0 }]);
    setError(null);
  };

  const handleKindChange = (nextKind: QuotationKind) => {
    setQuoteKind(nextKind);
    if (!editingId) {
      setQuoteNo(makeQuoteNo(nextKind));
    }
  };

  const startEdit = (qt: QuotationDoc) => {
    setEditingId(qt.id);
    setQuoteKind(qt.quoteKind || 'quotation');
    setQuoteNo(qt.quoteNo);
    setPartyName(qt.partyName);
    setDate(qt.date);
    setValidUntil(qt.validUntil);
    setCurrency(qt.currency);
    setTaxRate(qt.taxRate);
    setDiscountAmount(qt.discountAmount || 0);
    setStatus(qt.status);
    setDeliveryTerms(qt.deliveryTerms || '');
    setPaymentTerms(qt.paymentTerms || '');
    setNotes(qt.notes || '');
    setLineItems(
      qt.lineItems.length > 0
        ? qt.lineItems.map((li) => ({ ...li }))
        : [{ id: `qli-${Date.now()}`, description: '', qty: 1, rate: 0 }]
    );
    setError(null);
    setCreating(true);
  };

  const handleDuplicate = async (qt: QuotationDoc) => {
    if (readOnly) return;
    const revisedNo = /-R\d+$/.test(qt.quoteNo)
      ? qt.quoteNo.replace(/-R(\d+)$/, (_, n) => `-R${Number(n) + 1}`)
      : `${qt.quoteNo}-R1`;
    const copyDoc: QuotationDoc = {
      ...qt,
      id: `qt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      quoteNo: revisedNo.slice(0, 58),
      date: todayIso(),
      validUntil: addDaysIso(15),
      status: 'sent',
      convertedInvoiceId: '',
      updatedAt: Date.now(),
    };
    await onSaveQuotation(copyDoc, true);
    setNotice(`Created revised quotation ${copyDoc.quoteNo}.`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!partyName.trim()) {
      setError('Enter customer / party name.');
      return;
    }
    const cleanItems = lineItems.filter((i) => i.description.trim() || i.rate > 0);
    if (cleanItems.length === 0) {
      setError('Add at least one estimate item.');
      return;
    }
    setError(null);
    const existing = editingId ? quotations.find((q) => q.id === editingId) : undefined;
    const qt: QuotationDoc = {
      id: editingId || `qt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      quoteNo: quoteNo.trim() || makeQuoteNo(quoteKind),
      quoteKind,
      partyName: partyName.trim(),
      date,
      validUntil,
      currency,
      taxName: financeSettings.taxName || 'GST',
      taxRate: Number(taxRate) || 0,
      status: existing?.status === 'converted' ? 'converted' : status,
      convertedInvoiceId: existing?.convertedInvoiceId || '',
      notes: notes.trim(),
      lineItems: cleanItems,
      subtotal,
      discountAmount: safeDiscount,
      taxAmount,
      total,
      deliveryTerms: deliveryTerms.trim(),
      paymentTerms: paymentTerms.trim(),
      updatedAt: Date.now(),
    };
    await onSaveQuotation(qt, !editingId);
    setNotice(editingId ? `Updated ${qt.quoteNo}.` : `Saved ${qt.quoteNo}.`);
    setCreating(false);
    resetForm('quotation');
  };

  const handleStatusChange = async (qt: QuotationDoc, nextStatus: QuotationStatus) => {
    if (readOnly || qt.status === 'converted') return;
    await onSaveQuotation({ ...qt, status: nextStatus, updatedAt: Date.now() }, false);
  };

  const handleOneClickConvert = async (qt: QuotationDoc, targetKind: InvoiceKind) => {
    if (readOnly || qt.status === 'converted') return;
    setConvertingId(qt.id);
    setNotice(null);
    try {
      const createdInv = await onConvertToInvoice(qt, targetKind);
      setNotice(`Converted ${qt.quoteNo} into ${createdInv.invoiceNo}.`);
    } finally {
      setConvertingId(null);
    }
  };

  const handleDownloadPdf = (qt: QuotationDoc) => {
    const qKind = qt.quoteKind || 'quotation';
    const filename = downloadTradeDocumentPdf({
      businessName,
      taxRegNo: financeSettings.taxRegNo,
      docTitle: QUOTATION_KIND_LABELS[qKind] || 'SALES QUOTATION',
      docNumber: qt.quoteNo,
      partyLabel: 'Prepared For / Party',
      partyName: qt.partyName,
      issueDate: qt.date,
      secondaryDateLabel: 'Valid Until',
      secondaryDate: qt.validUntil,
      currency: qt.currency,
      taxName: qt.taxName,
      taxRate: qt.taxRate,
      statusLabel: qt.status,
      lineItems: qt.lineItems,
      subtotal: qt.subtotal,
      discountAmount: qt.discountAmount || 0,
      taxAmount: qt.taxAmount,
      total: qt.total,
      deliveryTerms: qt.deliveryTerms,
      paymentTerms: qt.paymentTerms,
      notes: qt.notes,
    });
    setNotice(`Downloaded PDF: ${filename}`);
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
      {/* Header */}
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
              Quotations &amp; Estimates
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sales Quotes, Cost Estimates, Tender Bids &amp; Job Orders · Convert to Tax, Proforma or Challan
            </p>
          </div>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={() => {
              if (!creating) {
                resetForm(kindFilter === 'all' ? 'quotation' : kindFilter);
                setCreating(true);
              } else {
                setCreating(false);
                setEditingId(null);
              }
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            {creating ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{creating ? 'Close' : 'New Quotation'}</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="no-print grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-elevated rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Total Quotes
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {stats.totalCount}
          </div>
        </div>
        <div className="card-elevated rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Open Pipeline ({baseCurrency})
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-400">
            {baseSym} {stats.openPipeline.toLocaleString('en-US')}
          </div>
        </div>
        <div className="card-elevated rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Approved Ready
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#16a34a] dark:text-[#4ade80]">
            {baseSym} {stats.approvedValue.toLocaleString('en-US')}
          </div>
        </div>
        <div className="card-elevated rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Converted to Invoices
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {stats.convertedCount}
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

      {/* Search + Kind Tabs + Status Filter */}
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
              placeholder="Search quote #, party, notes..."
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
            aria-label="Filter by quotation status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | QuotationStatus)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="converted">Converted</option>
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
            All ({quotations.length})
          </button>
          {QUOTE_KIND_CONFIG.map((cfg) => {
            const count = quotations.filter((q) => (q.quoteKind || 'quotation') === cfg.id).length;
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

      {/* Quotation Builder / Editor */}
      {creating && !readOnly && (
        <form onSubmit={handleSave} className="no-print card-elevated rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {editingId ? `Edit ${quoteNo}` : 'Create New Quotation / Estimate'}
            </h3>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {QUOTATION_KIND_LABELS[quoteKind]}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Quote Type
              </label>
              <select
                value={quoteKind}
                onChange={(e) => handleKindChange(e.target.value as QuotationKind)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {QUOTE_KIND_CONFIG.map((cfg) => (
                  <option key={cfg.id} value={cfg.id}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Quote #
              </label>
              <input
                type="text"
                value={quoteNo}
                onChange={(e) => setQuoteNo(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Party Name
              </label>
              <input
                type="text"
                list="qt-party-options"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Customer name..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <datalist id="qt-party-options">
                {partyNames.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as QuotationStatus)}
                disabled={status === 'converted'}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold capitalize text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                {status === 'converted' && <option value="converted">Converted</option>}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Quote Date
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
                Valid Until
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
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
                Estimate Items
              </span>
              <button
                type="button"
                onClick={() =>
                  setLineItems((prev) => [
                    ...prev,
                    { id: `qli-${Date.now()}-${prev.length}`, description: '', qty: 1, rate: 0 },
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
                    placeholder="Item or service..."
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                Payment Terms
              </label>
              <input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="e.g. 50% Advance"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Delivery Lead Time
              </label>
              <input
                type="text"
                value={deliveryTerms}
                onChange={(e) => setDeliveryTerms(e.target.value)}
                placeholder="e.g. 5–7 Working Days"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Notes &amp; Terms / Specifications
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Prices valid for 15 days, packing specs, warranty notes..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Total ({financeSettings.taxName} {taxRate}% incl.):{' '}
              <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {getCurrencySymbol(currency)} {total.toLocaleString('en-US')}
              </span>
            </div>
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-700 px-5 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{editingId ? 'Update Quote' : 'Save Quote'}</span>
            </button>
          </div>
          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
        </form>
      )}

      {/* Printable Active Quotation Sheet */}
      {printQuote && (
        <div className="print-sheet card-elevated rounded-3xl p-6 space-y-4 border-2 border-blue-200 dark:border-blue-800">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <div className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {businessName}
              </div>
              {financeSettings.taxRegNo && (
                <div className="text-xs text-slate-500">NTN / Tax Reg#: {financeSettings.taxRegNo}</div>
              )}
              <div className="mt-2 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                {QUOTATION_KIND_LABELS[printQuote.quoteKind || 'quotation']} · {printQuote.quoteNo}
              </div>
            </div>
            <div className="text-right text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
              <div className="font-bold text-slate-900 dark:text-white">
                Prepared For: {printQuote.partyName}
              </div>
              <div>Date: {printQuote.date}</div>
              <div>Valid Until: {printQuote.validUntil}</div>
              {printQuote.paymentTerms && <div>Payment: {printQuote.paymentTerms}</div>}
              {printQuote.deliveryTerms && <div>Delivery: {printQuote.deliveryTerms}</div>}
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
              {printQuote.lineItems.map((li, i) => (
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
              {printQuote.notes && <div>Terms / Notes: {printQuote.notes}</div>}
              <div className="no-print flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(printQuote)}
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
              <div>Subtotal: {getCurrencySymbol(printQuote.currency)} {printQuote.subtotal.toLocaleString('en-US')}</div>
              {(printQuote.discountAmount || 0) > 0 && (
                <div className="text-red-600 dark:text-red-400">
                  Discount: -{getCurrencySymbol(printQuote.currency)} {(printQuote.discountAmount || 0).toLocaleString('en-US')}
                </div>
              )}
              <div>
                {printQuote.taxName} ({printQuote.taxRate}%): {getCurrencySymbol(printQuote.currency)}{' '}
                {printQuote.taxAmount.toLocaleString('en-US')}
              </div>
              <div className="text-base font-bold text-slate-900 dark:text-white">
                Total: {getCurrencySymbol(printQuote.currency)} {printQuote.total.toLocaleString('en-US')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quotations List */}
      <div className="no-print space-y-3">
        {filtered.length === 0 ? (
          <div className="card-elevated rounded-3xl p-10 text-center">
            <FileCheck2 className="mx-auto h-10 w-10 text-blue-700 dark:text-blue-400" />
            <div className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
              {quotations.length === 0 ? 'No quotations or estimates yet' : 'No matching quotations'}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Create Sales Quotes, Cost Estimates, Tender Bids, or Job Quotes and convert to invoices in 1 click.
            </p>
          </div>
        ) : (
          filtered.map((qt) => {
            const sym = getCurrencySymbol(qt.currency);
            const qKind = qt.quoteKind || 'quotation';
            const kindCfg = QUOTE_KIND_CONFIG.find((c) => c.id === qKind);
            const isExpired =
              Boolean(qt.validUntil) &&
              qt.validUntil < today &&
              qt.status !== 'converted' &&
              qt.status !== 'rejected';

            return (
              <div
                key={qt.id}
                className="card-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                      {qt.quoteNo}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {kindCfg?.shortLabel || 'Quotation'}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${QUOTE_STATUS_BADGE[qt.status] || QUOTE_STATUS_BADGE.sent}`}>
                      {qt.status}
                    </span>
                    {isExpired && (
                      <span className="rounded-md bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-red-600 dark:bg-red-950/50 dark:text-red-300">
                        Expired
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                    {qt.partyName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Date: {qt.date} · Valid until: {qt.validUntil} · {qt.lineItems.length} item(s)
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="pr-2 text-right font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    {sym} {qt.total.toLocaleString('en-US')}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(qt)}
                    title="Download A4 Quotation PDF"
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#16a34a] px-3 text-xs font-bold text-white hover:bg-[#15803d] cursor-pointer whitespace-nowrap"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPrintId(qt.id);
                      requestAnimationFrame(() => window.print());
                    }}
                    title="Print Preview"
                    className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 px-2.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                  </button>

                  {!readOnly && qt.status !== 'converted' && (
                    <>
                      {qt.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(qt, 'approved')}
                          title="Mark Approved"
                          className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={convertingId === qt.id}
                        onClick={() => handleOneClickConvert(qt, 'tax')}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-blue-700 px-3 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <ArrowRightCircle className="h-3.5 w-3.5" />
                        <span>{convertingId === qt.id ? 'Converting...' : '→ Tax Inv'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={convertingId === qt.id}
                        onClick={() => handleOneClickConvert(qt, 'proforma')}
                        title="Convert to Proforma Invoice"
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <span>→ Proforma</span>
                      </button>
                      <button
                        type="button"
                        disabled={convertingId === qt.id}
                        onClick={() => handleOneClickConvert(qt, 'challan')}
                        title="Convert to Delivery Challan"
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <span>→ Challan</span>
                      </button>
                    </>
                  )}

                  {!readOnly && (
                    <>
                      <button
                        type="button"
                        onClick={() => startEdit(qt)}
                        aria-label={`Edit ${qt.quoteNo}`}
                        title="Edit quotation"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(qt)}
                        aria-label={`Revise ${qt.quoteNo}`}
                        title="Create Revision (-R1)"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteQuotation(qt.id)}
                        aria-label={`Delete ${qt.quoteNo}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

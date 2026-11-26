import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileDown,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Truck,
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
  PurchaseOrderDoc,
  PurchaseOrderStatus,
} from '../../types/ledger';
import { downloadTradeDocumentPdf } from '../../utils/pdfTradeDoc';

export interface ReceivePoOptions {
  receivedDate: string;
  autoCreateMissingSkus: boolean;
}

export interface ReceivePoResult {
  bill: InvoiceDoc;
  updatedSkuCount: number;
  createdSkuCount: number;
}

interface PurchaseOrdersModuleProps {
  businessName: string;
  purchaseOrders: PurchaseOrderDoc[];
  financeSettings: FinanceSettings;
  partyNames: string[];
  supplierNames?: string[];
  inventory: InventoryItem[];
  readOnly: boolean;
  onBackHome: () => void;
  onSavePurchaseOrder: (po: PurchaseOrderDoc, isNew: boolean) => Promise<void>;
  onDeletePurchaseOrder: (id: string) => Promise<void>;
  onReceiveAndConvertToBill: (
    po: PurchaseOrderDoc,
    options: ReceivePoOptions
  ) => Promise<ReceivePoResult>;
  onOpenInvoices?: () => void;
  onOpenInventory?: () => void;
}

const PO_STATUS_CONFIG: Array<{
  id: PurchaseOrderStatus;
  label: string;
  badgeClass: string;
}> = [
  {
    id: 'draft',
    label: 'Draft',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  {
    id: 'ordered',
    label: 'Ordered',
    badgeClass: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
  {
    id: 'in_transit',
    label: 'In Transit',
    badgeClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  {
    id: 'received',
    label: 'Received',
    badgeClass: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
  },
  {
    id: 'billed',
    label: 'Billed & Stocked',
    badgeClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  {
    id: 'cancelled',
    label: 'Cancelled',
    badgeClass: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  },
];

const PO_STATUS_BADGE_MAP: Record<PurchaseOrderStatus, string> = PO_STATUS_CONFIG.reduce(
  (acc, item) => {
    acc[item.id] = item.badgeClass;
    return acc;
  },
  {} as Record<PurchaseOrderStatus, string>
);

const PO_STATUS_LABEL_MAP: Record<PurchaseOrderStatus, string> = PO_STATUS_CONFIG.reduce(
  (acc, item) => {
    acc[item.id] = item.label;
    return acc;
  },
  {} as Record<PurchaseOrderStatus, string>
);

function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function addDaysIso(days: number, fromDateStr?: string): string {
  const base = fromDateStr ? new Date(`${fromDateStr}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return todayIso();
  base.setDate(base.getDate() + days);
  return new Date(base.getTime() - base.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function makePoNo(): string {
  return `PO-${Date.now().toString().slice(-4)}`;
}

function getDaysDiff(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00`).getTime();
  const b = new Date(`${toIso}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86400000);
}

export function PurchaseOrdersModule({
  businessName,
  purchaseOrders,
  financeSettings,
  partyNames,
  supplierNames = [],
  inventory,
  readOnly,
  onBackHome,
  onSavePurchaseOrder,
  onDeletePurchaseOrder,
  onReceiveAndConvertToBill,
  onOpenInvoices,
  onOpenInventory,
}: PurchaseOrdersModuleProps) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseOrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPrintId, setSelectedPrintId] = useState<string | null>(null);

  const [poNo, setPoNo] = useState(() => makePoNo());
  const [supplierName, setSupplierName] = useState('');
  const [supplierContact, setSupplierContact] = useState('');
  const [orderDate, setOrderDate] = useState(todayIso());
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(() => addDaysIso(7));
  const [warehouse, setWarehouse] = useState('Main Warehouse');
  const [currency, setCurrency] = useState(financeSettings.baseCurrency || 'PKR');
  const [taxRate, setTaxRate] = useState<number>(financeSettings.taxRate ?? 18);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [status, setStatus] = useState<PurchaseOrderStatus>('ordered');
  const [deliveryTerms, setDeliveryTerms] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<DocumentLineItem[]>([
    { id: 'poli-1', description: '', qty: 1, rate: 0 },
  ]);

  const [saving, setSaving] = useState(false);
  const [busyPoId, setBusyPoId] = useState<string | null>(null);
  const [receiveTargetPo, setReceiveTargetPo] = useState<PurchaseOrderDoc | null>(null);
  const [receiveDate, setReceiveDate] = useState(todayIso());
  const [autoCreateMissingSkus, setAutoCreateMissingSkus] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const baseCurrency = financeSettings.baseCurrency || 'PKR';
  const baseSym = getCurrencySymbol(baseCurrency);
  const rates = financeSettings.exchangeRates;
  const today = todayIso();

  const supplierSuggestions = useMemo(() => {
    const combined = new Set<string>();
    for (const po of purchaseOrders) {
      if (po.supplierName.trim()) combined.add(po.supplierName.trim());
    }
    for (const s of supplierNames) {
      if (s.trim()) combined.add(s.trim());
    }
    for (const p of partyNames) {
      if (p.trim()) combined.add(p.trim());
    }
    return Array.from(combined);
  }, [purchaseOrders, supplierNames, partyNames]);

  const stats = useMemo(() => {
    let incomingValue = 0;
    let openIncomingCount = 0;
    let inTransitCount = 0;
    let overdueOrDueSoonCount = 0;
    let billedCount = 0;

    for (const po of purchaseOrders) {
      const amt = convertCurrencyAmount(po.total, po.currency, baseCurrency, rates);
      if (po.status === 'billed') {
        billedCount += 1;
      }
      if (po.status === 'ordered' || po.status === 'in_transit') {
        incomingValue += amt;
        openIncomingCount += 1;
        if (po.status === 'in_transit') inTransitCount += 1;
        if (po.expectedDeliveryDate) {
          const diff = getDaysDiff(today, po.expectedDeliveryDate);
          if (diff <= 3) overdueOrDueSoonCount += 1;
        }
      }
    }

    return {
      incomingValue: Math.round(incomingValue),
      openIncomingCount,
      inTransitCount,
      overdueOrDueSoonCount,
      billedCount,
    };
  }, [purchaseOrders, baseCurrency, rates, today]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return purchaseOrders.filter((po) => {
      if (statusFilter !== 'all' && po.status !== statusFilter) return false;
      if (q) {
        const hit =
          po.poNo.toLowerCase().includes(q) ||
          po.supplierName.toLowerCase().includes(q) ||
          (po.supplierContact || '').toLowerCase().includes(q) ||
          (po.warehouse || '').toLowerCase().includes(q) ||
          po.notes.toLowerCase().includes(q) ||
          po.lineItems.some(
            (li) =>
              li.description.toLowerCase().includes(q) ||
              (li.sku || '').toLowerCase().includes(q)
          );
        if (!hit) return false;
      }
      return true;
    });
  }, [purchaseOrders, statusFilter, searchQuery]);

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

  const printPo = useMemo(
    () => purchaseOrders.find((p) => p.id === selectedPrintId) ?? null,
    [purchaseOrders, selectedPrintId]
  );

  const findMatchedInventoryItem = (line: DocumentLineItem): InventoryItem | undefined => {
    if (line.inventoryItemId) {
      const byId = inventory.find((it) => it.id === line.inventoryItemId);
      if (byId) return byId;
    }
    if (line.sku && line.sku.trim()) {
      const skuLower = line.sku.trim().toLowerCase();
      const bySku = inventory.find((it) => it.sku.trim().toLowerCase() === skuLower);
      if (bySku) return bySku;
    }
    const descLower = line.description.trim().toLowerCase();
    if (descLower) {
      return inventory.find((it) => it.name.trim().toLowerCase() === descLower);
    }
    return undefined;
  };

  const resetForm = () => {
    setEditingId(null);
    setPoNo(makePoNo());
    setSupplierName('');
    setSupplierContact('');
    setOrderDate(todayIso());
    setExpectedDeliveryDate(addDaysIso(7));
    setWarehouse('Main Warehouse');
    setCurrency(financeSettings.baseCurrency || 'PKR');
    setTaxRate(financeSettings.taxRate ?? 18);
    setDiscountAmount(0);
    setStatus('ordered');
    setDeliveryTerms('');
    setPaymentTerms('');
    setNotes('');
    setLineItems([{ id: `poli-${Date.now()}`, description: '', qty: 1, rate: 0 }]);
    setError(null);
  };

  const startEdit = (po: PurchaseOrderDoc) => {
    setEditingId(po.id);
    setPoNo(po.poNo);
    setSupplierName(po.supplierName);
    setSupplierContact(po.supplierContact || '');
    setOrderDate(po.orderDate);
    setExpectedDeliveryDate(po.expectedDeliveryDate);
    setWarehouse(po.warehouse || 'Main Warehouse');
    setCurrency(po.currency);
    setTaxRate(po.taxRate);
    setDiscountAmount(po.discountAmount || 0);
    setStatus(po.status);
    setDeliveryTerms(po.deliveryTerms || '');
    setPaymentTerms(po.paymentTerms || '');
    setNotes(po.notes);
    setLineItems(
      po.lineItems.length > 0
        ? po.lineItems.map((li, idx) => ({ ...li, id: li.id || `poli-${idx}` }))
        : [{ id: `poli-${Date.now()}`, description: '', qty: 1, rate: 0 }]
    );
    setCreating(true);
    setError(null);
  };

  const startDuplicate = (po: PurchaseOrderDoc) => {
    setEditingId(null);
    setPoNo(makePoNo());
    setSupplierName(po.supplierName);
    setSupplierContact(po.supplierContact || '');
    setOrderDate(todayIso());
    setExpectedDeliveryDate(addDaysIso(7));
    setWarehouse(po.warehouse || 'Main Warehouse');
    setCurrency(po.currency);
    setTaxRate(po.taxRate);
    setDiscountAmount(po.discountAmount || 0);
    setStatus('ordered');
    setDeliveryTerms(po.deliveryTerms || '');
    setPaymentTerms(po.paymentTerms || '');
    setNotes(po.notes);
    setLineItems(
      po.lineItems.map((li, idx) => ({ ...li, id: `poli-${Date.now()}-${idx}` }))
    );
    setCreating(true);
    setError(null);
  };

  const updateLine = (idx: number, patch: Partial<DocumentLineItem>) => {
    setLineItems((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const applyInventorySkuToLine = (idx: number, skuId: string) => {
    if (!skuId) {
      updateLine(idx, { inventoryItemId: '', sku: '' });
      return;
    }
    const found = inventory.find((it) => it.id === skuId);
    if (!found) return;
    updateLine(idx, {
      inventoryItemId: found.id,
      sku: found.sku,
      unit: found.unit,
      description: found.name,
      rate: convertCurrencyAmount(
        found.unitPrice,
        found.currency,
        currency,
        financeSettings.exchangeRates
      ),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!supplierName.trim()) {
      setError('Enter supplier or vendor name.');
      return;
    }
    const cleanItems = lineItems.filter((li) => li.description.trim() !== '');
    if (cleanItems.length === 0) {
      setError('Add at least one incoming item or SKU.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const existing = editingId ? purchaseOrders.find((p) => p.id === editingId) : undefined;
      const docObj: PurchaseOrderDoc = {
        id: existing ? existing.id : `po-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        poNo: poNo.trim() || makePoNo(),
        supplierName: supplierName.trim(),
        supplierContact: supplierContact.trim(),
        orderDate,
        expectedDeliveryDate: expectedDeliveryDate || orderDate,
        receivedDate: existing?.receivedDate || '',
        warehouse: warehouse.trim(),
        currency,
        taxName: financeSettings.taxName || 'GST',
        taxRate: Number(taxRate) || 0,
        status,
        convertedBillId: existing?.convertedBillId || '',
        notes: notes.trim(),
        lineItems: cleanItems,
        subtotal: Math.round(subtotal * 100) / 100,
        discountAmount: Math.round(safeDiscount * 100) / 100,
        taxAmount,
        total,
        deliveryTerms: deliveryTerms.trim(),
        paymentTerms: paymentTerms.trim(),
        updatedAt: Date.now(),
      };
      await onSavePurchaseOrder(docObj, !existing);
      setNotice(
        existing
          ? `Purchase Order ${docObj.poNo} updated.`
          : `Purchase Order ${docObj.poNo} created for ${docObj.supplierName}.`
      );
      setCreating(false);
      resetForm();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save purchase order.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (po: PurchaseOrderDoc, nextStatus: PurchaseOrderStatus) => {
    if (readOnly) return;
    setBusyPoId(po.id);
    setError(null);
    try {
      await onSavePurchaseOrder(
        {
          ...po,
          status: nextStatus,
          receivedDate: nextStatus === 'received' && !po.receivedDate ? today : po.receivedDate,
          updatedAt: Date.now(),
        },
        false
      );
      setNotice(`${po.poNo} status updated to ${PO_STATUS_LABEL_MAP[nextStatus]}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update order status.');
    } finally {
      setBusyPoId(null);
    }
  };

  const handleConfirmReceiveAndConvert = async () => {
    if (!receiveTargetPo || readOnly) return;
    setBusyPoId(receiveTargetPo.id);
    setError(null);
    try {
      const res = await onReceiveAndConvertToBill(receiveTargetPo, {
        receivedDate: receiveDate || today,
        autoCreateMissingSkus,
      });
      const stockNotes: string[] = [];
      if (res.updatedSkuCount > 0) {
        stockNotes.push(`${res.updatedSkuCount} existing SKU(s) restocked`);
      }
      if (res.createdSkuCount > 0) {
        stockNotes.push(`${res.createdSkuCount} new SKU(s) added to Inventory`);
      }
      setNotice(
        `${receiveTargetPo.poNo} received and converted to Purchase Bill ${res.bill.invoiceNo}${
          stockNotes.length > 0 ? ` · ${stockNotes.join(', ')}` : ''
        }.`
      );
      setReceiveTargetPo(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to receive order and convert to Purchase Bill.'
      );
    } finally {
      setBusyPoId(null);
    }
  };

  const handleDownloadPdf = (po: PurchaseOrderDoc) => {
    const file = downloadTradeDocumentPdf({
      businessName,
      taxRegNo: financeSettings.taxRegNo,
      docTitle: 'PURCHASE ORDER',
      docNumber: po.poNo,
      partyLabel: 'Supplier / Vendor',
      partyName: po.supplierContact
        ? `${po.supplierName} (${po.supplierContact})`
        : po.supplierName,
      issueDate: po.orderDate,
      secondaryDateLabel: 'Expected Delivery',
      secondaryDate: po.expectedDeliveryDate,
      poNumber: po.warehouse ? `Dest: ${po.warehouse}` : undefined,
      currency: po.currency,
      taxName: po.taxName,
      taxRate: po.taxRate,
      statusLabel: PO_STATUS_LABEL_MAP[po.status],
      lineItems: po.lineItems,
      subtotal: po.subtotal,
      discountAmount: po.discountAmount,
      taxAmount: po.taxAmount,
      total: po.total,
      deliveryTerms: po.deliveryTerms,
      paymentTerms: po.paymentTerms,
      notes: po.notes,
    });
    setNotice(`Downloaded ${file}`);
  };

  return (
    <div className="no-print space-y-5">
      {/* Header */}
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
              Purchase Orders &amp; Incoming Goods
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track supplier orders &amp; expected delivery dates · Convert received POs to Purchase Bills &amp; restock Inventory
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenInvoices && (
            <button
              type="button"
              onClick={onOpenInvoices}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              <span>Purchase Bills</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                if (!creating) resetForm();
                setCreating((v) => !v);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{creating ? 'Close Form' : 'New Purchase Order'}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-fintech-navy rounded-2xl p-4 text-white">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-200">
            Incoming Goods Value
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums sm:text-2xl">
            {baseSym} {stats.incomingValue.toLocaleString('en-US')}
          </div>
          <div className="mt-0.5 text-[11px] text-blue-200">
            {stats.openIncomingCount} open order{stats.openIncomingCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>In Transit</span>
            <Truck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-indigo-700 dark:text-indigo-300 sm:text-2xl">
            {stats.inTransitCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Dispatched by supplier
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>Delivery Alerts</span>
            <CalendarClock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div
            className={`mt-1 font-mono text-xl font-bold tabular-nums sm:text-2xl ${
              stats.overdueOrDueSoonCount > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {stats.overdueOrDueSoonCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Overdue or due within 3 days
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>Received &amp; Billed</span>
            <PackageCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 sm:text-2xl">
            {stats.billedCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Stock &amp; Purchase Bills synced
          </div>
        </div>
      </div>

      {/* Notifications */}
      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <div className="flex items-center gap-3">
            {onOpenInvoices && (
              <button
                type="button"
                onClick={onOpenInvoices}
                className="font-bold text-emerald-900 underline dark:text-emerald-200 cursor-pointer"
              >
                View Purchase Bills
              </button>
            )}
            {onOpenInventory && (
              <button
                type="button"
                onClick={onOpenInventory}
                className="font-bold text-emerald-900 underline dark:text-emerald-200 cursor-pointer"
              >
                View Inventory
              </button>
            )}
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="font-bold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Receive & Convert Confirmation Modal */}
      {receiveTargetPo && (
        <section
          aria-label="Receive Purchase Order and Convert to Purchase Bill"
          className="card-elevated rounded-3xl border-2 border-emerald-500/60 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <PackageCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Receive Goods &amp; Convert {receiveTargetPo.poNo} to Purchase Bill
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Supplier: <strong>{receiveTargetPo.supplierName}</strong> · Total{' '}
                <strong>
                  {getCurrencySymbol(receiveTargetPo.currency)}{' '}
                  {receiveTargetPo.total.toLocaleString('en-US')}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReceiveTargetPo(null)}
              aria-label="Close receive confirmation"
              className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Actual Received Date
              </label>
              <input
                type="date"
                value={receiveDate}
                onChange={(e) => setReceiveDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoCreateMissingSkus}
                  onChange={(e) => setAutoCreateMissingSkus(e.target.checked)}
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                <span>Auto-create new Inventory SKUs for unlisted items</span>
              </label>
            </div>
          </div>

          {/* Inventory Impact Preview */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Automatic Inventory Stock Update Preview
            </div>
            <div className="space-y-1.5">
              {receiveTargetPo.lineItems.map((li) => {
                const matched = findMatchedInventoryItem(li);
                const addQty = Math.max(0, Number(li.qty) || 0);
                return (
                  <div
                    key={li.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {li.description}
                      </span>
                      {(matched?.sku || li.sku) && (
                        <span className="ml-2 font-mono text-[10px] text-slate-500">
                          [{matched?.sku || li.sku}]
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[11px] font-bold tabular-nums">
                      {matched ? (
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {matched.stock} → {matched.stock + addQty} {matched.unit} (+{addQty})
                        </span>
                      ) : autoCreateMissingSkus ? (
                        <span className="text-blue-700 dark:text-blue-400">
                          New SKU created · Stock: {addQty} {li.unit || 'pcs'}
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          Not in Inventory (bill only)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setReceiveTargetPo(null)}
              className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyPoId === receiveTargetPo.id}
              onClick={() => void handleConfirmReceiveAndConvert()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>
                {busyPoId === receiveTargetPo.id
                  ? 'Processing Receipt...'
                  : 'Confirm Receipt, Update Inventory & Create Purchase Bill'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Search & Status Filters */}
      <div className="card-elevated rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              All ({purchaseOrders.length})
            </button>
            {PO_STATUS_CONFIG.map((st) => {
              const count = purchaseOrders.filter((p) => p.status === st.id).length;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    statusFilter === st.id
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {st.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PO#, supplier, SKU, warehouse..."
              aria-label="Search purchase orders"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Create / Edit Purchase Order Form */}
      {creating && !readOnly && (
        <form onSubmit={handleSubmit} className="card-elevated rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {editingId ? `Edit Purchase Order (${poNo})` : 'Create Purchase Order'}
            </h3>
            <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              {PO_STATUS_LABEL_MAP[status]}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                PO Number
              </label>
              <input
                type="text"
                value={poNo}
                onChange={(e) => setPoNo(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Supplier / Vendor Name
              </label>
              <input
                list="po-supplier-list"
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Select or type supplier name"
                required
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <datalist id="po-supplier-list">
                {supplierSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Supplier Contact / Phone
              </label>
              <input
                type="text"
                value={supplierContact}
                onChange={(e) => setSupplierContact(e.target.value)}
                placeholder="Phone, WhatsApp or Email"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Receiving Warehouse / Location
              </label>
              <input
                type="text"
                value={warehouse}
                onChange={(e) => setWarehouse(e.target.value)}
                placeholder="e.g. Main Warehouse, Godown #2"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Order Date
              </label>
              <input
                type="date"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Expected Delivery Date
                </label>
                <div className="flex items-center gap-1">
                  {[3, 7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setExpectedDeliveryDate(addDaysIso(d, orderDate))}
                      className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-blue-100 hover:text-blue-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                    >
                      +{d}d
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Currency &amp; {financeSettings.taxName || 'Tax'} %
              </label>
              <div className="flex gap-1.5">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {GLOBAL_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={taxRate}
                  onChange={(e) => setTaxRate(Number(e.target.value))}
                  aria-label="Tax rate percent"
                  className="h-10 w-20 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Order Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PurchaseOrderStatus)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {PO_STATUS_CONFIG.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Line Items + Inventory Quick-Pick */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Incoming Goods / SKU Line Items
              </span>
              <button
                type="button"
                onClick={() =>
                  setLineItems((prev) => [
                    ...prev,
                    { id: `poli-${Date.now()}-${prev.length}`, description: '', qty: 1, rate: 0 },
                  ])
                }
                className="text-xs font-bold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
              >
                + Add Line Item
              </button>
            </div>

            {lineItems.map((li, idx) => (
              <div
                key={li.id}
                className="grid grid-cols-12 gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-2 dark:border-slate-800 dark:bg-slate-950/40"
              >
                {inventory.length > 0 && (
                  <select
                    aria-label="Link inventory SKU"
                    value={li.inventoryItemId || ''}
                    onChange={(e) => applyInventorySkuToLine(idx, e.target.value)}
                    className="col-span-12 sm:col-span-4 h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <option value="">-- Link Inventory SKU (optional) --</option>
                    {inventory.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.sku} · {it.name} (Stock: {it.stock} {it.unit})
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="text"
                  value={li.description}
                  onChange={(e) => updateLine(idx, { description: e.target.value })}
                  placeholder="Item / Material Description"
                  className={`${
                    inventory.length > 0 ? 'col-span-12 sm:col-span-4' : 'col-span-12 sm:col-span-6'
                  } h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white`}
                />

                <input
                  type="number"
                  min="0"
                  step="any"
                  value={li.qty}
                  onChange={(e) => updateLine(idx, { qty: Number(e.target.value) })}
                  placeholder="Qty"
                  aria-label="Quantity"
                  className="col-span-5 sm:col-span-1 h-9 rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />

                <input
                  type="number"
                  min="0"
                  step="any"
                  value={li.rate}
                  onChange={(e) => updateLine(idx, { rate: Number(e.target.value) })}
                  placeholder="Unit Cost"
                  aria-label="Unit cost rate"
                  className="col-span-5 sm:col-span-2 h-9 rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />

                <button
                  type="button"
                  disabled={lineItems.length <= 1}
                  onClick={() => setLineItems((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove line item"
                  className="col-span-2 sm:col-span-1 flex h-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:border-slate-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Supplier Discount ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Delivery Terms / Courier
              </label>
              <input
                type="text"
                value={deliveryTerms}
                onChange={(e) => setDeliveryTerms(e.target.value)}
                placeholder="e.g. Ex-Works, Bilal Goods Cargo"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Payment Terms
              </label>
              <input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="e.g. Net 15 Days, Advance 50%"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Receiving instructions, packaging or inspection notes..."
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <div className="flex flex-wrap items-center justify-end gap-3 text-xs font-semibold tabular-nums">
              <span className="text-slate-500">
                Subtotal: {getCurrencySymbol(currency)} {subtotal.toLocaleString('en-US')}
              </span>
              {safeDiscount > 0 && (
                <span className="text-red-600">
                  -{getCurrencySymbol(currency)} {safeDiscount.toLocaleString('en-US')}
                </span>
              )}
              <span className="text-slate-500">
                Tax: {getCurrencySymbol(currency)} {taxAmount.toLocaleString('en-US')}
              </span>
              <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                Total: {getCurrencySymbol(currency)} {total.toLocaleString('en-US')}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                resetForm();
              }}
              className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-xl bg-blue-700 px-5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Update Purchase Order' : 'Save Purchase Order'}
            </button>
          </div>
        </form>
      )}

      {/* Printable A4 Preview */}
      {printPo && (
        <section className="card-elevated rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                {businessName} · PURCHASE ORDER
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {printPo.poNo} — {printPo.supplierName}
              </h3>
              <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>Order Date: {printPo.orderDate}</span>
                <span>Expected Delivery: {printPo.expectedDeliveryDate}</span>
                {printPo.warehouse && <span>Destination: {printPo.warehouse}</span>}
                {printPo.supplierContact && <span>Contact: {printPo.supplierContact}</span>}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadPdf(printPo)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-700 px-3 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={() => setSelectedPrintId(null)}
                className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">SKU</th>
                  <th className="py-2 pr-2">Item Description</th>
                  <th className="py-2 pr-2 text-right">Qty</th>
                  <th className="py-2 pr-2 text-right">Unit Cost</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {printPo.lineItems.map((li, idx) => (
                  <tr key={li.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2 pr-2 font-mono text-slate-500">{idx + 1}</td>
                    <td className="py-2 pr-2 font-mono text-slate-500">{li.sku || '—'}</td>
                    <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-white">
                      {li.description}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono tabular-nums">
                      {li.qty} {li.unit || ''}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono tabular-nums">
                      {getCurrencySymbol(printPo.currency)} {li.rate.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 text-right font-mono font-bold tabular-nums">
                      {getCurrencySymbol(printPo.currency)}{' '}
                      {(li.qty * li.rate).toLocaleString('en-US')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
            <div className="space-y-0.5 text-slate-500 dark:text-slate-400">
              {printPo.paymentTerms && <div>Payment: {printPo.paymentTerms}</div>}
              {printPo.deliveryTerms && <div>Delivery: {printPo.deliveryTerms}</div>}
              {printPo.notes && <div>Notes: {printPo.notes}</div>}
            </div>
            <div className="text-right space-y-0.5 tabular-nums">
              <div className="text-slate-500">
                Subtotal: {getCurrencySymbol(printPo.currency)} {printPo.subtotal.toLocaleString('en-US')}
              </div>
              {(printPo.discountAmount ?? 0) > 0 && (
                <div className="text-red-600">
                  Discount: -{getCurrencySymbol(printPo.currency)}{' '}
                  {(printPo.discountAmount ?? 0).toLocaleString('en-US')}
                </div>
              )}
              <div className="text-slate-500">
                {printPo.taxName} ({printPo.taxRate}%): {getCurrencySymbol(printPo.currency)}{' '}
                {printPo.taxAmount.toLocaleString('en-US')}
              </div>
              <div className="font-mono text-base font-bold text-slate-900 dark:text-white">
                Grand Total: {getCurrencySymbol(printPo.currency)} {printPo.total.toLocaleString('en-US')}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Purchase Orders List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="card-elevated rounded-3xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            {purchaseOrders.length === 0
              ? 'No purchase orders yet. Click "New Purchase Order" to track supplier orders and incoming inventory.'
              : 'No purchase orders match your current filter.'}
          </div>
        ) : (
          filtered.map((po) => {
            const poSym = getCurrencySymbol(po.currency);
            const isOpenOrder = po.status === 'draft' || po.status === 'ordered' || po.status === 'in_transit';
            const deliveryDiff = po.expectedDeliveryDate
              ? getDaysDiff(today, po.expectedDeliveryDate)
              : null;

            let deliveryBadge: { text: string; className: string } | null = null;
            if (po.status === 'billed' || po.status === 'received') {
              deliveryBadge = {
                text: po.receivedDate ? `Received ${po.receivedDate}` : 'Goods Received',
                className:
                  'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
              };
            } else if (isOpenOrder && deliveryDiff !== null) {
              if (deliveryDiff < 0) {
                deliveryBadge = {
                  text: `Overdue by ${Math.abs(deliveryDiff)}d`,
                  className: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
                };
              } else if (deliveryDiff === 0) {
                deliveryBadge = {
                  text: 'Expected Today',
                  className: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
                };
              } else if (deliveryDiff <= 3) {
                deliveryBadge = {
                  text: `Due in ${deliveryDiff}d`,
                  className: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
                };
              } else {
                deliveryBadge = {
                  text: `Due in ${deliveryDiff}d`,
                  className: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
                };
              }
            }

            const totalUnits = po.lineItems.reduce((s, l) => s + (Number(l.qty) || 0), 0);

            return (
              <div key={po.id} className="card-elevated rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                        {po.poNo}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${PO_STATUS_BADGE_MAP[po.status]}`}
                      >
                        {PO_STATUS_LABEL_MAP[po.status]}
                      </span>
                      {deliveryBadge && (
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${deliveryBadge.className}`}
                        >
                          {deliveryBadge.text}
                        </span>
                      )}
                    </div>

                    <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {po.supplierName}
                      {po.supplierContact && (
                        <span className="ml-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                          · {po.supplierContact}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Ordered: {po.orderDate}</span>
                      <span>· Expected Delivery: {po.expectedDeliveryDate}</span>
                      {po.warehouse && <span>· Warehouse: {po.warehouse}</span>}
                      <span>
                        · {po.lineItems.length} item{po.lineItems.length === 1 ? '' : 's'} (
                        {totalUnits} units)
                      </span>
                    </div>

                    {po.lineItems.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {po.lineItems.slice(0, 4).map((li) => (
                          <span
                            key={li.id}
                            className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {li.sku ? `${li.sku}: ` : ''}
                            {li.description} × {li.qty}
                          </span>
                        ))}
                        {po.lineItems.length > 4 && (
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800">
                            +{po.lineItems.length - 4} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                      {poSym} {po.total.toLocaleString('en-US')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {po.taxName} {po.taxRate}%
                    </div>
                  </div>
                </div>

                {/* Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!readOnly && po.status === 'draft' && (
                      <button
                        type="button"
                        disabled={busyPoId === po.id}
                        onClick={() => void handleQuickStatus(po, 'ordered')}
                        className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 cursor-pointer"
                      >
                        Mark Ordered
                      </button>
                    )}

                    {!readOnly && (po.status === 'draft' || po.status === 'ordered') && (
                      <button
                        type="button"
                        disabled={busyPoId === po.id}
                        onClick={() => void handleQuickStatus(po, 'in_transit')}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer"
                      >
                        <Truck className="h-3 w-3" />
                        <span>Mark In Transit</span>
                      </button>
                    )}

                    {!readOnly && po.status !== 'billed' && po.status !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={busyPoId === po.id}
                        onClick={() => {
                          setReceiveTargetPo(po);
                          setReceiveDate(todayIso());
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        <span>Receive &amp; Convert to Purchase Bill</span>
                      </button>
                    )}

                    {po.status === 'billed' && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <FileCheck2 className="h-3.5 w-3.5" />
                        <span>Purchase Bill Created &amp; Stock Added</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(po)}
                      title="Download PO A4 PDF"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <FileDown className="h-3.5 w-3.5 text-emerald-600" />
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedPrintId(po.id)}
                      title="Print Preview"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>

                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() => startDuplicate(po)}
                          title="Duplicate Purchase Order"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(po)}
                          title="Edit Purchase Order"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeletePurchaseOrder(po.id)}
                          title="Delete Purchase Order"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-slate-700 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

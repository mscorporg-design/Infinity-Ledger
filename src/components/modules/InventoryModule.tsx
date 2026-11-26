import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { GLOBAL_CURRENCIES, convertCurrencyAmount, getCurrencySymbol } from '../../data/currenciesAndTaxes';
import type { FinanceSettings, InventoryItem } from '../../types/ledger';

interface InventoryModuleProps {
  inventory: InventoryItem[];
  financeSettings: FinanceSettings;
  readOnly: boolean;
  onBackHome: () => void;
  onSaveItem: (item: InventoryItem, isNew: boolean) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
}

export function InventoryModule({
  inventory,
  financeSettings,
  readOnly,
  onBackHome,
  onSaveItem,
  onDeleteItem,
}: InventoryModuleProps) {
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [stock, setStock] = useState('10');
  const [minStock, setMinStock] = useState('5');
  const [unit, setUnit] = useState('pcs');
  const [unitPrice, setUnitPrice] = useState('');
  const [currency, setCurrency] = useState(financeSettings.baseCurrency || 'PKR');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const baseSym = getCurrencySymbol(financeSettings.baseCurrency);

  const stats = useMemo(() => {
    let lowCount = 0;
    let totalValue = 0;
    let totalUnits = 0;
    for (const item of inventory) {
      if (item.stock <= item.minStock) lowCount += 1;
      totalUnits += item.stock;
      const convertedPrice = convertCurrencyAmount(
        item.unitPrice,
        item.currency,
        financeSettings.baseCurrency,
        financeSettings.exchangeRates
      );
      totalValue += item.stock * convertedPrice;
    }
    return { lowCount, totalValue: Math.round(totalValue), totalUnits };
  }, [inventory, financeSettings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inventory.filter((item) => {
      if (lowStockOnly && item.stock > item.minStock) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [inventory, query, lowStockOnly]);

  const resetForm = () => {
    setSku(`SKU-${Date.now().toString().slice(-4)}`);
    setName('');
    setCategory('General');
    setStock('10');
    setMinStock('5');
    setUnit('pcs');
    setUnitPrice('');
    setCurrency(financeSettings.baseCurrency || 'PKR');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!name.trim()) {
      setError('Enter product name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const item: InventoryItem = {
        id: `sku-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sku: sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
        name: name.trim(),
        category: category.trim() || 'General',
        stock: Math.max(0, Number(stock) || 0),
        minStock: Math.max(0, Number(minStock) || 0),
        unit: unit.trim() || 'pcs',
        unitPrice: Math.max(0, Number(unitPrice) || 0),
        currency,
        updatedAt: Date.now(),
      };
      await onSaveItem(item, true);
      setCreating(false);
      resetForm();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save inventory item.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustStock = async (item: InventoryItem, delta: number) => {
    if (readOnly) return;
    const nextStock = Math.max(0, item.stock + delta);
    if (nextStock === item.stock) return;
    await onSaveItem({ ...item, stock: nextStock, updatedAt: Date.now() }, false);
  };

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
              Inventory &amp; Stock Control
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Products, SKUs, stock valuation &amp; low-stock alerts
            </p>
          </div>
        </div>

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
            <span>{creating ? 'Close' : 'Add Product / SKU'}</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-fintech-navy rounded-2xl p-4 text-white">
          <div className="text-xs font-semibold text-blue-200">Total Stock Value</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {baseSym} {stats.totalValue.toLocaleString('en-US')}
          </div>
          <div className="mt-0.5 text-[11px] text-blue-200">
            {inventory.length} SKUs · {stats.totalUnits.toLocaleString('en-US')} total units
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLowStockOnly((v) => !v)}
          className={`card-elevated rounded-2xl p-4 text-left transition-colors cursor-pointer ${
            lowStockOnly ? 'ring-2 ring-red-500' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-red-600 dark:text-red-400">
              Low-Stock Alerts
            </span>
            <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {stats.lowCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {lowStockOnly ? 'Showing low-stock only (tap to reset)' : 'Tap to filter low-stock items'}
          </div>
        </button>

        <div className="card-elevated flex flex-col justify-center rounded-2xl p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search SKU, product, category..."
              aria-label="Search inventory"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Add Item Form */}
      {creating && !readOnly && (
        <form onSubmit={handleSubmit} className="card-elevated rounded-3xl p-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                SKU Code
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU-1001"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Product Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Brass Mortise Door Lock Set"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Hardware / Electronics..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Current Stock
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Low-Stock Alert At
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Unit
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="pcs / box / kg"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Unit Price
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                placeholder="0"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {GLOBAL_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            {error && <p className="mr-auto text-xs font-semibold text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{saving ? 'Saving...' : 'Save SKU'}</span>
            </button>
          </div>
        </form>
      )}

      {/* SKU Cards */}
      {filtered.length === 0 ? (
        <div className="card-elevated rounded-3xl p-10 text-center">
          <Package className="mx-auto h-10 w-10 text-blue-700 dark:text-blue-400" />
          <div className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
            {inventory.length === 0 ? 'No inventory products yet' : 'No matching SKUs'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Track SKU stock levels, unit pricing, and automatic low-stock alerts.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((item) => {
            const isLow = item.stock <= item.minStock;
            const sym = getCurrencySymbol(item.currency);
            return (
              <div
                key={item.id}
                className={`card-elevated flex items-center justify-between gap-3 rounded-2xl p-4 ${
                  isLow ? 'border-red-300 dark:border-red-900/70' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {item.sku}
                    </span>
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                      {item.category}
                    </span>
                    {isLow && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                        <AlertTriangle className="h-3 w-3" />
                        Low Stock
                      </span>
                    )}
                  </div>

                  <div className="mt-1 truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                    {item.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Unit Price: <strong className="font-mono tabular-nums">{sym} {item.unitPrice.toLocaleString('en-US')}</strong> · Min Alert: {item.minStock} {item.unit}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
                    <button
                      type="button"
                      disabled={readOnly || item.stock <= 0}
                      onClick={() => handleAdjustStock(item, -1)}
                      aria-label={`Decrease stock for ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span
                      className={`min-w-[54px] px-2 text-center font-mono text-xs font-bold tabular-nums ${
                        isLow ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {item.stock} {item.unit}
                    </span>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => handleAdjustStock(item, 1)}
                      aria-label={`Increase stock for ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

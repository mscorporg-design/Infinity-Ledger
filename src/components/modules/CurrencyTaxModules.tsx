import {
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  Cloud,
  CloudOff,
  Coins,
  Download,
  FileDown,
  Percent,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_EXCHANGE_RATES,
  GLOBAL_CURRENCIES,
  GLOBAL_TAX_PRESETS,
} from '../../data/currenciesAndTaxes';
import type { FinanceSettings } from '../../types/ledger';

interface CurrencyModuleProps {
  financeSettings: FinanceSettings;
  readOnly: boolean;
  onBackHome: () => void;
  onSaveSettings: (next: FinanceSettings) => Promise<void>;
}

export function MultiCurrencyModule({
  financeSettings,
  readOnly,
  onBackHome,
  onSaveSettings,
}: CurrencyModuleProps) {
  const [baseCurrency, setBaseCurrency] = useState(financeSettings.baseCurrency || 'PKR');
  const [rates, setRates] = useState<Record<string, number>>(financeSettings.exchangeRates);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setBaseCurrency(financeSettings.baseCurrency || 'PKR');
    setRates({ ...DEFAULT_EXCHANGE_RATES, ...financeSettings.exchangeRates });
  }, [financeSettings]);

  const handleSave = async () => {
    if (readOnly) return;
    setSaving(true);
    setSavedBanner(false);
    try {
      await onSaveSettings({
        ...financeSettings,
        baseCurrency,
        exchangeRates: rates,
        updatedAt: Date.now(),
      });
      setSavedBanner(true);
    } finally {
      setSaving(false);
    }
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
              Multi-Currency &amp; Exchange Rates
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose default business currency &amp; customize conversion rates
            </p>
          </div>
        </div>

        {!readOnly && (
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-700 px-5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Currency Settings'}</span>
          </button>
        )}
      </div>

      {savedBanner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300">
          Multi-currency settings synced to Cloud DB.
        </div>
      )}

      <div className="card-elevated rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Primary Business Reporting Currency
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Summary cards, invoices, and analytics automatically display amounts in this currency.
            </p>
          </div>

          <select
            disabled={readOnly}
            value={baseCurrency}
            onChange={(e) => setBaseCurrency(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            {GLOBAL_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol}) — {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
            <Coins className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            <span>Exchange Rates (1 Unit = PKR Value)</span>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={() => setRates({ ...DEFAULT_EXCHANGE_RATES })}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Defaults
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GLOBAL_CURRENCIES.map((cur) => (
            <div
              key={cur.code}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950"
            >
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {cur.code} ({cur.symbol})
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {cur.country}
                </div>
              </div>
              <input
                type="number"
                min="0.01"
                step="any"
                disabled={readOnly || cur.code === 'PKR'}
                value={rates[cur.code] ?? cur.defaultRateToBasePkr}
                onChange={(e) =>
                  setRates((prev) => ({
                    ...prev,
                    [cur.code]: Math.max(0.01, Number(e.target.value) || 1),
                  }))
                }
                aria-label={`${cur.code} exchange rate`}
                className="h-9 w-24 rounded-xl border border-slate-200 bg-white px-2.5 text-right font-mono text-xs font-bold tabular-nums text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface TaxModuleProps {
  financeSettings: FinanceSettings;
  readOnly: boolean;
  onBackHome: () => void;
  onSaveSettings: (next: FinanceSettings) => Promise<void>;
}

export function TaxSettingsModule({
  financeSettings,
  readOnly,
  onBackHome,
  onSaveSettings,
}: TaxModuleProps) {
  const [taxPresetId, setTaxPresetId] = useState(financeSettings.taxPresetId || 'PK_GST');
  const [taxName, setTaxName] = useState(financeSettings.taxName || 'GST');
  const [taxRate, setTaxRate] = useState(String(financeSettings.taxRate ?? 18));
  const [taxRegNo, setTaxRegNo] = useState(financeSettings.taxRegNo || '');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setTaxPresetId(financeSettings.taxPresetId || 'PK_GST');
    setTaxName(financeSettings.taxName || 'GST');
    setTaxRate(String(financeSettings.taxRate ?? 18));
    setTaxRegNo(financeSettings.taxRegNo || '');
  }, [financeSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setSaving(true);
    setSavedBanner(false);
    try {
      await onSaveSettings({
        ...financeSettings,
        taxPresetId,
        taxName: taxName.trim() || 'VAT',
        taxRate: Math.max(0, Math.min(100, Number(taxRate) || 0)),
        taxRegNo: taxRegNo.trim(),
        updatedAt: Date.now(),
      });
      setSavedBanner(true);
    } finally {
      setSaving(false);
    }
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
              Tax Settings (VAT / GST / Sales Tax)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Country-specific presets &amp; custom tax registration numbers
            </p>
          </div>
        </div>
      </div>

      {savedBanner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300">
          Tax rules updated and synced to Cloud DB.
        </div>
      )}

      {/* Country Presets Grid */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {GLOBAL_TAX_PRESETS.map((preset) => {
          const active = taxPresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={readOnly}
              onClick={() => {
                setTaxPresetId(preset.id);
                setTaxName(preset.taxName);
                setTaxRate(String(preset.rate));
              }}
              className={`card-elevated rounded-2xl p-3.5 text-left transition-all cursor-pointer ${
                active ? 'border-blue-600 ring-2 ring-blue-600/20' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {preset.country}
                </span>
                <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                  {preset.taxName} {preset.rate}%
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {preset.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Custom Rule Editor */}
      <form onSubmit={handleSave} className="card-elevated rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
          <Percent className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          <span>Active Business Tax Configuration</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tax Label (e.g. VAT, GST, Sales Tax)
            </label>
            <input
              type="text"
              disabled={readOnly}
              value={taxName}
              onChange={(e) => {
                setTaxPresetId('CUSTOM');
                setTaxName(e.target.value);
              }}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Default Tax Rate (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.25"
              disabled={readOnly}
              value={taxRate}
              onChange={(e) => {
                setTaxPresetId('CUSTOM');
                setTaxRate(e.target.value);
              }}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tax / NTN / VAT Registration #
            </label>
            <input
              type="text"
              disabled={readOnly}
              value={taxRegNo}
              onChange={(e) => setTaxRegNo(e.target.value)}
              placeholder="e.g. NTN-1234567-8 or TRN"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        {!readOnly && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{saving ? 'Saving...' : 'Save Tax Settings'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

interface CloudBackupModuleProps {
  businessName: string;
  isOnline: boolean;
  isCloudSignedIn: boolean;
  saveLabel: string;
  savedStatementsCount: number;
  readOnly: boolean;
  onBackHome: () => void;
  onOpenSavedStatements: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onExportCsv: () => void;
}

export function CloudBackupModule({
  businessName,
  isOnline,
  isCloudSignedIn,
  saveLabel,
  savedStatementsCount,
  readOnly,
  onBackHome,
  onOpenSavedStatements,
  onExportBackup,
  onImportBackup,
  onExportCsv,
}: CloudBackupModuleProps) {
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="no-print space-y-5">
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
            Cloud Backup &amp; Offline Sync
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time Cloud Firestore backup, offline cache &amp; JSON/CSV portability
          </p>
        </div>
      </div>

      <div className="surface-fintech-navy rounded-3xl p-5 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
            {isCloudSignedIn && isOnline ? (
              <Cloud className="h-6 w-6 text-emerald-300" />
            ) : (
              <CloudOff className="h-6 w-6 text-amber-300" />
            )}
          </span>
          <div>
            <div className="font-display text-lg font-bold">{businessName}</div>
            <div className="text-xs text-blue-100">
              Status: <strong>{isOnline ? saveLabel : 'Offline-first mode (auto-syncs when online)'}</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenSavedStatements}
          className="card-elevated flex items-center gap-3 rounded-2xl p-4 text-left hover:border-blue-400 cursor-pointer"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            <BookmarkPlus className="h-5 w-5" />
          </span>
          <div>
            <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Saved Cloud Statements ({savedStatementsCount})
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Snapshot current statements or restore archived periods
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onExportCsv}
          className="card-elevated flex items-center gap-3 rounded-2xl p-4 text-left hover:border-blue-400 cursor-pointer"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Download className="h-5 w-5" />
          </span>
          <div>
            <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Export Active Ledger CSV
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Download Excel-compatible CSV statement
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onExportBackup}
          className="card-elevated flex items-center gap-3 rounded-2xl p-4 text-left hover:border-blue-400 cursor-pointer"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <FileDown className="h-5 w-5" />
          </span>
          <div>
            <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Download Full JSON Backup
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Save a portable archive of all party ledgers
            </div>
          </div>
        </button>

        {!readOnly && (
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="card-elevated flex items-center gap-3 rounded-2xl p-4 text-left hover:border-blue-400 cursor-pointer"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <Upload className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Restore JSON Backup
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Restore ledgers from a previously downloaded JSON file
              </div>
            </div>
          </button>
        )}
      </div>

      <input
        ref={backupInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportBackup(f);
          e.currentTarget.value = '';
        }}
      />
    </div>
  );
}

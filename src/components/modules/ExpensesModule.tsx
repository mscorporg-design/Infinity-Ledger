import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Images,
  ImagePlus,
  LayoutList,
  Loader2,
  Plus,
  Receipt,
  ScanText,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  EXPENSE_CATEGORIES,
  GLOBAL_CURRENCIES,
  convertCurrencyAmount,
  getCurrencySymbol,
} from '../../data/currenciesAndTaxes';
import type { ExpenseDoc, FinanceSettings, LedgerDocument } from '../../types/ledger';
import {
  fetchCategorySuggestion,
  type CategorySuggestionResponse,
} from '../../utils/aiCategory';
import { computeCategoryBudgetSummary } from '../../utils/categoryBudgets';
import { parseAmount } from '../../utils/ledgerFormat';
import { compressReceiptDataUrl, compressReceiptImageFile } from '../../utils/receiptPhoto';
import { verifyReceiptImageWithAi } from '../../utils/receiptVerify';

interface ExpensesModuleProps {
  ledgers: LedgerDocument[];
  expenses: ExpenseDoc[];
  financeSettings: FinanceSettings;
  readOnly: boolean;
  autoSuggestCategory?: boolean;
  onToggleAutoSuggestCategory?: () => void;
  onBackHome: () => void;
  onSaveExpense: (exp: ExpenseDoc, isNew: boolean) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
  onBulkPostToLedger?: (expensesToPost: ExpenseDoc[], ledgerId: string) => Promise<void>;
  onSaveFinanceSettings: (next: FinanceSettings) => Promise<void>;
  onPreviewReceipt: (imageSrc: string, title: string) => void;
}

function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function getLastSixMonths(): Array<{ key: string; label: string }> {
  const now = new Date();
  const list: Array<{ key: string; label: string }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    list.push({
      key: `${yyyy}-${mm}`,
      label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
    });
  }
  return list;
}

export function ExpensesModule({
  ledgers,
  expenses,
  financeSettings,
  readOnly,
  autoSuggestCategory = true,
  onToggleAutoSuggestCategory,
  onBackHome,
  onSaveExpense,
  onDeleteExpense,
  onBulkPostToLedger,
  onSaveFinanceSettings,
  onPreviewReceipt,
}: ExpensesModuleProps) {
  const [creating, setCreating] = useState(false);
  const [budgetPanelOpen, setBudgetPanelOpen] = useState(false);
  const [expenseViewMode, setExpenseViewMode] = useState<'list' | 'gallery'>('list');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkCategory, setBulkCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [bulkLedgerId, setBulkLedgerId] = useState<string>(() => ledgers[0]?.id || '');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);

  const [date, setDate] = useState(todayIso());
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [catSuggestLoading, setCatSuggestLoading] = useState(false);
  const [catSuggestion, setCatSuggestion] = useState<CategorySuggestionResponse | null>(null);
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(financeSettings.baseCurrency || 'PKR');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');
  const [receiptImage, setReceiptImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const catAbortRef = useRef<AbortController | null>(null);
  const ocrAbortRef = useRef<AbortController | null>(null);

  // Category Budget Limit Editor state
  const [budgetCategory, setBudgetCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [budgetLimitInput, setBudgetLimitInput] = useState<string>(() => {
    const existing = financeSettings.categoryBudgets?.[EXPENSE_CATEGORIES[0]];
    return existing && existing > 0 ? String(existing) : '';
  });
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [budgetMessage, setBudgetMessage] = useState<string | null>(null);
  const [budgetError, setBudgetError] = useState<string | null>(null);

  useEffect(() => {
    const existing = financeSettings.categoryBudgets?.[budgetCategory];
    setBudgetLimitInput(existing && existing > 0 ? String(existing) : '');
  }, [budgetCategory, financeSettings.categoryBudgets]);

  useEffect(() => {
    if (!creating || !autoSuggestCategory) {
      catAbortRef.current?.abort();
      setCatSuggestLoading(false);
      if (!autoSuggestCategory) setCatSuggestion(null);
      return;
    }
    const text = `${vendor} ${notes}`.trim();
    if (text.length < 3) {
      catAbortRef.current?.abort();
      setCatSuggestLoading(false);
      setCatSuggestion(null);
      return;
    }
    const timer = window.setTimeout(() => {
      catAbortRef.current?.abort();
      const controller = new AbortController();
      catAbortRef.current = controller;
      setCatSuggestLoading(true);
      void fetchCategorySuggestion(
        {
          narration: text,
          kind: 'debit',
          amount: Number(amount) > 0 ? Number(amount) : undefined,
          categories: [...EXPENSE_CATEGORIES],
        },
        controller.signal
      )
        .then((res) => {
          if (controller.signal.aborted) return;
          setCatSuggestion(res);
          if (!categoryTouched) {
            setCategory(res.suggestedCategory);
          }
        })
        .catch(() => {
          // Keep manual dropdown selection unobtrusive
        })
        .finally(() => {
          if (!controller.signal.aborted) setCatSuggestLoading(false);
        });
    }, 520);

    return () => window.clearTimeout(timer);
  }, [creating, autoSuggestCategory, vendor, notes, amount, categoryTouched]);

  const baseSym = getCurrencySymbol(financeSettings.baseCurrency);
  const totalBase = useMemo(
    () =>
      expenses.reduce(
        (sum, exp) =>
          sum +
          convertCurrencyAmount(
            exp.amount,
            exp.currency,
            financeSettings.baseCurrency,
            financeSettings.exchangeRates
          ),
        0
      ),
    [expenses, financeSettings]
  );

  const budgetSummary = useMemo(
    () =>
      computeCategoryBudgetSummary({
        ledgers,
        expenses,
        financeSettings,
      }),
    [ledgers, expenses, financeSettings]
  );

  const exceededSet = useMemo(
    () => new Set(budgetSummary.exceededCategories.map((b) => b.category)),
    [budgetSummary.exceededCategories]
  );

  // Last 6 months total expenditure trend (logged expenses + party ledger debits in base currency)
  const expenditureTrend = useMemo(() => {
    const baseCurrency = financeSettings.baseCurrency || 'PKR';
    const rates = financeSettings.exchangeRates;
    const months = getLastSixMonths();
    const monthIndex = new Map(months.map((m, idx) => [m.key, idx]));

    const buckets = months.map((m) => ({
      month: m.label,
      monthKey: m.key,
      loggedExpenses: 0,
      ledgerDebits: 0,
      total: 0,
    }));

    for (const exp of expenses) {
      const ym = exp.date ? exp.date.slice(0, 7) : '';
      const idx = monthIndex.get(ym);
      if (idx === undefined) continue;
      const converted = convertCurrencyAmount(exp.amount, exp.currency, baseCurrency, rates);
      buckets[idx].loggedExpenses += converted;
    }

    for (const l of ledgers) {
      for (const entry of l.entries) {
        const debit = parseAmount(entry.debit);
        if (debit <= 0) continue;
        const ym = entry.date ? entry.date.slice(0, 7) : '';
        const idx = monthIndex.get(ym);
        if (idx === undefined) continue;
        const converted = convertCurrencyAmount(
          debit,
          entry.currency || baseCurrency,
          baseCurrency,
          rates
        );
        buckets[idx].ledgerDebits += converted;
      }
    }

    let sixMonthTotal = 0;
    let peakMonth = buckets[0];
    for (const b of buckets) {
      b.loggedExpenses = Math.round(b.loggedExpenses);
      b.ledgerDebits = Math.round(b.ledgerDebits);
      b.total = b.loggedExpenses + b.ledgerDebits;
      sixMonthTotal += b.total;
      if (b.total > (peakMonth?.total ?? 0)) {
        peakMonth = b;
      }
    }

    return {
      data: buckets,
      sixMonthTotal: Math.round(sixMonthTotal),
      monthlyAverage: Math.round(sixMonthTotal / buckets.length),
      peakMonth: peakMonth?.total > 0 ? peakMonth : null,
      hasData: sixMonthTotal > 0,
    };
  }, [expenses, ledgers, financeSettings]);

  const formatCompactAxis = (val: number) => {
    const abs = Math.abs(val);
    if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${(val / 1_000).toFixed(0)}K`;
    return String(val);
  };

  // Live pre-save budget check inside Add Expense form
  const formBudgetPreview = useMemo(() => {
    if (!creating) return null;
    if (!date.startsWith(budgetSummary.monthKey)) return null;
    const status = budgetSummary.statuses.find((s) => s.category === category);
    if (!status || status.limit === null) return null;
    const rawAmt = Number(amount);
    const addedBase =
      rawAmt > 0
        ? convertCurrencyAmount(
            rawAmt,
            currency,
            financeSettings.baseCurrency,
            financeSettings.exchangeRates
          )
        : 0;
    const projected = Math.round((status.spent + addedBase) * 100) / 100;
    const exceeds = projected > status.limit;
    return {
      category,
      currentSpent: status.spent,
      projected,
      limit: status.limit,
      excess: exceeds ? Math.round((projected - status.limit) * 100) / 100 : 0,
      exceeds,
    };
  }, [creating, date, budgetSummary, category, amount, currency, financeSettings]);

  const handleSaveBudgetLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const trimmed = budgetLimitInput.trim();
    const parsed = Number(trimmed.replace(/,/g, ''));
    if (!trimmed || Number.isNaN(parsed) || parsed <= 0) {
      setBudgetError('Enter a monthly limit amount greater than 0 (or click Clear to remove).');
      return;
    }

    setBudgetError(null);
    setBudgetMessage(null);
    setBudgetSaving(true);
    try {
      const nextBudgets = {
        ...(financeSettings.categoryBudgets ?? {}),
        [budgetCategory]: Math.round(parsed * 100) / 100,
      };
      await onSaveFinanceSettings({
        ...financeSettings,
        categoryBudgets: nextBudgets,
        updatedAt: Date.now(),
      });
      setBudgetMessage(
        `Monthly limit for ${budgetCategory} set to ${baseSym} ${parsed.toLocaleString('en-US')}.`
      );
    } catch (err: unknown) {
      setBudgetError(err instanceof Error ? err.message : 'Unable to save category budget limit.');
    } finally {
      setBudgetSaving(false);
    }
  };

  const handleRemoveBudgetLimit = async (catToRemove: string) => {
    if (readOnly) return;
    setBudgetError(null);
    setBudgetMessage(null);
    setBudgetSaving(true);
    try {
      const nextBudgets = { ...(financeSettings.categoryBudgets ?? {}) };
      delete nextBudgets[catToRemove];
      await onSaveFinanceSettings({
        ...financeSettings,
        categoryBudgets: nextBudgets,
        updatedAt: Date.now(),
      });
      if (catToRemove === budgetCategory) {
        setBudgetLimitInput('');
      }
      setBudgetMessage(`Removed monthly budget limit for ${catToRemove}.`);
    } catch (err: unknown) {
      setBudgetError(err instanceof Error ? err.message : 'Unable to remove budget limit.');
    } finally {
      setBudgetSaving(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!creating) {
      stopCamera();
      ocrAbortRef.current?.abort();
    }
    return () => {
      stopCamera();
      ocrAbortRef.current?.abort();
    };
  }, [creating]);

  useEffect(() => {
    if (ledgers.length > 0 && !ledgers.some((l) => l.id === bulkLedgerId)) {
      setBulkLedgerId(ledgers[0].id);
    }
  }, [ledgers, bulkLedgerId]);

  const runReceiptOcr = async (compressedDataUrl: string) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setOcrStatus('Offline: enter receipt details manually.');
      return;
    }
    ocrAbortRef.current?.abort();
    const controller = new AbortController();
    ocrAbortRef.current = controller;
    setOcrLoading(true);
    setOcrStatus('Scanning receipt with OCR...');
    try {
      const res = await verifyReceiptImageWithAi(
        {
          imageDataUrl: compressedDataUrl,
          currency,
        },
        controller.signal
      );
      if (controller.signal.aborted) return;
      const fieldsFilled: string[] = [];
      if (res.detectedTotal !== null && res.detectedTotal > 0) {
        setAmount(String(res.detectedTotal));
        fieldsFilled.push(`Amount: ${res.detectedTotal}`);
      }
      if (res.merchantName) {
        setVendor(res.merchantName);
        fieldsFilled.push(`Vendor: ${res.merchantName}`);
      }
      if (res.detectedDate && /^\d{4}-\d{2}-\d{2}$/.test(res.detectedDate)) {
        setDate(res.detectedDate);
        fieldsFilled.push(`Date: ${res.detectedDate}`);
      }
      if (res.currencyFound) {
        const matched = GLOBAL_CURRENCIES.find(
          (c) =>
            c.code.toUpperCase() === res.currencyFound.toUpperCase() ||
            c.symbol === res.currencyFound
        );
        if (matched) setCurrency(matched.code);
      }
      setOcrStatus(
        fieldsFilled.length > 0
          ? `OCR filled ${fieldsFilled.join(' · ')}`
          : res.summary || 'Receipt scanned — review details below.'
      );
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      setOcrStatus(
        err instanceof Error
          ? err.message
          : 'OCR could not auto-extract fields. Review manually.'
      );
    } finally {
      if (!controller.signal.aborted) setOcrLoading(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setOcrStatus(null);
    try {
      const compressed = await compressReceiptImageFile(file);
      setReceiptImage(compressed);
      void runReceiptOcr(compressed);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to attach receipt photo.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenOcrCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      fileRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      fileRef.current?.click();
    }
  };

  const handleSnapOcrCamera = async () => {
    const video = videoRef.current;
    if (!video) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 720;
      canvas.height = video.videoHeight || 540;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to capture frame.');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const rawUrl = canvas.toDataURL('image/jpeg', 0.85);
      const compressed = await compressReceiptDataUrl(rawUrl);
      setReceiptImage(compressed);
      stopCamera();
      void runReceiptOcr(compressed);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to capture receipt photo.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setError('Enter a valid expense amount.');
      return;
    }
    setError(null);
    await onSaveExpense(
      {
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date,
        category,
        vendor: vendor.trim(),
        amount: amt,
        currency,
        taxRate: financeSettings.taxRate || 0,
        paymentMethod,
        notes: notes.trim(),
        receiptImage: receiptImage || undefined,
        updatedAt: Date.now(),
      },
      true
    );
    setCreating(false);
    setVendor('');
    setAmount('');
    setNotes('');
    setReceiptImage('');
    setOcrStatus(null);
    setCategoryTouched(false);
    setCatSuggestion(null);
  };

  const toggleSelectExpense = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedExpenses = useMemo(
    () => expenses.filter((e) => selectedIds.has(e.id)),
    [expenses, selectedIds]
  );

  const receiptsWithImages = useMemo(
    () => expenses.filter((e) => Boolean(e.receiptImage)),
    [expenses]
  );

  const handleBulkAssignCategory = async () => {
    if (readOnly || selectedExpenses.length === 0) return;
    setBulkBusy(true);
    setBulkMessage(null);
    try {
      await Promise.all(
        selectedExpenses.map((exp) =>
          onSaveExpense(
            {
              ...exp,
              category: bulkCategory,
              updatedAt: Date.now(),
            },
            false
          )
        )
      );
      setBulkMessage(
        `Updated ${selectedExpenses.length} expense${selectedExpenses.length === 1 ? '' : 's'} to "${bulkCategory}".`
      );
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkPostToLedger = async () => {
    if (readOnly || selectedExpenses.length === 0 || !onBulkPostToLedger || !bulkLedgerId) {
      return;
    }
    setBulkBusy(true);
    setBulkMessage(null);
    try {
      await onBulkPostToLedger(selectedExpenses, bulkLedgerId);
      const targetName = ledgers.find((l) => l.id === bulkLedgerId)?.company || 'selected ledger';
      setBulkMessage(
        `Posted ${selectedExpenses.length} expense${selectedExpenses.length === 1 ? '' : 's'} to ${targetName}.`
      );
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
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
              Business Expenses &amp; Budgets
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Total Logged: {baseSym} {Math.round(totalBase).toLocaleString('en-US')}
              {budgetSummary.budgetedStatuses.length > 0 && (
                <>
                  {' '}
                  · {budgetSummary.budgetedStatuses.length} monthly{' '}
                  {budgetSummary.budgetedStatuses.length === 1 ? 'budget' : 'budgets'}
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setExpenseViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold whitespace-nowrap cursor-pointer ${
                expenseViewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
              List ({expenses.length})
            </button>
            <button
              type="button"
              onClick={() => setExpenseViewMode('gallery')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold whitespace-nowrap cursor-pointer ${
                expenseViewMode === 'gallery'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Images className="h-3.5 w-3.5" aria-hidden="true" />
              Receipt Gallery ({receiptsWithImages.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBudgetPanelOpen((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            <span>{budgetPanelOpen ? 'Hide Budget Setup' : 'Set Budget Limits'}</span>
          </button>

          {!readOnly && (
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{creating ? 'Close' : 'Add Expense'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Exceeded Monthly Budget Alert Highlight */}
      {budgetSummary.exceededCategories.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl border border-red-300 bg-red-50/90 p-4 text-red-900 dark:border-red-800/80 dark:bg-red-950/50 dark:text-red-100"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
              <div>
                <div className="font-display text-sm font-bold">
                  Monthly Budget Exceeded ({budgetSummary.monthLabel})
                </div>
                <p className="mt-0.5 text-xs text-red-800 dark:text-red-200">
                  {budgetSummary.exceededCategories
                    .map(
                      (c) =>
                        `${c.category}: ${baseSym} ${Math.round(c.spent).toLocaleString('en-US')} / ${baseSym} ${Math.round(c.limit ?? 0).toLocaleString('en-US')} (+${baseSym} ${Math.round(c.excess).toLocaleString('en-US')} over)`
                    )
                    .join(' · ')}
                </p>
              </div>
            </div>
            {!budgetPanelOpen && !readOnly && (
              <button
                type="button"
                onClick={() => {
                  setBudgetCategory(budgetSummary.exceededCategories[0].category);
                  setBudgetPanelOpen(true);
                }}
                className="rounded-lg bg-red-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Adjust Limits
              </button>
            )}
          </div>
        </div>
      )}

      {/* Monthly Category Budget Setup & Live Tracker */}
      {(budgetPanelOpen || budgetSummary.budgetedStatuses.length > 0) && (
        <section className="card-elevated rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Monthly Category Budget Limits ({budgetSummary.monthLabel})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tracks logged expenses and party ledger debits in {financeSettings.baseCurrency} for the current month.
              </p>
            </div>
          </div>

          {budgetPanelOpen && !readOnly && (
            <form
              onSubmit={handleSaveBudgetLimit}
              className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950/70"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Expense Category
                  </label>
                  <select
                    value={budgetCategory}
                    onChange={(e) => {
                      setBudgetCategory(e.target.value);
                      setBudgetError(null);
                      setBudgetMessage(null);
                    }}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Monthly Limit ({baseSym})
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={budgetLimitInput}
                    onChange={(e) => setBudgetLimitInput(e.target.value)}
                    placeholder="e.g. 25000"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <div className="flex items-center gap-2 sm:col-span-3">
                  <button
                    type="submit"
                    disabled={budgetSaving}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{budgetSaving ? 'Saving...' : 'Save Limit'}</span>
                  </button>
                  {financeSettings.categoryBudgets?.[budgetCategory] ? (
                    <button
                      type="button"
                      disabled={budgetSaving}
                      onClick={() => void handleRemoveBudgetLimit(budgetCategory)}
                      title="Remove limit for this category"
                      className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>

              {budgetError && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {budgetError}
                </p>
              )}
              {budgetMessage && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {budgetMessage}
                </p>
              )}
            </form>
          )}

          {budgetSummary.budgetedStatuses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              No category budget limits configured yet. Choose a category above (such as Utilities or Food) to set a monthly spending cap.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {budgetSummary.budgetedStatuses.map((b) => {
                const limit = b.limit ?? 0;
                const pct = Math.min(100, Math.round(b.percentUsed ?? 0));
                const isExceeded = b.status === 'exceeded';
                const isWarning = b.status === 'warning';

                return (
                  <div
                    key={b.category}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isExceeded
                        ? 'border-red-300 bg-red-50/75 dark:border-red-800/80 dark:bg-red-950/35'
                        : isWarning
                          ? 'border-amber-300 bg-amber-50/65 dark:border-amber-800/70 dark:bg-amber-950/25'
                          : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                            {b.category}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold">
                          {isExceeded ? (
                            <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              Over budget by {baseSym} {Math.round(b.excess).toLocaleString('en-US')}
                            </span>
                          ) : isWarning ? (
                            <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              Near limit · {baseSym} {Math.round(b.remaining ?? 0).toLocaleString('en-US')} left
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3 w-3 shrink-0" />
                              Within budget · {baseSym} {Math.round(b.remaining ?? 0).toLocaleString('en-US')} left
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right font-mono text-xs tabular-nums">
                          <div
                            className={`font-bold ${
                              isExceeded
                                ? 'text-red-700 dark:text-red-300'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {baseSym} {Math.round(b.spent).toLocaleString('en-US')}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            of {baseSym} {Math.round(limit).toLocaleString('en-US')} ({b.percentUsed}%)
                          </div>
                        </div>

                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveBudgetLimit(b.category)}
                            aria-label={`Remove ${b.category} budget limit`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-red-600 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isExceeded
                            ? 'bg-red-600'
                            : isWarning
                              ? 'bg-amber-500'
                              : 'bg-emerald-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 6-Month Monthly Total Expenditure Trend (Recharts LineChart) */}
      <section className="card-elevated rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
              <span>6-Month Spending Pattern</span>
            </div>
            <h3 className="mt-0.5 font-display text-base font-bold text-slate-900 dark:text-white">
              Monthly Total Expenditure Trend ({financeSettings.baseCurrency})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Combined monthly logged expenses and party ledger debits over the last 6 months
            </p>
          </div>

          {expenditureTrend.hasData && (
            <div className="flex flex-wrap items-center gap-4 text-right font-mono text-xs tabular-nums">
              <div>
                <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                  6-Mo Total
                </div>
                <div className="font-bold text-slate-900 dark:text-white">
                  {baseSym} {expenditureTrend.sixMonthTotal.toLocaleString('en-US')}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                  Monthly Avg
                </div>
                <div className="font-bold text-slate-900 dark:text-white">
                  {baseSym} {expenditureTrend.monthlyAverage.toLocaleString('en-US')}
                </div>
              </div>
              {expenditureTrend.peakMonth && (
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                    Peak ({expenditureTrend.peakMonth.month})
                  </div>
                  <div className="font-bold text-red-600 dark:text-red-400">
                    {baseSym} {expenditureTrend.peakMonth.total.toLocaleString('en-US')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {!expenditureTrend.hasData ? (
          <div className="flex h-[200px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 px-4 text-center dark:border-slate-800">
            <TrendingUp className="h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              No expenditure recorded in the last 6 months yet.
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Log an expense or record a debit entry to visualize your monthly spending trajectory.
            </p>
          </div>
        ) : (
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={expenditureTrend.data}
                margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tickFormatter={formatCompactAxis}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  width={56}
                />
                <Tooltip
                  formatter={(value) => [
                    `${baseSym} ${Number(value ?? 0).toLocaleString('en-US')}`,
                    'Total Expenditure',
                  ]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  name="Total Expenditure"
                  stroke="#DC2626"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#DC2626', strokeWidth: 2, stroke: '#ffffff' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {creating && !readOnly && (
        <form onSubmit={handleSubmit} className="card-elevated rounded-3xl p-5 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Category
                </label>
                {onToggleAutoSuggestCategory && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoSuggestCategory}
                    onClick={onToggleAutoSuggestCategory}
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                      autoSuggestCategory
                        ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
                        : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>AI {autoSuggestCategory ? 'ON' : 'OFF'}</span>
                  </button>
                )}
              </div>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setCategoryTouched(true);
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {autoSuggestCategory && (catSuggestLoading || catSuggestion) && (
                <div className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                  {catSuggestLoading ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Suggesting category...</span>
                    </>
                  ) : catSuggestion ? (
                    <>
                      <Sparkles className="h-3 w-3" />
                      <span>Suggested: {catSuggestion.suggestedCategory}</span>
                    </>
                  ) : null}
                </div>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Narration / Vendor / Payee
              </label>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g. K-Electric bill, Lunch, Paper..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Amount
              </label>
              <input
                type="number"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-sm font-bold tabular-nums text-red-600 dark:border-slate-700 dark:bg-slate-950 dark:text-red-400"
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
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Payment Method
              </label>
              <input
                type="text"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                placeholder="Cash / Meezan Bank..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          {formBudgetPreview && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                formBudgetPreview.exceeds
                  ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/40 dark:text-red-200'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              {formBudgetPreview.exceeds ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>
                {formBudgetPreview.exceeds
                  ? `Exceeds ${formBudgetPreview.category} monthly budget (${baseSym} ${Math.round(formBudgetPreview.projected).toLocaleString('en-US')} / ${baseSym} ${Math.round(formBudgetPreview.limit).toLocaleString('en-US')}) by ${baseSym} ${Math.round(formBudgetPreview.excess).toLocaleString('en-US')}.`
                  : `${formBudgetPreview.category} monthly spend after saving: ${baseSym} ${Math.round(formBudgetPreview.projected).toLocaleString('en-US')} of ${baseSym} ${Math.round(formBudgetPreview.limit).toLocaleString('en-US')}.`}
              </span>
            </div>
          )}

          {cameraOpen && (
            <div className="overflow-hidden rounded-2xl border border-blue-200 bg-black dark:border-blue-800">
              <video ref={videoRef} playsInline muted className="h-56 w-full object-cover" />
              <div className="flex items-center justify-between gap-2 bg-slate-900 px-3 py-2">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSnapOcrCamera()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#16a34a] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#15803d] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Capture &amp; OCR</span>
                </button>
              </div>
            </div>
          )}

          {(ocrLoading || ocrStatus) && (
            <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/75 px-3 py-2 text-xs font-semibold text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/35 dark:text-indigo-200">
              {ocrLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <ScanText className="h-3.5 w-3.5 shrink-0 text-[#16a34a]" />
              )}
              <span>{ocrStatus}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={busy || ocrLoading}
                onClick={() => void handleOpenOcrCamera()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-700 px-3 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                <ScanText className="h-3.5 w-3.5" />
                <span>{ocrLoading ? 'Scanning OCR...' : 'Scan Receipt (OCR)'}</span>
              </button>
              <button
                type="button"
                disabled={busy || ocrLoading}
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{busy ? 'Compressing...' : receiptImage ? 'Change Photo' : 'Upload Photo'}</span>
              </button>
              {receiptImage && (
                <img
                  src={receiptImage}
                  alt="Preview"
                  className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                />
              )}
            </div>

            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              Save Expense
            </button>
          </div>
          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
        </form>
      )}

      {bulkMessage && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span>{bulkMessage}</span>
          <button
            type="button"
            onClick={() => setBulkMessage(null)}
            className="font-bold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Bulk Action Bar when expenses are selected */}
      {!readOnly && expenses.length > 0 && expenseViewMode === 'list' && (
        <div className="card-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedIds.size > 0 && selectedIds.size === expenses.length}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedIds(new Set(expenses.map((item) => item.id)));
                } else {
                  setSelectedIds(new Set());
                }
              }}
              className="h-4 w-4 rounded accent-blue-700"
            />
            <span>
              {selectedIds.size > 0
                ? `${selectedIds.size} selected`
                : 'Select expenses for bulk category or ledger posting'}
            </span>
          </label>

          {selectedIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Bulk assign category"
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkAssignCategory()}
                className="inline-flex h-9 items-center rounded-xl bg-blue-700 px-3 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                Set Category
              </button>

              {onBulkPostToLedger && ledgers.length > 0 && (
                <>
                  <select
                    aria-label="Target party ledger for bulk post"
                    value={bulkLedgerId}
                    onChange={(e) => setBulkLedgerId(e.target.value)}
                    className="h-9 max-w-[160px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {ledgers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.company || 'Untitled Ledger'}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkPostToLedger()}
                    className="inline-flex h-9 items-center rounded-xl bg-[#16a34a] px-3 text-xs font-bold text-white hover:bg-[#15803d] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    Post to Ledger
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {expenseViewMode === 'gallery' ? (
        receiptsWithImages.length === 0 ? (
          <div className="card-elevated rounded-3xl p-10 text-center">
            <Images className="mx-auto h-10 w-10 text-blue-700 dark:text-blue-400" />
            <div className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
              No receipt photos attached yet
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Scan or upload a receipt photo when adding an expense to browse them here in the gallery.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {receiptsWithImages.map((exp) => (
              <button
                key={exp.id}
                type="button"
                onClick={() =>
                  onPreviewReceipt(exp.receiptImage!, `${exp.category} — ${exp.vendor || exp.date}`)
                }
                className="card-elevated group overflow-hidden rounded-2xl text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={exp.receiptImage}
                    alt={`${exp.category} receipt`}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="p-3">
                  <div className="truncate font-display text-xs font-bold text-slate-900 dark:text-white">
                    {exp.vendor || exp.category}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{exp.date}</span>
                    <span className="font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                      {getCurrencySymbol(exp.currency)} {exp.amount.toLocaleString('en-US')}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-2.5">
          {expenses.length === 0 ? (
            <div className="card-elevated rounded-3xl p-10 text-center">
              <Receipt className="mx-auto h-10 w-10 text-red-600 dark:text-red-400" />
              <div className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                No business expenses recorded
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Categorize spending and attach receipt photos for clean P&amp;L and Analytics.
              </p>
            </div>
          ) : (
            expenses.map((exp) => {
              const isOverCategory =
                exceededSet.has(exp.category) && exp.date?.startsWith(budgetSummary.monthKey);
              const isSelected = selectedIds.has(exp.id);

              return (
                <div
                  key={exp.id}
                  className={`card-elevated flex items-center justify-between gap-3 rounded-2xl p-4 ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50/40 dark:border-blue-500/70 dark:bg-blue-950/25'
                      : isOverCategory
                        ? 'border-red-300 bg-red-50/40 dark:border-red-800/70 dark:bg-red-950/20'
                        : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {!readOnly && (
                      <input
                        type="checkbox"
                        aria-label={`Select ${exp.vendor || exp.category} expense`}
                        checked={isSelected}
                        onChange={() => toggleSelectExpense(exp.id)}
                        className="h-4 w-4 shrink-0 rounded accent-blue-700 cursor-pointer"
                      />
                    )}
                    {exp.receiptImage ? (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewReceipt(exp.receiptImage!, `${exp.category} — ${exp.vendor || exp.date}`)
                        }
                        className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-blue-200 dark:border-blue-800 cursor-pointer"
                      >
                        <img src={exp.receiptImage} alt="Receipt" className="h-full w-full object-cover" />
                      </button>
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400">
                        <Receipt className="h-5 w-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                        {exp.category}
                        {exp.vendor ? ` · ${exp.vendor}` : ''}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{exp.date}</span>
                        <span aria-hidden="true">·</span>
                        <span>{exp.paymentMethod || 'Cash'}</span>
                        {isOverCategory && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-bold text-red-700 dark:text-red-400">
                              <AlertTriangle className="h-3 w-3" />
                              Over monthly budget
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-sm font-bold tabular-nums text-red-600 dark:text-red-400">
                      -{getCurrencySymbol(exp.currency)} {exp.amount.toLocaleString('en-US')}
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label="Delete expense"
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

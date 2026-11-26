import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_EXCHANGE_RATES,
  EXPENSE_CATEGORIES,
  GLOBAL_CURRENCIES,
  convertCurrencyAmount,
  getCurrencySymbol,
} from '../data/currenciesAndTaxes';
import { PAKISTAN_BANKS, type PakistanBank } from '../data/pakistanBanks';
import type { LedgerEntry } from '../types/ledger';
import { compressReceiptDataUrl, compressReceiptImageFile } from '../utils/receiptPhoto';
import {
  fetchCategorySuggestion,
  type CategorySuggestionResponse,
} from '../utils/aiCategory';
import {
  inferExpenseCategory,
  type CategoryBudgetSummary,
} from '../utils/categoryBudgets';
import {
  verifyReceiptImageWithAi,
  type ReceiptVerificationResult,
} from '../utils/receiptVerify';
import { BankPickerDropdown } from './BankPickerDropdown';

interface AddEntryBottomSheetProps {
  isOpen: boolean;
  defaultDate: string;
  defaultKind?: 'debit' | 'credit';
  baseCurrency?: string;
  exchangeRates?: Record<string, number>;
  defaultTaxRate?: number;
  narrationSuggestions: string[];
  autoSuggestCategory?: boolean;
  categoryBudgetSummary?: CategoryBudgetSummary;
  onToggleAutoSuggestCategory?: () => void;
  onClose: () => void;
  onSaveEntry: (entry: Omit<LedgerEntry, 'id' | 'order'>) => void;
}

export function AddEntryBottomSheet({
  isOpen,
  defaultDate,
  defaultKind = 'debit',
  baseCurrency = 'PKR',
  exchangeRates = DEFAULT_EXCHANGE_RATES,
  defaultTaxRate = 0,
  narrationSuggestions,
  autoSuggestCategory = true,
  categoryBudgetSummary,
  onToggleAutoSuggestCategory,
  onClose,
  onSaveEntry,
}: AddEntryBottomSheetProps) {
  const [kind, setKind] = useState<'debit' | 'credit'>(defaultKind);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(baseCurrency);
  const [date, setDate] = useState(defaultDate);
  const [narration, setNarration] = useState('');
  const [invNo, setInvNo] = useState('');
  const [selectedBankCode, setSelectedBankCode] = useState('');
  const [branchDetail, setBranchDetail] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('');
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [catSuggestLoading, setCatSuggestLoading] = useState(false);
  const [catSuggestion, setCatSuggestion] = useState<CategorySuggestionResponse | null>(null);
  const [catSuggestError, setCatSuggestError] = useState<string | null>(null);
  const [taxRate, setTaxRate] = useState<string>('');
  const [remark, setRemark] = useState('');
  const [receiptImage, setReceiptImage] = useState('');
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [receiptTotal, setReceiptTotal] = useState('');
  const [receiptTotalTouched, setReceiptTotalTouched] = useState(false);
  const [aiVerifyLoading, setAiVerifyLoading] = useState(false);
  const [aiVerifyResult, setAiVerifyResult] = useState<ReceiptVerificationResult | null>(null);
  const [aiVerifyError, setAiVerifyError] = useState<string | null>(null);
  const [allowMismatchConfirm, setAllowMismatchConfirm] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);

  // Live camera state for desktop/mobile web browsers
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const verifyAbortRef = useRef<AbortController | null>(null);
  const categoryAbortRef = useRef<AbortController | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    if (isOpen) {
      setKind(defaultKind);
      setAmount('');
      setCurrency(baseCurrency);
      setDate(defaultDate);
      setNarration('');
      setInvNo('');
      setSelectedBankCode('');
      setBranchDetail('');
      setExpenseCategory('');
      setCategoryTouched(false);
      setCatSuggestLoading(false);
      setCatSuggestion(null);
      setCatSuggestError(null);
      setTaxRate(defaultTaxRate > 0 ? String(defaultTaxRate) : '');
      setRemark('');
      setReceiptImage('');
      setReceiptError(null);
      setReceiptTotal('');
      setReceiptTotalTouched(false);
      setAiVerifyLoading(false);
      setAiVerifyResult(null);
      setAiVerifyError(null);
      setAllowMismatchConfirm(false);
      setAmountError(null);
      stopCameraStream();
    } else {
      verifyAbortRef.current?.abort();
      verifyAbortRef.current = null;
      categoryAbortRef.current?.abort();
      categoryAbortRef.current = null;
      stopCameraStream();
    }
    return () => {
      verifyAbortRef.current?.abort();
      verifyAbortRef.current = null;
      categoryAbortRef.current?.abort();
      categoryAbortRef.current = null;
      stopCameraStream();
    };
  }, [isOpen, defaultDate, defaultKind, baseCurrency, defaultTaxRate]);

  // Debounced AI expense category suggestion from narration text
  useEffect(() => {
    if (!isOpen || !autoSuggestCategory) {
      categoryAbortRef.current?.abort();
      categoryAbortRef.current = null;
      setCatSuggestLoading(false);
      if (!autoSuggestCategory) {
        setCatSuggestion(null);
        setCatSuggestError(null);
      }
      return;
    }

    const trimmedNarration = narration.trim();
    if (trimmedNarration.length < 3) {
      categoryAbortRef.current?.abort();
      setCatSuggestLoading(false);
      setCatSuggestion(null);
      setCatSuggestError(null);
      return;
    }

    const timer = window.setTimeout(() => {
      categoryAbortRef.current?.abort();
      const controller = new AbortController();
      categoryAbortRef.current = controller;
      setCatSuggestLoading(true);
      setCatSuggestError(null);

      const parsedAmt = Number(amount.replace(/,/g, ''));
      void fetchCategorySuggestion(
        {
          narration: trimmedNarration,
          kind,
          remark: remark.trim() || undefined,
          amount: !Number.isNaN(parsedAmt) && parsedAmt > 0 ? parsedAmt : undefined,
          categories: [...EXPENSE_CATEGORIES],
        },
        controller.signal
      )
        .then((res) => {
          if (controller.signal.aborted) return;
          setCatSuggestion(res);
          if (!categoryTouched) {
            setExpenseCategory(res.suggestedCategory);
          }
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setCatSuggestError(
            err instanceof Error ? err.message : 'Unable to suggest category right now.'
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setCatSuggestLoading(false);
          }
        });
    }, 520);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isOpen, autoSuggestCategory, narration, kind, remark, amount, categoryTouched]);

  if (!isOpen) return null;

  const syncRemarkWithBank = (bank: PakistanBank | null, branch: string) => {
    setRemark((prev) => {
      const lines = prev.split('\n').filter((l) => l.trim() !== '');
      const knownIndex = lines.findIndex((line) =>
        PAKISTAN_BANKS.some((b) => line.toUpperCase().startsWith(b.name.toUpperCase()))
      );
      const nonBankLines =
        knownIndex >= 0
          ? lines.filter((_, idx) => idx !== knownIndex)
          : lines;

      if (!bank) {
        return nonBankLines.join('\n');
      }
      const bankHeader = branch.trim()
        ? `${bank.name} (${branch.trim()})`
        : bank.name;
      return [bankHeader, ...nonBankLines].join('\n');
    });
  };

  const handleSelectBank = (bank: PakistanBank | null) => {
    setSelectedBankCode(bank?.code ?? '');
    if (!bank) {
      setBranchDetail('');
      syncRemarkWithBank(null, '');
      return;
    }
    syncRemarkWithBank(bank, branchDetail);
    if (!narration.trim()) {
      setNarration(
        kind === 'credit'
          ? `PAYMENT TRANSFER IN ${bank.shortLabel}`
          : `PAYMENT VIA ${bank.shortLabel}`
      );
    }
  };

  const handleBranchChange = (nextBranch: string) => {
    setBranchDetail(nextBranch);
    const bank = PAKISTAN_BANKS.find((b) => b.code === selectedBankCode) ?? null;
    if (bank) {
      syncRemarkWithBank(bank, nextBranch);
    }
  };

  const rawNumeric = Number(amount.replace(/,/g, ''));
  const validNumeric = !Number.isNaN(rawNumeric) && rawNumeric > 0 ? rawNumeric : 0;
  const rawReceiptTotal = Number(receiptTotal.replace(/,/g, ''));
  const validReceiptTotal =
    receiptTotal.trim() !== '' && !Number.isNaN(rawReceiptTotal) && rawReceiptTotal > 0
      ? rawReceiptTotal
      : 0;
  const totalDifference =
    validNumeric > 0 && validReceiptTotal > 0
      ? Math.abs(validNumeric - validReceiptTotal)
      : 0;
  const hasVerifiedMatch =
    validNumeric > 0 && validReceiptTotal > 0 && totalDifference <= 0.01;
  const hasTotalMismatch =
    validNumeric > 0 && validReceiptTotal > 0 && totalDifference > 0.01;

  const runReceiptAiVerification = async (
    imageDataUrl: string,
    forceReplaceTotal = false
  ) => {
    verifyAbortRef.current?.abort();
    const controller = new AbortController();
    verifyAbortRef.current = controller;

    setAiVerifyError(null);
    setAiVerifyResult(null);
    setAllowMismatchConfirm(false);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setAiVerifyError(
        'Offline mode: enter the receipt Total Amount manually below to verify.'
      );
      return;
    }

    setAiVerifyLoading(true);
    try {
      const result = await verifyReceiptImageWithAi(
        {
          imageDataUrl,
          expectedAmount: validNumeric > 0 ? validNumeric : undefined,
          currency,
        },
        controller.signal
      );
      if (controller.signal.aborted) return;

      setAiVerifyResult(result);
      if (result.detectedTotal !== null) {
        if (forceReplaceTotal || !receiptTotalTouched || receiptTotal.trim() === '') {
          setReceiptTotal(String(result.detectedTotal));
          setReceiptTotalTouched(false);
        }
        setAmountError(null);
      } else {
        setAiVerifyError(
          'Could not read a clear total from this image. Please enter the Total Amount manually.'
        );
      }

      if (!narration.trim() && result.merchantName && !selectedBankCode) {
        setNarration(result.merchantName.toUpperCase());
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      setAiVerifyError(
        err instanceof Error
          ? err.message
          : 'AI recognition unavailable. Enter the receipt Total Amount manually.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setAiVerifyLoading(false);
      }
    }
  };

  const handleReceiptFileChange = async (file: File | undefined) => {
    if (!file) return;
    setReceiptError(null);
    setReceiptBusy(true);
    try {
      const compressed = await compressReceiptImageFile(file);
      setReceiptImage(compressed);
      setReceiptTotalTouched(false);
      void runReceiptAiVerification(compressed, true);
    } catch (err: unknown) {
      setReceiptError(
        err instanceof Error ? err.message : 'Unable to attach receipt image.'
      );
    } finally {
      setReceiptBusy(false);
    }
  };

  const handleOpenCamera = async () => {
    setReceiptError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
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
      // Fall back cleanly to native device file/camera picker
      cameraInputRef.current?.click();
    }
  };

  const handleSnapCameraPhoto = async () => {
    const video = videoRef.current;
    if (!video) return;
    setReceiptBusy(true);
    setReceiptError(null);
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
      setReceiptTotalTouched(false);
      stopCameraStream();
      void runReceiptAiVerification(compressed, true);
    } catch (err: unknown) {
      setReceiptError(err instanceof Error ? err.message : 'Failed to capture photo.');
    } finally {
      setReceiptBusy(false);
    }
  };

  const handleRemoveReceipt = () => {
    verifyAbortRef.current?.abort();
    verifyAbortRef.current = null;
    setReceiptImage('');
    setAiVerifyLoading(false);
    setAiVerifyResult(null);
    setAiVerifyError(null);
    setAllowMismatchConfirm(false);
    if (!receiptTotalTouched) {
      setReceiptTotal('');
    }
  };

  const convertedBaseAmount =
    currency !== baseCurrency
      ? convertCurrencyAmount(validNumeric, currency, baseCurrency, exchangeRates)
      : validNumeric;
  const effectiveExchangeRate =
    currency !== baseCurrency && validNumeric > 0
      ? convertedBaseAmount / validNumeric
      : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAmt = amount.trim();
    if (!cleanAmt || Number.isNaN(rawNumeric) || rawNumeric <= 0) {
      setAmountError('Please enter a valid amount greater than 0.');
      return;
    }

    if (receiptImage && validReceiptTotal <= 0) {
      setAmountError(
        'Please enter the Total Amount from the attached receipt to verify this entry.'
      );
      return;
    }

    if (hasTotalMismatch && !allowMismatchConfirm) {
      setAmountError(
        'Entry Amount does not match Total Amount. Click "Use Receipt Total" or confirm the difference to proceed.'
      );
      return;
    }

    const storeAmountStr =
      currency !== baseCurrency
        ? String(Math.round(convertedBaseAmount * 100) / 100)
        : cleanAmt;

    const cleanNarration =
      narration.trim() ||
      (kind === 'debit' ? 'SALES / YOU GAVE' : 'PAYMENT TRANSFER');

    const finalRemark = [
      remark.trim(),
      currency !== baseCurrency
        ? `Orig: ${getCurrencySymbol(currency)} ${rawNumeric.toLocaleString('en-US')} ${currency}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    onSaveEntry({
      date,
      invNo: invNo.trim(),
      narration: cleanNarration,
      debit: kind === 'debit' ? storeAmountStr : '',
      credit: kind === 'credit' ? storeAmountStr : '',
      remark: finalRemark,
      bankCode: selectedBankCode || undefined,
      branchDetail: branchDetail.trim() || undefined,
      currency,
      exchangeRate: effectiveExchangeRate,
      taxRate: taxRate ? Number(taxRate) : undefined,
      expenseCategory: expenseCategory || undefined,
      receiptImage: receiptImage || undefined,
    });
    verifyAbortRef.current?.abort();
    verifyAbortRef.current = null;
    stopCameraStream();
    onClose();
  };

  const baseSymbol = getCurrencySymbol(baseCurrency);
  const selectedSymbol = getCurrencySymbol(currency);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-entry-sheet-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs md:items-center md:p-4"
    >
      <div className="flex max-h-[95vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:border dark:border-slate-700 dark:bg-slate-900 md:rounded-3xl">
        {/* Deep Fintech Blue Header */}
        <div className="surface-fintech-navy relative px-5 pt-4 pb-5 text-white">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                onClose();
              }}
              aria-label="Back to ledger"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-xs font-bold text-white hover:bg-white/25 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
            <h2 id="add-entry-sheet-title" className="font-display text-lg font-bold">
              New Ledger Entry
            </h2>
          </div>

          {/* You Gave (Red) vs You Got (Green) */}
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-950/35 p-1.5">
            <button
              type="button"
              onClick={() => setKind('debit')}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all cursor-pointer ${
                kind === 'debit'
                  ? 'bg-red-600 text-white shadow-md'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              <span>You Gave (Debit)</span>
            </button>

            <button
              type="button"
              onClick={() => setKind('credit')}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all cursor-pointer ${
                kind === 'credit'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              <span>You Got (Credit)</span>
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Amount + Currency Selector */}
          <div className="grid grid-cols-[1fr_112px] gap-2.5">
            <div>
              <label
                htmlFor="sheet-amount"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Amount ({selectedSymbol})
              </label>
              <input
                id="sheet-amount"
                type="text"
                inputMode="decimal"
                autoFocus
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (amountError) setAmountError(null);
                }}
                placeholder="0"
                className={`h-13 w-full rounded-xl border bg-slate-50 px-3.5 text-right font-mono text-2xl font-bold tabular-nums focus:bg-white focus:outline-none dark:bg-slate-950 ${
                  kind === 'debit'
                    ? 'border-red-200 text-red-600 focus:border-red-500 dark:border-red-900/60 dark:text-red-400'
                    : 'border-emerald-200 text-emerald-700 focus:border-emerald-600 dark:border-emerald-900/60 dark:text-emerald-400'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="sheet-currency"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Currency
              </label>
              <select
                id="sheet-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-13 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {GLOBAL_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {currency !== baseCurrency && validNumeric > 0 && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
              Converted to base currency ({baseCurrency}):{' '}
              <span className="font-mono font-bold tabular-nums">
                {baseSymbol} {Math.round(convertedBaseAmount).toLocaleString('en-US')}
              </span>
            </div>
          )}

          {/* Total Amount (Receipt & Expense Verification) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-950/60">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="sheet-total-amount"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Total Amount ({selectedSymbol}) — Receipt Verification
              </label>

              {aiVerifyLoading ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  AI scanning receipt...
                </span>
              ) : aiVerifyResult?.detectedTotal !== null && aiVerifyResult?.detectedTotal ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  AI Detected ({aiVerifyResult.confidence})
                </span>
              ) : receiptImage ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                  Manual Input
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <input
                id="sheet-total-amount"
                type="text"
                inputMode="decimal"
                value={receiptTotal}
                onChange={(e) => {
                  setReceiptTotal(e.target.value);
                  setReceiptTotalTouched(true);
                  setAllowMismatchConfirm(false);
                  if (amountError) setAmountError(null);
                }}
                placeholder="Enter receipt grand total to verify"
                className={`h-11 w-full rounded-xl border bg-white px-3.5 text-right font-mono text-base font-bold tabular-nums focus:outline-none dark:bg-slate-900 ${
                  hasVerifiedMatch
                    ? 'border-emerald-400 text-emerald-700 focus:border-emerald-600 dark:border-emerald-700 dark:text-emerald-300'
                    : hasTotalMismatch
                      ? 'border-amber-400 text-amber-800 focus:border-amber-600 dark:border-amber-700 dark:text-amber-300'
                      : 'border-slate-200 text-slate-900 focus:border-blue-600 dark:border-slate-700 dark:text-white'
                }`}
              />
              {validReceiptTotal > 0 && validNumeric === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAmount(String(validReceiptTotal));
                    setAmountError(null);
                  }}
                  className="inline-flex h-11 shrink-0 items-center rounded-xl bg-blue-700 px-3 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
                >
                  Use as Amount
                </button>
              )}
            </div>

            {/* Match / Mismatch / AI Fallback Feedback */}
            {hasVerifiedMatch && (
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Verified match: Entry amount matches receipt total ({selectedSymbol}{' '}
                  {validReceiptTotal.toLocaleString('en-US')}).
                </span>
              </div>
            )}

            {hasTotalMismatch && (
              <div className="mt-2 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <div className="flex items-start gap-2 font-semibold">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    Mismatch detected: Entry Amount ({selectedSymbol}{' '}
                    {validNumeric.toLocaleString('en-US')}) differs from Total Amount (
                    {selectedSymbol} {validReceiptTotal.toLocaleString('en-US')}) by{' '}
                    {selectedSymbol}{' '}
                    {totalDifference.toLocaleString('en-US', {
                      maximumFractionDigits: 2,
                    })}
                    .
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAmount(String(validReceiptTotal));
                      setAllowMismatchConfirm(false);
                      setAmountError(null);
                    }}
                    className="inline-flex h-8 items-center rounded-lg bg-amber-700 px-2.5 text-[11px] font-bold text-white hover:bg-amber-800 cursor-pointer"
                  >
                    Use Receipt Total ({selectedSymbol}{' '}
                    {validReceiptTotal.toLocaleString('en-US')})
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowMismatchConfirm}
                      onChange={(e) => {
                        setAllowMismatchConfirm(e.target.checked);
                        if (e.target.checked && amountError) setAmountError(null);
                      }}
                      className="h-3.5 w-3.5 rounded border-amber-400 accent-amber-700"
                    />
                    <span>Confirm difference anyway</span>
                  </label>
                </div>
              </div>
            )}

            {aiVerifyError && !aiVerifyLoading && (
              <p className="mt-2 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                {aiVerifyError}
              </p>
            )}
          </div>

          {amountError && (
            <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
              {amountError}
            </p>
          )}

          {/* Searchable Pakistan Banks Dropdown with Badges + Branch Sub-Field */}
          <BankPickerDropdown
            selectedBankCode={selectedBankCode}
            branchDetail={branchDetail}
            onSelectBank={handleSelectBank}
            onBranchDetailChange={handleBranchChange}
          />

          {/* Narration + Suggestions */}
          <div>
            <label
              htmlFor="sheet-narration"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Narration / Description
            </label>
            <input
              id="sheet-narration"
              type="text"
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              placeholder={
                kind === 'debit' ? 'e.g. SALES / SUPPLIER PAYMENT' : 'e.g. PAYMENT TRANSFER IN HBL'
              }
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />

            {narrationSuggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {narrationSuggestions.slice(0, 4).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setNarration(item)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date, Inv No#, Category & Tax */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label
                htmlFor="sheet-date"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Date
              </label>
              <input
                id="sheet-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="sheet-inv"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Inv No# (Optional)
              </label>
              <input
                id="sheet-inv"
                type="text"
                value={invNo}
                onChange={(e) => setInvNo(e.target.value)}
                placeholder="-"
                className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="min-w-0">
              <div className="mb-1.5 flex items-center justify-between gap-1.5">
                <label
                  htmlFor="sheet-category"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Category
                </label>
                {onToggleAutoSuggestCategory && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoSuggestCategory}
                    onClick={onToggleAutoSuggestCategory}
                    title="Toggle AI expense category auto-suggest"
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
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
                id="sheet-category"
                value={expenseCategory}
                onChange={(e) => {
                  setExpenseCategory(e.target.value);
                  setCategoryTouched(e.target.value !== '');
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="">Auto-detect</option>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="sheet-tax"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Tax % (VAT/GST)
              </label>
              <input
                id="sheet-tax"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                placeholder="0%"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          {/* AI Category Suggestion Feedback Bar */}
          {autoSuggestCategory && (catSuggestLoading || catSuggestion || catSuggestError) && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/75 px-3 py-2 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/35">
              {catSuggestLoading ? (
                <div className="flex items-center gap-2 font-semibold text-indigo-800 dark:text-indigo-200">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>AI analyzing narration to suggest expense category...</span>
                </div>
              ) : catSuggestion ? (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-indigo-900 dark:text-indigo-100">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                      <span>
                        {catSuggestion.source === 'offline' ? 'Keyword Match:' : 'AI Category:'}{' '}
                        <strong>{catSuggestion.suggestedCategory}</strong>
                      </span>
                    </div>
                    {expenseCategory !== catSuggestion.suggestedCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          setExpenseCategory(catSuggestion.suggestedCategory);
                          setCategoryTouched(false);
                        }}
                        className="rounded-lg bg-indigo-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-800 cursor-pointer"
                      >
                        Apply {catSuggestion.suggestedCategory}
                      </button>
                    )}
                  </div>
                  {catSuggestion.reason && (
                    <p className="text-[11px] text-indigo-800/85 dark:text-indigo-200/85">
                      {catSuggestion.reason}
                    </p>
                  )}
                  {catSuggestion.alternatives.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                        Alternatives:
                      </span>
                      {catSuggestion.alternatives.map((alt) => (
                        <button
                          key={alt}
                          type="button"
                          onClick={() => {
                            setExpenseCategory(alt);
                            setCategoryTouched(true);
                          }}
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                            expenseCategory === alt
                              ? 'border-indigo-700 bg-indigo-700 text-white'
                              : 'border-indigo-200 bg-white text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-200'
                          }`}
                        >
                          {alt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : catSuggestError ? (
                <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  {catSuggestError}
                </p>
              ) : null}
            </div>
          )}

          {/* Live Monthly Category Budget Check */}
          {kind === 'debit' &&
            categoryBudgetSummary &&
            date.startsWith(categoryBudgetSummary.monthKey) &&
            (() => {
              const resolvedCat =
                expenseCategory ||
                catSuggestion?.suggestedCategory ||
                (narration.trim() ? inferExpenseCategory(narration) : '');
              if (!resolvedCat) return null;
              const status = categoryBudgetSummary.statuses.find(
                (s) => s.category === resolvedCat && s.limit !== null
              );
              if (!status || status.limit === null) return null;
              const enteredNum = Number(amount.replace(/,/g, ''));
              const addedBase =
                !Number.isNaN(enteredNum) && enteredNum > 0
                  ? convertCurrencyAmount(enteredNum, currency, baseCurrency, exchangeRates)
                  : 0;
              const projected = Math.round((status.spent + addedBase) * 100) / 100;
              const exceeds = projected > status.limit;
              const excess = exceeds ? Math.round((projected - status.limit) * 100) / 100 : 0;
              const baseSym = getCurrencySymbol(baseCurrency);

              return (
                <div
                  role={exceeds ? 'alert' : undefined}
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    exceeds
                      ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-800/80 dark:bg-red-950/45 dark:text-red-200'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                  }`}
                >
                  {exceeds ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>
                    {exceeds
                      ? `Monthly budget exceeded for ${resolvedCat}: ${baseSym} ${Math.round(projected).toLocaleString('en-US')} / ${baseSym} ${Math.round(status.limit).toLocaleString('en-US')} (+${baseSym} ${Math.round(excess).toLocaleString('en-US')} over).`
                      : `${resolvedCat} monthly budget: ${baseSym} ${Math.round(projected).toLocaleString('en-US')} / ${baseSym} ${Math.round(status.limit).toLocaleString('en-US')}.`}
                  </span>
                </div>
              );
            })()}

          {/* Bank / Cheque Remark */}
          <div>
            <label
              htmlFor="sheet-remark"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Bank / Cheque Remark (Optional)
            </label>
            <textarea
              id="sheet-remark"
              rows={2}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="MEEZAN BANK LTD (Shahrah-e-Faisal)&#10;CHEQUE NO (...)"
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {/* Attach Receipt (Camera Access + Upload + Preview Thumbnail) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Attach Receipt Photo
              </span>
              <div className="flex items-center gap-2">
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    void handleReceiptFileChange(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={receiptBusy}
                  onClick={handleOpenCamera}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-700 px-3 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{receiptBusy ? 'Processing...' : 'Attach Receipt'}</span>
                </button>
                <button
                  type="button"
                  disabled={receiptBusy}
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Gallery</span>
                </button>
              </div>
            </div>

            {cameraOpen && (
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-300 bg-slate-950 dark:border-slate-700">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="max-h-56 w-full object-cover"
                />
                <div className="flex items-center justify-between gap-2 bg-slate-900 p-2.5">
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-600 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSnapCameraPhoto}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Capture Receipt
                  </button>
                </div>
              </div>
            )}

            {receiptImage && !cameraOpen && (
              <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={receiptImage}
                      alt="Receipt preview"
                      className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Receipt Attached
                      </div>
                      <div className="truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        {aiVerifyLoading
                          ? 'Scanning receipt total with AI...'
                          : aiVerifyResult?.merchantName
                            ? `${aiVerifyResult.merchantName}${
                                aiVerifyResult.detectedTotal !== null
                                  ? ` • ${aiVerifyResult.currencyFound || selectedSymbol} ${aiVerifyResult.detectedTotal.toLocaleString('en-US')}`
                                  : ''
                              }`
                            : 'Ready to save as row thumbnail'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={aiVerifyLoading}
                      onClick={() => void runReceiptAiVerification(receiptImage, true)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-50 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200 cursor-pointer"
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      <span>{aiVerifyLoading ? 'Scanning' : 'Re-scan AI'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveReceipt}
                      aria-label="Remove attached receipt"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {aiVerifyResult?.summary && (
                  <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-300">
                    {aiVerifyResult.summary}
                  </p>
                )}
              </div>
            )}

            {receiptError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {receiptError}
              </p>
            )}
          </div>

          {/* Total + Save CTA */}
          <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:border-slate-800">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {kind === 'debit' ? 'You Gave (Debit)' : 'You Got (Credit)'}
              </div>
              <div
                className={`truncate font-display text-2xl font-bold tracking-tight tabular-nums ${
                  kind === 'debit'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {baseSymbol}{' '}
                {validNumeric > 0
                  ? Math.round(convertedBaseAmount).toLocaleString('en-US')
                  : '0'}
              </div>
            </div>

            <button
              type="submit"
              className={`inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-2xl px-7 text-sm font-bold text-white shadow-lg transition-transform active:scale-95 cursor-pointer ${
                kind === 'debit'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Save Entry</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

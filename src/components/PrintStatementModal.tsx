import { Check, FileDown, FileSpreadsheet, Printer, X } from 'lucide-react';
import { useState } from 'react';
import { getCurrencySymbol } from '../data/currenciesAndTaxes';
import type { ComputedLedgerRow, NumberFormatMode } from '../types/ledger';
import { formatAccountingNumber, formatHeaderDate } from '../utils/ledgerFormat';
import { downloadStatementPdf } from '../utils/pdfStatement';

interface PrintStatementModalProps {
  isOpen: boolean;
  company: string;
  businessName: string;
  fromDate: string;
  toDate: string;
  openingBalance: number;
  openingRemark: string;
  showOpeningRow: boolean;
  numberFormat: NumberFormatMode;
  baseCurrency: string;
  rows: ComputedLedgerRow[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  onExportCsv: () => void;
  onClose: () => void;
}

export function PrintStatementModal({
  isOpen,
  company,
  businessName,
  fromDate,
  toDate,
  openingBalance,
  openingRemark,
  showOpeningRow,
  numberFormat,
  baseCurrency,
  rows,
  totalDebit,
  totalCredit,
  closingBalance,
  onExportCsv,
  onClose,
}: PrintStatementModalProps) {
  const [pdfSavedName, setPdfSavedName] = useState<string | null>(null);
  const [printTried, setPrintTried] = useState(false);

  if (!isOpen) return null;

  const sym = getCurrencySymbol(baseCurrency);

  const handleDownloadPdf = () => {
    const filename = downloadStatementPdf({
      company,
      businessName,
      fromDate,
      toDate,
      openingBalance,
      openingRemark,
      showOpeningRow,
      numberFormat,
      baseCurrency,
      rows,
      totalDebit,
      totalCredit,
      closingBalance,
    });
    setPdfSavedName(filename);
  };

  const handleSystemPrint = () => {
    setPrintTried(true);
    try {
      window.print();
    } catch {
      // Handled gracefully by helper message below
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-modal-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#16a34a] dark:text-[#4ade80]">
              INFINITY LEDGER · A4 Landscape
            </div>
            <h2
              id="print-modal-title"
              className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              Print or Download PDF
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close print dialog"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
          <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
            {company || 'Untitled Account'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {fromDate ? formatHeaderDate(fromDate) : 'Start'} to{' '}
            {toDate ? formatHeaderDate(toDate) : 'Present'} · {rows.length} entries
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200 pt-2.5 text-right dark:border-slate-800">
            <div>
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Total Debit
              </div>
              <div className="font-mono text-xs font-bold tabular-nums text-red-600 dark:text-red-400">
                {sym} {formatAccountingNumber(totalDebit, numberFormat)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Total Credit
              </div>
              <div className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {sym} {formatAccountingNumber(totalCredit, numberFormat)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Closing Bal
              </div>
              <div className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                {sym}{' '}
                {formatAccountingNumber(closingBalance, numberFormat, {
                  useParentheses: true,
                  zeroAsDash: true,
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16a34a] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#15803d] cursor-pointer"
          >
            <FileDown className="h-4 w-4 shrink-0" />
            <span>Download A4 PDF Statement</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleSystemPrint}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span>System Print</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onExportCsv();
              }}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {pdfSavedName && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
            <Check className="h-4 w-4 shrink-0" />
            <span className="truncate">Saved: {pdfSavedName}</span>
          </div>
        )}

        {printTried && (
          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            If your mobile browser or preview window blocks system print, use{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              Download A4 PDF Statement
            </strong>{' '}
            above to save and share the ready-to-print PDF directly.
          </p>
        )}
      </div>
    </div>
  );
}

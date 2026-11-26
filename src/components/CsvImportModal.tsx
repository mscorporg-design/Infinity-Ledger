import { AlertCircle, CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { ParsedCsvLedgerResult } from '../utils/csvLedger';
import { formatAccountingNumber, formatStatementDate, parseAmount } from '../utils/ledgerFormat';

interface CsvImportModalProps {
  isOpen: boolean;
  fileName: string;
  parsed: ParsedCsvLedgerResult | null;
  parseError: string | null;
  existingEntriesCount: number;
  dayFirst: boolean;
  onToggleDayFirst: (nextDayFirst: boolean) => void;
  onClose: () => void;
  onConfirmImport: (mode: 'append' | 'replace') => void;
}

export function CsvImportModal({
  isOpen,
  fileName,
  parsed,
  parseError,
  existingEntriesCount,
  dayFirst,
  onToggleDayFirst,
  onClose,
  onConfirmImport,
}: CsvImportModalProps) {
  if (!isOpen) return null;

  const previewRows = parsed?.entries.slice(0, 4) ?? [];
  const totalDebit =
    parsed?.entries.reduce((sum, e) => sum + parseAmount(e.debit), 0) ?? 0;
  const totalCredit =
    parsed?.entries.reduce((sum, e) => sum + parseAmount(e.credit), 0) ?? 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-[#EAE3DC] bg-white px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#2E202B] shadow-2xl dark:border-white/15 dark:bg-[#1B1724] dark:text-[#F6F1FA] sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#DED4CC] dark:bg-white/20 sm:hidden"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <FileSpreadsheet
                className="h-4 w-4 shrink-0 text-[#EE8942] dark:text-[#F6A463]"
                aria-hidden="true"
              />
              <h2
                id="csv-import-title"
                className="truncate font-display text-lg font-bold tracking-tight"
              >
                Import CSV Entries
              </h2>
            </div>
            <p className="mt-0.5 truncate text-xs text-[#7C6D76] dark:text-[#A99CB5]">
              {fileName || 'Uploaded CSV file'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import dialog"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#8A7C84] hover:bg-black/5 hover:text-[#2E202B] dark:text-[#A99CB5] dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {parseError ? (
          <div className="mt-4 rounded-[20px] border border-[#F3BEB6] bg-[#FDF0ED] p-4 text-xs text-[#8E2A1E] dark:border-[#7B3B3E] dark:bg-[#3A1E22] dark:text-[#FBC4BD]">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-bold">Could Not Parse CSV File</div>
                <p>{parseError}</p>
              </div>
            </div>
          </div>
        ) : parsed ? (
          <div className="mt-4 space-y-4">
            {/* Summary strip */}
            <div className="rounded-[20px] border border-[#EAE3DC] bg-[#FAF7F4] p-3.5 text-xs dark:border-white/10 dark:bg-[#120F18]">
              <div className="flex items-center gap-2 font-semibold text-[#157F54] dark:text-[#6EE7B7]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Parsed {parsed.entries.length}{' '}
                  {parsed.entries.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[#6C5E66] dark:text-[#C4B8CF]">
                <span>
                  Debit:{' '}
                  <strong className="font-mono font-semibold tabular-nums text-[#C85F1D] dark:text-[#F8A568]">
                    Rs. {formatAccountingNumber(totalDebit, 'auto', { zeroAsDash: false })}
                  </strong>
                </span>
                <span>
                  Credit:{' '}
                  <strong className="font-mono font-semibold tabular-nums text-[#6252B0] dark:text-[#B9ACEB]">
                    Rs. {formatAccountingNumber(totalCredit, 'auto', { zeroAsDash: false })}
                  </strong>
                </span>
              </div>
              {parsed.invalidDatesCount > 0 && (
                <p className="mt-2 text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]">
                  {parsed.invalidDatesCount}{' '}
                  {parsed.invalidDatesCount === 1 ? 'row had' : 'rows had'} an unrecognized date format and can be edited after import.
                </p>
              )}
            </div>

            {/* Date order selector for numeric dates like 04/11/2026 */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#6C5E66] dark:text-[#C4B8CF]">
                Numeric date order
              </span>
              <div
                role="group"
                aria-label="Numeric CSV date format order"
                className="inline-flex items-center rounded-2xl border border-[#EAE3DC] bg-[#FAF7F4] p-1 dark:border-white/10 dark:bg-[#120F18]"
              >
                <button
                  type="button"
                  onClick={() => onToggleDayFirst(true)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    dayFirst
                      ? 'bg-white text-[#2E202B] shadow-xs dark:bg-[#292236] dark:text-white'
                      : 'text-[#7C6D76] hover:text-[#2E202B] dark:text-[#A99CB5] dark:hover:text-white'
                  }`}
                >
                  DD/MM/YYYY
                </button>
                <button
                  type="button"
                  onClick={() => onToggleDayFirst(false)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    !dayFirst
                      ? 'bg-white text-[#2E202B] shadow-xs dark:bg-[#292236] dark:text-white'
                      : 'text-[#7C6D76] hover:text-[#2E202B] dark:text-[#A99CB5] dark:hover:text-white'
                  }`}
                >
                  MM/DD/YYYY
                </button>
              </div>
            </div>

            {/* Preview table */}
            <div className="divide-y divide-[#EFE8E1] rounded-[18px] border border-[#EAE3DC] bg-white text-xs dark:divide-white/10 dark:border-white/10 dark:bg-[#16121F]">
              {previewRows.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-[#2E202B] dark:text-[#F6F1FA]">
                      {entry.narration || 'No narration'}
                    </div>
                    <div className="mt-0.5 text-[11px] tabular-nums text-[#8A7C84] dark:text-[#A99CB5]">
                      {entry.date ? `${formatStatementDate(entry.date)} (${entry.date})` : 'No date'}
                      {entry.invNo ? ` · Inv ${entry.invNo}` : ''}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[11px] font-semibold tabular-nums">
                    {entry.debit ? (
                      <span className="text-[#C85F1D] dark:text-[#F8A568]">
                        Dr {formatAccountingNumber(parseAmount(entry.debit), 'auto')}
                      </span>
                    ) : entry.credit ? (
                      <span className="text-[#6252B0] dark:text-[#B9ACEB]">
                        Cr {formatAccountingNumber(parseAmount(entry.credit), 'auto')}
                      </span>
                    ) : (
                      <span className="text-[#8A7C84]">—</span>
                    )}
                  </div>
                </div>
              ))}
              {parsed.entries.length > previewRows.length && (
                <div className="px-3.5 py-2 text-center text-[11px] font-medium text-[#8A7C84] dark:text-[#A99CB5]">
                  +{parsed.entries.length - previewRows.length} more{' '}
                  {parsed.entries.length - previewRows.length === 1 ? 'entry' : 'entries'}
                </div>
              )}
            </div>

            {existingEntriesCount === 0 && (
              <div className="text-[11px] text-[#7C6D76] dark:text-[#A99CB5]">
                Date range will expand automatically so all imported rows are visible.
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {existingEntriesCount > 0 && (
                <button
                  type="button"
                  onClick={() => onConfirmImport('append')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-[#EAE3DC] bg-[#FAF7F4] px-4 py-2 text-xs font-semibold text-[#2E202B] transition-colors hover:bg-[#F3ECE6] dark:border-white/12 dark:bg-[#221C2D] dark:text-[#F6F1FA] dark:hover:bg-[#2B2338] cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-[#EE8942]" aria-hidden="true" />
                  <span>Append ({parsed.entries.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onConfirmImport('replace')}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#EE8942] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DF7932] dark:text-[#161018] dark:hover:bg-[#F79C5B] cursor-pointer ${
                  existingEntriesCount === 0 ? 'sm:col-span-2' : ''
                }`}
              >
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                <span>
                  {existingEntriesCount > 0
                    ? `Replace Entries (${parsed.entries.length})`
                    : `Populate Ledger (${parsed.entries.length})`}
                </span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

import {
  BookmarkCheck,
  BookmarkPlus,
  Download,
  FolderOpen,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LedgerDocument, SavedStatement } from '../types/ledger';
import {
  formatAccountingNumber,
  formatStatementDate,
} from '../utils/ledgerFormat';
import { buildDefaultStatementTitle } from '../utils/savedStatements';

interface SavedStatementsModalProps {
  isOpen: boolean;
  ledger: LedgerDocument;
  currentRowCount: number;
  currentTotalDebit: number;
  currentTotalCredit: number;
  currentClosingBalance: number;
  savedStatements: SavedStatement[];
  onClose: () => void;
  onSaveStatement: (title: string) => void;
  onOpenAsLedger: (statement: SavedStatement) => void;
  onLoadIntoCurrent: (statement: SavedStatement) => void;
  onExportCsv: (statement: SavedStatement) => void;
  onDeleteStatement: (id: string) => void;
}

export function SavedStatementsModal({
  isOpen,
  ledger,
  currentRowCount,
  currentTotalDebit,
  currentTotalCredit,
  currentClosingBalance,
  savedStatements,
  onClose,
  onSaveStatement,
  onOpenAsLedger,
  onLoadIntoCurrent,
  onExportCsv,
  onDeleteStatement,
}: SavedStatementsModalProps) {
  const [title, setTitle] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(buildDefaultStatementTitle(ledger));
    setJustSaved(false);
    setConfirmDeleteId(null);
  }, [isOpen, ledger]);

  if (!isOpen) return null;

  const periodLabel = `${ledger.fromDate ? formatStatementDate(ledger.fromDate) : 'Start'} — ${
    ledger.toDate ? formatStatementDate(ledger.toDate) : 'Present'
  }`;

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveStatement(title);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-statements-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-[#EAE3DC] bg-white px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#2E202B] shadow-2xl dark:border-white/15 dark:bg-[#1B1724] dark:text-[#F6F1FA] sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#DED4CC] dark:bg-white/20 sm:hidden"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="saved-statements-title"
              className="font-display text-lg font-bold tracking-tight"
            >
              Ledger Statements
            </h2>
            <p className="mt-0.5 text-xs text-[#7C6D76] dark:text-[#A99CB5]">
              Save point-in-time statement snapshots on this device and reopen or export them anytime.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved statements dialog"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#8A7C84] hover:bg-black/5 hover:text-[#2E202B] dark:text-[#A99CB5] dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Save Current Statement Form */}
        <form
          onSubmit={handleSaveSubmit}
          className="mt-4 rounded-[22px] border border-[#EAE3DC] bg-[#FAF7F4] p-4 dark:border-white/10 dark:bg-[#120F18]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6C5E66] dark:text-[#C4B8CF]">
            <span className="font-semibold text-[#2E202B] dark:text-[#F6F1FA]">
              Save Current Statement
            </span>
            <span className="tabular-nums">
              {periodLabel} · {currentRowCount} {currentRowCount === 1 ? 'row' : 'rows'}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6C5E66] dark:text-[#C4B8CF]">
            <span>
              Debit:{' '}
              <strong className="font-mono font-semibold tabular-nums text-[#C85F1D] dark:text-[#F8A568]">
                Rs. {formatAccountingNumber(currentTotalDebit, ledger.numberFormat, { zeroAsDash: false })}
              </strong>
            </span>
            <span>
              Credit:{' '}
              <strong className="font-mono font-semibold tabular-nums text-[#6252B0] dark:text-[#B9ACEB]">
                Rs. {formatAccountingNumber(currentTotalCredit, ledger.numberFormat, { zeroAsDash: false })}
              </strong>
            </span>
            <span>
              Balance:{' '}
              <strong className="font-mono font-semibold tabular-nums text-[#2E202B] dark:text-[#F6F1FA]">
                Rs. {formatAccountingNumber(currentClosingBalance, ledger.numberFormat, { useParentheses: true, zeroAsDash: false })}
              </strong>
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              aria-label="Statement title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Statement title (e.g. Nov 2026 Closing)"
              className="h-11 min-w-0 flex-1 rounded-2xl border border-[#E7DFD8] bg-white px-3.5 text-sm font-semibold text-[#2E202B] focus:border-[#EE8942] focus:outline-none dark:border-white/12 dark:bg-[#1E1929] dark:text-[#F6F1FA] dark:focus:border-[#F69C58]"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#EE8942] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DF7932] dark:text-[#161018] dark:hover:bg-[#F79C5B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {justSaved ? (
                <>
                  <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Statement Saved</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Save Statement</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Saved Statements Archive */}
        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-bold tracking-wide text-[#6C5E66] dark:text-[#C4B8CF]">
              Saved Statements ({savedStatements.length})
            </h3>
          </div>

          {savedStatements.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-[#DFD5CC] px-4 py-8 text-center text-xs text-[#8A7C84] dark:border-white/15 dark:text-[#A99CB5]">
              No saved statements yet. Save the current view above to keep a snapshot for future reference or CSV export.
            </div>
          ) : (
            <div className="divide-y divide-[#EFE8E1] rounded-[22px] border border-[#EAE3DC] bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#16121F]">
              {savedStatements.map((stmt) => {
                const stmtPeriod = `${stmt.fromDate ? formatStatementDate(stmt.fromDate) : 'Start'} — ${
                  stmt.toDate ? formatStatementDate(stmt.toDate) : 'Present'
                }`;
                const savedDateText = new Date(stmt.savedAt).toLocaleDateString('en-US', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                });
                const isConfirming = confirmDeleteId === stmt.id;

                return (
                  <div key={stmt.id} className="p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-sm font-bold text-[#2E202B] dark:text-[#F6F1FA]">
                          {stmt.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#7C6D76] dark:text-[#A99CB5]">
                          <span className="truncate max-w-[170px] font-medium">
                            {stmt.company || 'Untitled Ledger'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{stmtPeriod}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {stmt.entries.length} {stmt.entries.length === 1 ? 'row' : 'rows'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Saved {savedDateText}</span>
                        </div>
                      </div>

                      <div className="text-right font-mono text-xs font-bold tabular-nums text-[#2E202B] dark:text-[#F6F1FA]">
                        Rs.{' '}
                        {formatAccountingNumber(stmt.closingBalance, stmt.numberFormat, {
                          useParentheses: true,
                          zeroAsDash: false,
                        })}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#7C6D76] dark:text-[#A99CB5]">
                        <span>
                          Dr:{' '}
                          <span className="font-mono font-semibold tabular-nums text-[#C85F1D] dark:text-[#F8A568]">
                            {formatAccountingNumber(stmt.totalDebit, stmt.numberFormat, { zeroAsDash: false })}
                          </span>
                        </span>
                        <span>
                          Cr:{' '}
                          <span className="font-mono font-semibold tabular-nums text-[#6252B0] dark:text-[#B9ACEB]">
                            {formatAccountingNumber(stmt.totalCredit, stmt.numberFormat, { zeroAsDash: false })}
                          </span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onOpenAsLedger(stmt);
                            onClose();
                          }}
                          title="Open as a new ledger tab"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-[#FAF7F4] px-2.5 py-1.5 text-[11px] font-semibold text-[#2E202B] transition-colors hover:bg-[#F3ECE6] dark:border-white/12 dark:bg-[#221C2D] dark:text-[#F6F1FA] dark:hover:bg-[#2C243A] whitespace-nowrap cursor-pointer"
                        >
                          <FolderOpen className="h-3.5 w-3.5 text-[#EE8942]" aria-hidden="true" />
                          <span>Open Tab</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onLoadIntoCurrent(stmt);
                            onClose();
                          }}
                          title="Replace current ledger with this statement (undoable)"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-[#FAF7F4] px-2.5 py-1.5 text-[11px] font-semibold text-[#2E202B] transition-colors hover:bg-[#F3ECE6] dark:border-white/12 dark:bg-[#221C2D] dark:text-[#F6F1FA] dark:hover:bg-[#2C243A] whitespace-nowrap cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-[#6A5AB5] dark:text-[#B9ACEF]" aria-hidden="true" />
                          <span>Restore</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onExportCsv(stmt)}
                          title="Download statement as CSV"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-[#FAF7F4] px-2.5 py-1.5 text-[11px] font-semibold text-[#2E202B] transition-colors hover:bg-[#F3ECE6] dark:border-white/12 dark:bg-[#221C2D] dark:text-[#F6F1FA] dark:hover:bg-[#2C243A] whitespace-nowrap cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>CSV</span>
                        </button>

                        {!isConfirming ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(stmt.id)}
                            aria-label={`Delete saved statement ${stmt.title}`}
                            title="Delete saved statement"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#9B8D95] transition-colors hover:bg-[#FDF0ED] hover:text-[#B93829] dark:text-[#8E819C] dark:hover:bg-[#3A1E22] dark:hover:text-[#F89E93] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteStatement(stmt.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[36px] rounded-xl bg-[#B93829] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#9C2B1E] cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[36px] rounded-xl px-2 py-1 text-[11px] font-semibold text-[#6C5E66] hover:bg-[#FAF7F4] dark:text-[#C4B8CF] dark:hover:bg-[#221C2D] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { BookOpen, Check, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { LedgerDocument } from '../types/ledger';

interface LedgerSwitcherProps {
  ledgers: LedgerDocument[];
  activeLedgerId: string;
  onSelectLedger: (id: string) => void;
  onCreateLedger: (companyName: string) => void;
  onDeleteLedger: (id: string) => void;
}

export function LedgerSwitcher({
  ledgers,
  activeLedgerId,
  onSelectLedger,
  onCreateLedger,
  onDeleteLedger,
}: LedgerSwitcherProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateLedger(newName);
    setNewName('');
    setIsCreating(false);
  };

  return (
    <section
      aria-label="Ledgers switcher"
      className="no-print card-elevated mb-4 rounded-2xl px-3.5 py-3 sm:px-4"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            <BookOpen className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            Parties / Ledgers
          </span>

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
            {ledgers.map((item) => {
              const isActive = item.id === activeLedgerId;
              const isConfirmingDelete = confirmDeleteId === item.id;

              return (
                <div
                  key={item.id}
                  className={`inline-flex max-w-full items-center rounded-xl border transition-colors ${
                    isActive
                      ? 'border-blue-600/40 bg-blue-50 dark:border-blue-500/40 dark:bg-blue-950/60'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteId(null);
                      onSelectLedger(item.id);
                    }}
                    className={`min-h-[38px] max-w-[calc(100vw-110px)] truncate px-3 py-1.5 text-xs font-semibold sm:max-w-[230px] cursor-pointer ${
                      isActive
                        ? 'text-blue-900 dark:text-blue-200'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.company || 'Untitled Ledger'}
                  </button>

                  {ledgers.length > 1 && !isConfirmingDelete && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(item.id);
                      }}
                      title={`Delete ${item.company || 'ledger'}`}
                      aria-label={`Delete ${item.company || 'ledger'}`}
                      className="mr-1.5 flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {isConfirmingDelete && (
                    <div className="mr-1.5 flex items-center gap-1 pr-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteLedger(item.id);
                          setConfirmDeleteId(null);
                        }}
                        title="Confirm delete ledger"
                        aria-label="Confirm delete ledger"
                        className="rounded-lg bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        title="Cancel"
                        aria-label="Cancel delete"
                        className="rounded-lg px-1.5 py-1 font-semibold text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Add New Ledger Control */}
        {!isCreating ? (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Party Ledger
          </button>
        ) : (
          <form onSubmit={handleSubmit} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Party / Company Name..."
              aria-label="New ledger company name"
              autoFocus
              className="h-10 min-w-0 flex-1 rounded-xl border border-blue-600 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none dark:border-blue-500 dark:bg-slate-950 dark:text-white sm:h-9 sm:w-52 sm:flex-none"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 sm:h-9 whitespace-nowrap cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setNewName('');
              }}
              className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 sm:h-9 cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

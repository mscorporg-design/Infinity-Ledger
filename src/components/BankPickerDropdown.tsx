import { Building, Check, ChevronDown, Landmark, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PAKISTAN_BANKS, type PakistanBank } from '../data/pakistanBanks';

interface BankPickerDropdownProps {
  selectedBankCode: string;
  branchDetail: string;
  onSelectBank: (bank: PakistanBank | null) => void;
  onBranchDetailChange: (val: string) => void;
}

const CATEGORIES: PakistanBank['category'][] = [
  'Commercial',
  'Islamic',
  'Microfinance & Digital',
  'Specialized & Foreign',
];

export function BankBadgeIcon({
  bank,
  size = 'md',
}: {
  bank: PakistanBank;
  size?: 'sm' | 'md';
}) {
  const dim = size === 'sm' ? 'h-6 w-6 text-[9px] rounded-md' : 'h-8 w-8 text-[10px] rounded-lg';
  return (
    <span
      style={{ backgroundColor: bank.badgeBg, color: bank.badgeText }}
      className={`inline-flex shrink-0 items-center justify-center font-mono font-bold tracking-tight shadow-xs ${dim}`}
      aria-hidden="true"
    >
      {bank.shortLabel}
    </span>
  );
}

export function BankPickerDropdown({
  selectedBankCode,
  branchDetail,
  onSelectBank,
  onBranchDetailChange,
}: BankPickerDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selectedBank = useMemo(
    () => PAKISTAN_BANKS.find((b) => b.code === selectedBankCode) ?? null,
    [selectedBankCode]
  );

  const filteredBanks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PAKISTAN_BANKS;
    return PAKISTAN_BANKS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.shortLabel.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => searchRef.current?.focus());
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Landmark className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          <span>Pakistan Bank / Wallet Account</span>
        </label>
        {selectedBank && (
          <button
            type="button"
            onClick={() => {
              onSelectBank(null);
              onBranchDetailChange('');
              setQuery('');
            }}
            className="text-[11px] font-semibold text-red-600 hover:underline dark:text-red-400 cursor-pointer"
          >
            Clear bank
          </button>
        )}
      </div>

      {/* Trigger Button */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="listbox"
          className="flex min-h-[46px] w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition-colors hover:border-blue-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:hover:border-blue-500 cursor-pointer"
        >
          {selectedBank ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <BankBadgeIcon bank={selectedBank} />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {selectedBank.name}
                </div>
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {selectedBank.category}
                </div>
              </div>
            </div>
          ) : (
            <span className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
              Search &amp; pick bank (HBL, Meezan, UBL, MCB, EasyPaisa...)
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {/* Searchable Dropdown List */}
        {open && (
          <div className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-100 p-2 dark:border-slate-800">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Type HBL, Meezan, UBL, MCB, JazzCash..."
                  aria-label="Search Pakistani banks"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-7 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear bank search"
                    className="absolute right-2 top-2 rounded-full p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div role="listbox" className="max-h-60 overflow-y-auto p-1.5">
              {filteredBanks.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching Pakistani bank found.
                </div>
              ) : (
                CATEGORIES.map((category) => {
                  const group = filteredBanks.filter((b) => b.category === category);
                  if (group.length === 0) return null;
                  return (
                    <div key={category} className="mb-1.5 last:mb-0">
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {category}
                      </div>
                      <div className="space-y-0.5">
                        {group.map((bank) => {
                          const isSelected = bank.code === selectedBankCode;
                          return (
                            <button
                              key={bank.code}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                onSelectBank(bank);
                                setOpen(false);
                                setQuery('');
                              }}
                              className={`flex min-h-[42px] w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200'
                                  : 'hover:bg-slate-100 text-slate-800 dark:text-slate-200 dark:hover:bg-slate-800'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <BankBadgeIcon bank={bank} size="sm" />
                                <span className="truncate text-xs font-semibold">
                                  {bank.name}
                                </span>
                              </div>
                              {isSelected && (
                                <Check
                                  className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Sub-field: Branch Name / Branch Code (shown smoothly when a bank is selected) */}
      {selectedBank && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-900/60 dark:bg-blue-950/30">
          <label
            htmlFor="sheet-bank-branch"
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-blue-900 dark:text-blue-200"
          >
            <Building className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <span>Branch Name / Branch Code (Optional)</span>
          </label>
          <input
            id="sheet-bank-branch"
            type="text"
            value={branchDetail}
            onChange={(e) => onBranchDetailChange(e.target.value)}
            placeholder="e.g. Shahrah-e-Faisal / Br Code 0142"
            className="h-10 w-full rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-blue-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
      )}
    </div>
  );
}

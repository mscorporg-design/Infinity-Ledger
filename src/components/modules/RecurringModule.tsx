import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { EXPENSE_CATEGORIES, getCurrencySymbol } from '../../data/currenciesAndTaxes';
import { PAKISTAN_BANKS, findPakistanBank, type PakistanBank } from '../../data/pakistanBanks';
import type {
  FinanceSettings,
  LedgerDocument,
  RecurringFrequency,
  RecurringRule,
} from '../../types/ledger';
import { advanceRecurringDate } from '../../utils/recurringSchedule';
import { BankBadgeIcon, BankPickerDropdown } from '../BankPickerDropdown';

interface RecurringModuleProps {
  ledgers: LedgerDocument[];
  activeLedgerId: string;
  recurringRules: RecurringRule[];
  financeSettings: FinanceSettings;
  readOnly: boolean;
  onBackHome: () => void;
  onSaveRule: (rule: RecurringRule, isNew: boolean) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
  onPostRuleNow: (rule: RecurringRule) => Promise<number>;
  onRunDueRulesNow: () => Promise<number>;
  onOpenLedger: (ledgerId: string) => void;
}

function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

export function RecurringModule({
  ledgers,
  activeLedgerId,
  recurringRules,
  financeSettings,
  readOnly,
  onBackHome,
  onSaveRule,
  onDeleteRule,
  onPostRuleNow,
  onRunDueRulesNow,
  onOpenLedger,
}: RecurringModuleProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);

  const [ledgerId, setLedgerId] = useState(activeLedgerId || ledgers[0]?.id || '');
  const [kind, setKind] = useState<'debit' | 'credit'>('debit');
  const [amount, setAmount] = useState('');
  const [narration, setNarration] = useState('');
  const [invPrefix, setInvPrefix] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState('');
  const [selectedBankCode, setSelectedBankCode] = useState('');
  const [branchDetail, setBranchDetail] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('');
  const [remark, setRemark] = useState('');
  const [saving, setSaving] = useState(false);
  const [runningAll, setRunningAll] = useState(false);
  const [busyRuleId, setBusyRuleId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const baseSym = getCurrencySymbol(financeSettings.baseCurrency || 'PKR');
  const today = todayIso();

  const stats = useMemo(() => {
    const active = recurringRules.filter((r) => r.active);
    const dueCount = active.filter(
      (r) => r.nextRunDate <= today && (!r.endDate || r.nextRunDate <= r.endDate)
    ).length;
    const totalGenerated = recurringRules.reduce((sum, r) => sum + (r.generatedCount || 0), 0);
    return {
      total: recurringRules.length,
      active: active.length,
      dueCount,
      totalGenerated,
    };
  }, [recurringRules, today]);

  const resetForm = (targetLedgerId = activeLedgerId || ledgers[0]?.id || '') => {
    setEditingRule(null);
    setLedgerId(targetLedgerId);
    setKind('debit');
    setAmount('');
    setNarration('');
    setInvPrefix('');
    setFrequency('monthly');
    setStartDate(todayIso());
    setEndDate('');
    setSelectedBankCode('');
    setBranchDetail('');
    setExpenseCategory('');
    setRemark('');
    setError(null);
  };

  const openNewForm = () => {
    resetForm();
    setFormOpen(true);
    setFeedback(null);
  };

  const openEditForm = (rule: RecurringRule) => {
    setEditingRule(rule);
    setLedgerId(rule.ledgerId);
    setKind(rule.kind);
    setAmount(rule.amount);
    setNarration(rule.narration);
    setInvPrefix(rule.invPrefix || '');
    setFrequency(rule.frequency);
    setStartDate(rule.startDate);
    setEndDate(rule.endDate || '');
    setSelectedBankCode(rule.bankCode || '');
    setBranchDetail(rule.branchDetail || '');
    setExpenseCategory(rule.expenseCategory || '');
    setRemark(rule.remark || '');
    setError(null);
    setFeedback(null);
    setFormOpen(true);
  };

  const syncRemarkWithBank = (bank: PakistanBank | null, branch: string) => {
    setRemark((prev) => {
      const lines = prev.split('\n').filter((l) => l.trim() !== '');
      const knownIndex = lines.findIndex((line) =>
        PAKISTAN_BANKS.some((b) => line.toUpperCase().startsWith(b.name.toUpperCase()))
      );
      const nonBankLines =
        knownIndex >= 0 ? lines.filter((_, idx) => idx !== knownIndex) : lines;
      if (!bank) return nonBankLines.join('\n');
      const bankHeader = branch.trim()
        ? `${bank.name} (${branch.trim()})`
        : bank.name;
      return [bankHeader, ...nonBankLines].join('\n');
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;

    const targetLedger = ledgers.find((l) => l.id === ledgerId) ?? ledgers[0];
    if (!targetLedger) {
      setError('Please create a party ledger first before adding a recurring rule.');
      return;
    }

    const numericAmt = Number(amount.replace(/,/g, ''));
    if (!amount.trim() || Number.isNaN(numericAmt) || numericAmt <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }

    if (!narration.trim()) {
      setError('Enter a narration / description for this recurring entry.');
      return;
    }

    if (!startDate) {
      setError('Select a start date.');
      return;
    }

    if (endDate && endDate < startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const isNew = !editingRule;
      const nextRun =
        editingRule && editingRule.startDate === startDate && editingRule.frequency === frequency
          ? editingRule.nextRunDate
          : startDate;

      const rulePayload: RecurringRule = {
        id:
          editingRule?.id ||
          `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ledgerId: targetLedger.id,
        ledgerName: targetLedger.company || 'Party Ledger',
        kind,
        amount: String(numericAmt),
        narration: narration.trim(),
        invPrefix: invPrefix.trim() || undefined,
        remark: remark.trim() || undefined,
        bankCode: selectedBankCode || undefined,
        branchDetail: branchDetail.trim() || undefined,
        expenseCategory: expenseCategory || undefined,
        frequency,
        startDate,
        nextRunDate: nextRun,
        endDate: endDate || undefined,
        lastGeneratedDate: editingRule?.lastGeneratedDate,
        generatedCount: editingRule?.generatedCount ?? 0,
        active: editingRule ? editingRule.active : true,
        updatedAt: Date.now(),
      };

      await onSaveRule(rulePayload, isNew);
      setFormOpen(false);
      resetForm(targetLedger.id);
      setFeedback(
        isNew
          ? `Recurring ${FREQUENCY_LABELS[frequency].toLowerCase()} rule saved. Entries up to today will auto-post into ${targetLedger.company}.`
          : `Updated recurring rule for ${targetLedger.company}.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save recurring rule.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePause = async (rule: RecurringRule) => {
    if (readOnly) return;
    setBusyRuleId(rule.id);
    setError(null);
    try {
      const nextActive = !rule.active;
      const nextRunDate =
        nextActive && rule.nextRunDate < today
          ? today
          : rule.nextRunDate;
      await onSaveRule(
        {
          ...rule,
          active: nextActive,
          nextRunDate,
          updatedAt: Date.now(),
        },
        false
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update schedule status.');
    } finally {
      setBusyRuleId(null);
    }
  };

  const handlePostOneNow = async (rule: RecurringRule) => {
    if (readOnly) return;
    setBusyRuleId(rule.id);
    setError(null);
    try {
      const count = await onPostRuleNow(rule);
      setFeedback(
        count > 0
          ? `Posted ${count} recurring entry into ${rule.ledgerName} and advanced next schedule to ${advanceRecurringDate(rule.nextRunDate || today, rule.frequency)}.`
          : `Entry for ${rule.nextRunDate || today} is already present in ${rule.ledgerName}.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to post recurring entry.');
    } finally {
      setBusyRuleId(null);
    }
  };

  const handleCheckAllDue = async () => {
    if (readOnly) return;
    setRunningAll(true);
    setError(null);
    try {
      const posted = await onRunDueRulesNow();
      setFeedback(
        posted > 0
          ? `Automatically posted ${posted} due recurring ${posted === 1 ? 'entry' : 'entries'} into your ledgers.`
          : 'All active recurring schedules are already up to date.'
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to process due schedules.');
    } finally {
      setRunningAll(false);
    }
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
              Recurring Transactions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Auto-duplicate daily, weekly, or monthly entries directly into your ledgers
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={runningAll}
              onClick={handleCheckAllDue}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${runningAll ? 'animate-spin' : ''}`} />
              <span>{runningAll ? 'Checking...' : 'Run Due Now'}</span>
            </button>
            <button
              type="button"
              onClick={() => (formOpen ? setFormOpen(false) : openNewForm())}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{formOpen ? 'Close Form' : 'New Recurring Rule'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Summary Banner */}
      <div className="surface-fintech-navy grid grid-cols-2 gap-3 rounded-3xl p-5 text-white shadow-lg sm:grid-cols-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
            Active Schedules
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">
            {stats.active}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
            Total Rules
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">
            {stats.total}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
            Due Today
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-300">
            {stats.dueCount}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
            Auto-Posted Entries
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-300">
            {stats.totalGenerated}
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {/* Create / Edit Rule Form */}
      {formOpen && !readOnly && (
        <form onSubmit={handleSubmit} className="card-elevated rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {editingRule ? 'Edit Recurring Rule' : 'Define Recurring Ledger Entry'}
            </h3>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setKind('debit')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  kind === 'debit'
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                You Gave (Dr)
              </button>
              <button
                type="button"
                onClick={() => setKind('credit')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  kind === 'credit'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ArrowDownLeft className="h-3.5 w-3.5" />
                You Got (Cr)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="rec-ledger"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Target Party / Ledger
              </label>
              <select
                id="rec-ledger"
                value={ledgerId}
                onChange={(e) => setLedgerId(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {ledgers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.company || 'Untitled Ledger'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-amount"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Amount ({baseSym})
              </label>
              <input
                id="rec-amount"
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 50000"
                className={`h-10 w-full rounded-xl border bg-slate-50 px-3 text-right font-mono text-sm font-bold tabular-nums focus:bg-white focus:outline-none dark:bg-slate-950 ${
                  kind === 'debit'
                    ? 'border-red-200 text-red-600 dark:border-red-900/60 dark:text-red-400'
                    : 'border-emerald-200 text-emerald-700 dark:border-emerald-900/60 dark:text-emerald-400'
                }`}
              />
            </div>

            <div>
              <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Repeat Frequency
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
                {(['daily', 'weekly', 'monthly'] as const).map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => setFrequency(freq)}
                    className={`h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      frequency === freq
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {FREQUENCY_LABELS[freq]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rec-narration"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Narration / Description
              </label>
              <input
                id="rec-narration"
                type="text"
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="e.g. OFFICE RENT, INTERNET BILL, RETAINER FEE"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="rec-category"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Category
                </label>
                <select
                  id="rec-category"
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="">Auto-detect</option>
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="rec-inv-prefix"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Inv Prefix (Optional)
                </label>
                <input
                  id="rec-inv-prefix"
                  type="text"
                  value={invPrefix}
                  onChange={(e) => setInvPrefix(e.target.value)}
                  placeholder="e.g. RENT"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rec-start-date"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Start Date (First Entry Date)
              </label>
              <input
                id="rec-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
              />
            </div>

            <div>
              <label
                htmlFor="rec-end-date"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                End Date (Optional — leave blank for ongoing)
              </label>
              <input
                id="rec-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark]"
              />
            </div>
          </div>

          <BankPickerDropdown
            selectedBankCode={selectedBankCode}
            branchDetail={branchDetail}
            onSelectBank={(bank) => {
              setSelectedBankCode(bank?.code ?? '');
              if (!bank) {
                setBranchDetail('');
                syncRemarkWithBank(null, '');
              } else {
                syncRemarkWithBank(bank, branchDetail);
              }
            }}
            onBranchDetailChange={(nextBranch) => {
              setBranchDetail(nextBranch);
              const bank = PAKISTAN_BANKS.find((b) => b.code === selectedBankCode) ?? null;
              if (bank) syncRemarkWithBank(bank, nextBranch);
            }}
          />

          <div>
            <label
              htmlFor="rec-remark"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Bank / Schedule Remark (Optional)
            </label>
            <textarea
              id="rec-remark"
              rows={2}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="MEEZAN BANK LTD (Main Branch)"
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-700 px-5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>{saving ? 'Saving...' : editingRule ? 'Save Changes' : 'Create Recurring Rule'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Schedules List */}
      <div className="space-y-3">
        {recurringRules.length === 0 ? (
          <div className="card-elevated rounded-3xl p-10 text-center">
            <Repeat className="mx-auto h-10 w-10 text-blue-700 dark:text-blue-400" />
            <div className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
              No recurring transactions scheduled
            </div>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Set up rent, salaries, utility bills, or monthly retainers once and let Ledger
              automatically duplicate them into your party statements on schedule.
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={openNewForm}
                className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-700 px-5 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add First Recurring Rule
              </button>
            )}
          </div>
        ) : (
          recurringRules.map((rule) => {
            const bankObj = findPakistanBank(rule.bankCode);
            const isCredit = rule.kind === 'credit';
            const amtNum = Number(rule.amount) || 0;
            const isBusy = busyRuleId === rule.id;

            return (
              <div
                key={rule.id}
                className="card-elevated flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                        rule.active
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {rule.active ? 'Active' : 'Paused'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-800 dark:bg-blue-950/70 dark:text-blue-200">
                      <Repeat className="h-3 w-3" />
                      {FREQUENCY_LABELS[rule.frequency]}
                    </span>
                    {rule.expenseCategory && (
                      <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
                        {rule.expenseCategory}
                      </span>
                    )}
                    {bankObj && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        <BankBadgeIcon bank={bankObj} size="sm" />
                        {bankObj.shortLabel}
                      </span>
                    )}
                  </div>

                  <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {rule.narration}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() => onOpenLedger(rule.ledgerId)}
                      className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
                    >
                      <span>{rule.ledgerName}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3 w-3" />
                      Next: <strong>{rule.nextRunDate}</strong>
                    </span>
                    {rule.lastGeneratedDate && (
                      <span>Last posted: {rule.lastGeneratedDate}</span>
                    )}
                    <span>Posted {rule.generatedCount}x</span>
                    {rule.endDate && <span>Ends {rule.endDate}</span>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                  <div className="text-right pr-2">
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                      {isCredit ? 'You Got (Cr)' : 'You Gave (Dr)'}
                    </div>
                    <div
                      className={`font-mono text-base font-bold tabular-nums ${
                        isCredit
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {baseSym} {amtNum.toLocaleString('en-US')}
                    </div>
                  </div>

                  {!readOnly && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handlePostOneNow(rule)}
                        title="Duplicate into ledger now"
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-50 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200 cursor-pointer"
                      >
                        <Play className="h-3 w-3" />
                        <span>Post Now</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleTogglePause(rule)}
                        aria-label={rule.active ? 'Pause schedule' : 'Resume schedule'}
                        title={rule.active ? 'Pause schedule' : 'Resume schedule'}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        {rule.active ? (
                          <Pause className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditForm(rule)}
                        aria-label="Edit recurring rule"
                        title="Edit rule"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDeleteRule(rule.id)}
                        aria-label="Delete recurring rule"
                        title="Delete rule"
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

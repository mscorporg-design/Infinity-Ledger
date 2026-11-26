import type { User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  Crown,
  FileText,
  Layers,
  Loader2,
  Package,
  Receipt,
  RefreshCw,
  Repeat,
  Search,
  ShieldCheck,
  ShieldOff,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { convertCurrencyAmount, getCurrencySymbol } from '../../data/currenciesAndTaxes';
import { LALA_LOCK_OWNER_EMAIL } from '../../data/defaultLedger';
import {
  claimMasterAdminAccess,
  fetchMasterAdminPlatformSnapshot,
  revokeMasterAdminAccess,
  updateMemberRole,
} from '../../services/firestoreLedger';
import type {
  MasterAdminConfig,
  MasterAdminUser,
  PlatformBusinessRecord,
  PlatformUserRecord,
} from '../../types/ledger';
import {
  computeLedgerStatement,
  formatAccountingNumber,
  formatStatementDate,
  parseAmount,
} from '../../utils/ledgerFormat';

interface MasterAdminModuleProps {
  user: User;
  isMasterAdmin: boolean;
  masterAdminConfig: MasterAdminConfig | null;
  onOpenBusiness?: (businessId: string) => Promise<void>;
}

type AdminSectionTab = 'companies' | 'users' | 'invoices' | 'clients';
type CompanyDetailTab =
  | 'clients'
  | 'invoices'
  | 'quotations'
  | 'purchaseOrders'
  | 'expenses'
  | 'inventory'
  | 'recurring'
  | 'members';

const PIE_COLORS = ['#059669', '#D97706', '#DC2626', '#1D4ED8', '#7C3AED'];

function getLast6MonthKeys(): Array<{ key: string; label: string }> {
  const now = new Date();
  const out: Array<{ key: string; label: string }> = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    out.push({ key, label });
  }
  return out;
}

function compactAxis(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return String(Math.round(value));
}

export function MasterAdminModule({
  user,
  isMasterAdmin,
  masterAdminConfig,
  onOpenBusiness,
}: MasterAdminModuleProps) {
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [users, setUsers] = useState<PlatformUserRecord[]>([]);
  const [businesses, setBusinesses] = useState<PlatformBusinessRecord[]>([]);
  const [masterAdmins, setMasterAdmins] = useState<MasterAdminUser[]>([]);

  const [sectionTab, setSectionTab] = useState<AdminSectionTab>('companies');
  const [companyTab, setCompanyTab] = useState<CompanyDetailTab>('clients');
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>('');
  const [expandedLedgerId, setExpandedLedgerId] = useState<string | null>(null);
  const [chartScope, setChartScope] = useState<'all' | 'selected'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const isExclusiveOwner =
    (user.email ?? '').trim().toLowerCase() === LALA_LOCK_OWNER_EMAIL;
  const canViewConsole = isExclusiveOwner && isMasterAdmin;

  const loadSnapshot = useCallback(async () => {
    if (!canViewConsole) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMasterAdminPlatformSnapshot();
      setUsers(data.users);
      setBusinesses(data.businesses);
      setMasterAdmins(data.masterAdmins);
      setSelectedBusinessId((prev) =>
        prev && data.businesses.some((b) => b.id === prev)
          ? prev
          : data.businesses[0]?.id ?? ''
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load platform data from Cloud Firestore.'
      );
    } finally {
      setLoading(false);
    }
  }, [canViewConsole]);

  useEffect(() => {
    if (canViewConsole) {
      void loadSnapshot();
    }
  }, [canViewConsole, loadSnapshot]);

  const handleClaimMasterAdmin = async () => {
    if (!isExclusiveOwner) return;
    setClaiming(true);
    setError(null);
    try {
      await claimMasterAdminAccess(user);
      setActionNotice('Master Admin access verified for your owner account.');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to activate Master Admin access.'
      );
    } finally {
      setClaiming(false);
    }
  };

  const handleRevokeStaleAdmin = async (targetUser: PlatformUserRecord) => {
    if (!isExclusiveOwner || targetUser.uid === user.uid) return;
    setBusyUid(targetUser.uid);
    setError(null);
    try {
      await revokeMasterAdminAccess(targetUser.uid);
      setActionNotice(`Removed legacy Master Admin access from ${targetUser.email}.`);
      await loadSnapshot();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to revoke legacy Master Admin access.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleAdminChangeMemberRole = async (
    businessId: string,
    memberUid: string,
    role: 'editor' | 'viewer'
  ) => {
    setBusyUid(`${businessId}:${memberUid}`);
    setError(null);
    try {
      await updateMemberRole({ businessId, memberUid, role });
      setActionNotice(`Updated team member role to ${role}.`);
      await loadSnapshot();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update member role.');
    } finally {
      setBusyUid(null);
    }
  };

  const selectedBusiness = useMemo(
    () => businesses.find((b) => b.id === selectedBusinessId) ?? businesses[0] ?? null,
    [businesses, selectedBusinessId]
  );

  const userMap = useMemo(() => {
    const m = new Map<string, PlatformUserRecord>();
    for (const u of users) m.set(u.uid, u);
    return m;
  }, [users]);

  const masterAdminUidSet = useMemo(
    () => new Set(masterAdmins.map((a) => a.uid)),
    [masterAdmins]
  );

  const platformMetrics = useMemo(() => {
    let totalLedgers = 0;
    let totalEntries = 0;
    let totalInvoices = 0;
    let totalInvoiceAmount = 0;
    let totalExpenses = 0;
    let totalExpenseAmount = 0;
    let paidInvoices = 0;
    let unpaidInvoices = 0;
    let overdueInvoices = 0;

    for (const biz of businesses) {
      const baseCur = biz.financeSettings?.baseCurrency || 'PKR';
      const rates = biz.financeSettings?.exchangeRates;
      totalLedgers += biz.ledgers.length;
      for (const l of biz.ledgers) {
        totalEntries += l.entries.length;
      }
      totalInvoices += biz.invoices.length;
      for (const inv of biz.invoices) {
        totalInvoiceAmount += convertCurrencyAmount(inv.total || 0, inv.currency || baseCur, 'PKR', rates);
        if (inv.status === 'paid') paidInvoices += 1;
        else if (inv.status === 'overdue') overdueInvoices += 1;
        else unpaidInvoices += 1;
      }
      totalExpenses += biz.expenses.length;
      for (const exp of biz.expenses) {
        totalExpenseAmount += convertCurrencyAmount(exp.amount || 0, exp.currency || baseCur, 'PKR', rates);
      }
    }

    return {
      totalUsers: users.length,
      totalBusinesses: businesses.length,
      totalLedgers,
      totalEntries,
      totalInvoices,
      totalInvoiceAmount: Math.round(totalInvoiceAmount),
      totalExpenses,
      totalExpenseAmount: Math.round(totalExpenseAmount),
      paidInvoices,
      unpaidInvoices,
      overdueInvoices,
    };
  }, [users, businesses]);

  // Chart 1: Company comparison bar chart
  const companyComparisonChart = useMemo(() => {
    return businesses.slice(0, 12).map((biz) => {
      const baseCur = biz.financeSettings?.baseCurrency || 'PKR';
      const rates = biz.financeSettings?.exchangeRates;

      const invoiceTotal = biz.invoices.reduce(
        (sum, inv) => sum + convertCurrencyAmount(inv.total || 0, inv.currency || baseCur, 'PKR', rates),
        0
      );
      const expenseTotal = biz.expenses.reduce(
        (sum, exp) => sum + convertCurrencyAmount(exp.amount || 0, exp.currency || baseCur, 'PKR', rates),
        0
      );
      let ledgerDebit = 0;
      let ledgerCredit = 0;
      for (const l of biz.ledgers) {
        for (const e of l.entries) {
          ledgerDebit += parseAmount(e.debit);
          ledgerCredit += parseAmount(e.credit);
        }
      }

      const shortName =
        biz.name.length > 16 ? `${biz.name.slice(0, 15)}…` : biz.name;

      return {
        name: shortName,
        fullName: biz.name,
        Invoices: Math.round(invoiceTotal),
        Expenses: Math.round(expenseTotal),
        LedgerDebit: Math.round(ledgerDebit),
        LedgerCredit: Math.round(ledgerCredit),
        Clients: biz.ledgers.length,
      };
    });
  }, [businesses]);

  // Chart 2: 6-month platform or selected-company trend
  const monthlyTrendData = useMemo(() => {
    const months = getLast6MonthKeys();
    const targetBusinesses =
      chartScope === 'selected' && selectedBusiness
        ? [selectedBusiness]
        : businesses;

    return months.map(({ key, label }) => {
      let invoicesTotal = 0;
      let expensesTotal = 0;
      let ledgerFlow = 0;

      for (const biz of targetBusinesses) {
        const baseCur = biz.financeSettings?.baseCurrency || 'PKR';
        const rates = biz.financeSettings?.exchangeRates;

        for (const inv of biz.invoices) {
          if (inv.date?.startsWith(key)) {
            invoicesTotal += convertCurrencyAmount(inv.total || 0, inv.currency || baseCur, 'PKR', rates);
          }
        }
        for (const exp of biz.expenses) {
          if (exp.date?.startsWith(key)) {
            expensesTotal += convertCurrencyAmount(exp.amount || 0, exp.currency || baseCur, 'PKR', rates);
          }
        }
        for (const l of biz.ledgers) {
          for (const e of l.entries) {
            if (e.date?.startsWith(key)) {
              const d = parseAmount(e.debit);
              const c = parseAmount(e.credit);
              ledgerFlow += d + c;
              if (d > 0) {
                expensesTotal += convertCurrencyAmount(d, e.currency || baseCur, 'PKR', rates);
              }
            }
          }
        }
      }

      return {
        month: label,
        Invoices: Math.round(invoicesTotal),
        Expenses: Math.round(expensesTotal),
        LedgerVolume: Math.round(ledgerFlow),
      };
    });
  }, [businesses, selectedBusiness, chartScope]);

  // Chart 3: Invoice Status & User Roles Breakdown
  const invoicePieData = useMemo(() => {
    const targetBusinesses =
      chartScope === 'selected' && selectedBusiness
        ? [selectedBusiness]
        : businesses;

    let paid = 0;
    let unpaid = 0;
    let overdue = 0;
    for (const biz of targetBusinesses) {
      for (const inv of biz.invoices) {
        if (inv.status === 'paid') paid += 1;
        else if (inv.status === 'overdue') overdue += 1;
        else unpaid += 1;
      }
    }
    return [
      { name: 'Paid Invoices', value: paid },
      { name: 'Unpaid Invoices', value: unpaid },
      { name: 'Overdue Invoices', value: overdue },
    ].filter((d) => d.value > 0);
  }, [businesses, selectedBusiness, chartScope]);

  const roleBreakdown = useMemo(() => {
    let owners = 0;
    let editors = 0;
    let viewers = 0;
    for (const biz of businesses) {
      for (const m of biz.members) {
        if (m.role === 'owner') owners += 1;
        else if (m.role === 'editor') editors += 1;
        else viewers += 1;
      }
    }
    return [
      { name: 'Owners', value: owners },
      { name: 'Editors', value: editors },
      { name: 'Viewers', value: viewers },
    ].filter((d) => d.value > 0);
  }, [businesses]);

  const q = searchTerm.trim().toLowerCase();

  const filteredBusinesses = useMemo(() => {
    if (!q) return businesses;
    return businesses.filter((b) => {
      const owner = userMap.get(b.ownerId);
      return (
        b.name.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        (owner?.email ?? '').toLowerCase().includes(q) ||
        (owner?.displayName ?? '').toLowerCase().includes(q)
      );
    });
  }, [businesses, q, userMap]);

  const filteredUsers = useMemo(() => {
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, q]);

  const allInvoices = useMemo(() => {
    const rows = businesses.flatMap((biz) =>
      biz.invoices.map((inv) => ({
        businessId: biz.id,
        businessName: biz.name,
        ...inv,
      }))
    );
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.businessName.toLowerCase().includes(q) ||
        r.invoiceNo.toLowerCase().includes(q) ||
        r.partyName.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
    );
  }, [businesses, q]);

  const allClients = useMemo(() => {
    const rows = businesses.flatMap((biz) =>
      biz.ledgers.map((l) => {
        const st = computeLedgerStatement({
          entries: l.entries,
          fromDate: l.fromDate,
          toDate: l.toDate,
          openingBalance: l.openingBalance,
          showOpeningRow: l.showOpeningRow,
        });
        return {
          businessId: biz.id,
          businessName: biz.name,
          currency: biz.financeSettings?.baseCurrency || 'PKR',
          ledger: l,
          totalDebit: st.totalDebit,
          totalCredit: st.totalCredit,
          closingBalance: st.closingBalance,
        };
      })
    );
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.businessName.toLowerCase().includes(q) ||
        r.ledger.company.toLowerCase().includes(q)
    );
  }, [businesses, q]);

  // Restrict Master Admin strictly to lalalocksmcpvtltd@gmail.com
  if (!canViewConsole) {
    return (
      <div className="space-y-4">
        <section className="card-elevated rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                <Crown className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Master Admin Console
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
                  {isExclusiveOwner
                    ? 'Activate Master Admin oversight on your owner account to view all registered users, companies, ledgers, invoices, expenses, and platform charts.'
                    : `Master Admin access is locked exclusively to ${masterAdminConfig?.ownerEmail || LALA_LOCK_OWNER_EMAIL}. Secondary Master Admin accounts are disabled.`}
                </p>
                <div className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Signed in as:{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {user.displayName || user.email} ({user.email})
                  </span>
                </div>
              </div>
            </div>

            {isExclusiveOwner && (
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaimMasterAdmin}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#16a34a] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#15803d] disabled:opacity-60 cursor-pointer"
              >
                {claiming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                <span>
                  {claiming ? 'Activating...' : 'Activate Master Admin'}
                </span>
              </button>
            )}
          </div>

          {error && (
            <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <section className="card-elevated rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0B2545] text-white dark:bg-blue-600">
              <Crown className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                  Master Admin Backend Console
                </h2>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  · Active ({user.email})
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All users, companies, party clients, invoices, expenses, inventory &amp; platform charts synced from Cloud Firestore.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={loadSnapshot}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Syncing Backend...' : 'Refresh All Data'}</span>
          </button>
        </div>

        {actionNotice && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="font-bold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}
      </section>

      {/* 4 Platform KPI Cards */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="card-elevated rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Registered Users</span>
            <Users className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {platformMetrics.totalUsers}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {masterAdmins.length} Master Admin{masterAdmins.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Total Companies</span>
            <Building2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {platformMetrics.totalBusinesses}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Active cloud business workspaces
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Clients &amp; Entries</span>
            <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {platformMetrics.totalLedgers}
          </div>
          <div className="mt-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {platformMetrics.totalEntries.toLocaleString('en-US')} ledger transactions
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Invoices &amp; Expenses</span>
            <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {platformMetrics.totalInvoices} / {platformMetrics.totalExpenses}
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Rs. {formatAccountingNumber(platformMetrics.totalInvoiceAmount, 'whole')} billed
          </div>
        </div>
      </section>

      {/* Platform & Company Analytics Charts */}
      <section className="card-elevated rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <BarChart3 className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              <span>Platform Analytics &amp; Financial Charts</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Visual comparison across all companies, 6-month revenue vs expenses trend, and status distribution.
            </p>
          </div>

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setChartScope('all')}
              className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                chartScope === 'all'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              All Companies
            </button>
            <button
              type="button"
              disabled={!selectedBusiness}
              onClick={() => setChartScope('selected')}
              className={`rounded-lg px-3 py-1.5 font-semibold disabled:opacity-40 cursor-pointer ${
                chartScope === 'selected'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {selectedBusiness ? selectedBusiness.name.slice(0, 18) : 'Selected Co.'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Chart 1: 6-Month Invoices vs Expenses & Ledger Trend */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                6-Month Invoices vs Expenses &amp; Ledger Activity
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {chartScope === 'selected' && selectedBusiness
                  ? selectedBusiness.name
                  : 'All Companies Combined'}
              </span>
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTrendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="maInvGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="maExpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#DC2626" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#DC2626" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" opacity={0.45} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={compactAxis} tick={{ fontSize: 11 }} width={46} />
                  <Tooltip
                    formatter={(val) =>
                      `Rs. ${formatAccountingNumber(Number(val ?? 0), 'whole')}`
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area
                    type="monotone"
                    dataKey="Invoices"
                    name="Invoices"
                    stroke="#1D4ED8"
                    strokeWidth={2}
                    fill="url(#maInvGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="Expenses"
                    name="Expenses"
                    stroke="#DC2626"
                    strokeWidth={2}
                    fill="url(#maExpGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="LedgerVolume"
                    name="Ledger Flow"
                    stroke="#059669"
                    strokeWidth={2}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Company Comparison BarChart */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Company Comparison (Invoices vs Expenses vs Ledger)
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Top {companyComparisonChart.length} companies
              </span>
            </div>
            <div className="h-[250px] w-full">
              {companyComparisonChart.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No companies available yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={companyComparisonChart}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" opacity={0.45} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={compactAxis} tick={{ fontSize: 11 }} width={46} />
                    <Tooltip
                      formatter={(val) =>
                        `Rs. ${formatAccountingNumber(Number(val ?? 0), 'whole')}`
                      }
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Invoices" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="LedgerDebit" name="Ledger Debit" fill="#059669" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Expenses" fill="#DC2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Chart 3: Invoice Status Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-6">
            <div className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
              Invoice Status Distribution
            </div>
            <div className="h-[220px] w-full">
              {invoicePieData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No invoices recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={invoicePieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {invoicePieData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Chart 4: Team Access Role Distribution */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-6">
            <div className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
              Workspace Team Roles Across Platform
            </div>
            <div className="h-[220px] w-full">
              {roleBreakdown.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No team memberships found.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={roleBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {roleBreakdown.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={['#1D4ED8', '#059669', '#D97706'][idx % 3]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Directory Tabs + Search */}
      <section className="card-elevated rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'companies', label: `Companies & Backend (${businesses.length})`, icon: Building2 },
                { id: 'users', label: `All Users (${users.length})`, icon: Users },
                { id: 'clients', label: `All Clients / Ledgers (${platformMetrics.totalLedgers})`, icon: BookOpen },
                { id: 'invoices', label: `All Invoices (${platformMetrics.totalInvoices})`, icon: FileText },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = sectionTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSectionTab(tab.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-700 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search user, company, client, inv#..."
              aria-label="Search Master Admin records"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        {/* Section 1: Companies & Full Backend Explorer */}
        {sectionTab === 'companies' && (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Companies List */}
            <div className="space-y-2 lg:col-span-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Select Company ({filteredBusinesses.length})
              </div>
              <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
                {filteredBusinesses.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800">
                    No companies match your search.
                  </div>
                ) : (
                  filteredBusinesses.map((biz) => {
                    const owner = userMap.get(biz.ownerId);
                    const isSelected = selectedBusiness?.id === biz.id;
                    return (
                      <button
                        key={biz.id}
                        type="button"
                        onClick={() => {
                          setSelectedBusinessId(biz.id);
                          setExpandedLedgerId(null);
                        }}
                        className={`w-full rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                            : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:bg-slate-900'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                              {biz.name}
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                              Owner: {owner?.email || biz.operatorLabel || biz.ownerId}
                            </div>
                          </div>
                          <span className="font-mono text-[11px] font-bold tabular-nums text-blue-700 dark:text-blue-400">
                            {biz.members.length} users
                          </span>
                        </div>

                        <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[11px] font-semibold tabular-nums">
                          <div className="rounded-lg bg-white px-1.5 py-1 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            {biz.ledgers.length} Clients
                          </div>
                          <div className="rounded-lg bg-white px-1.5 py-1 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            {biz.invoices.length} Inv
                          </div>
                          <div className="rounded-lg bg-white px-1.5 py-1 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            {biz.expenses.length} Exp
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Selected Company Backend Data */}
            <div className="min-w-0 lg:col-span-8">
              {!selectedBusiness ? (
                <div className="rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800">
                  Select a company to inspect its backend data.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                        {selectedBusiness.name}
                      </h3>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        ID: {selectedBusiness.id} · Currency:{' '}
                        {selectedBusiness.financeSettings?.baseCurrency || 'PKR'} · Tax:{' '}
                        {selectedBusiness.financeSettings?.taxName || 'GST'} (
                        {selectedBusiness.financeSettings?.taxRate ?? 18}%)
                      </div>
                    </div>

                    {onOpenBusiness &&
                      selectedBusiness.members.some((m) => m.uid === user.uid) && (
                        <button
                          type="button"
                          onClick={() => onOpenBusiness(selectedBusiness.id)}
                          className="inline-flex h-8 items-center rounded-xl bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                        >
                          Switch to Workspace
                        </button>
                      )}
                  </div>

                  {/* Backend Collection Sub-Tabs */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'clients', label: `Clients (${selectedBusiness.ledgers.length})`, icon: BookOpen },
                        { id: 'invoices', label: `Invoices (${selectedBusiness.invoices.length})`, icon: FileText },
                        { id: 'quotations', label: `Quotes (${selectedBusiness.quotations.length})`, icon: Layers },
                        { id: 'purchaseOrders', label: `POs (${(selectedBusiness.purchaseOrders ?? []).length})`, icon: Package },
                        { id: 'expenses', label: `Expenses (${selectedBusiness.expenses.length})`, icon: Receipt },
                        { id: 'inventory', label: `Inventory (${selectedBusiness.inventory.length})`, icon: Package },
                        { id: 'recurring', label: `Recurring (${selectedBusiness.recurringRules.length})`, icon: Repeat },
                        { id: 'members', label: `Users (${selectedBusiness.members.length})`, icon: Users },
                      ] as const
                    ).map((st) => {
                      const Icon = st.icon;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setCompanyTab(st.id)}
                          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                            companyTab === st.id
                              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{st.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 max-h-[460px] overflow-auto">
                    {/* Clients / Party Ledgers */}
                    {companyTab === 'clients' && (
                      <div className="space-y-2">
                        {selectedBusiness.ledgers.length === 0 ? (
                          <div className="py-6 text-center text-xs text-slate-500">
                            No party ledgers in this company.
                          </div>
                        ) : (
                          selectedBusiness.ledgers.map((l) => {
                            const sym = getCurrencySymbol(
                              selectedBusiness.financeSettings?.baseCurrency || 'PKR'
                            );
                            const st = computeLedgerStatement({
                              entries: l.entries,
                              fromDate: l.fromDate,
                              toDate: l.toDate,
                              openingBalance: l.openingBalance,
                              showOpeningRow: l.showOpeningRow,
                            });
                            const isOpen = expandedLedgerId === l.id;
                            return (
                              <div
                                key={l.id}
                                className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedLedgerId(isOpen ? null : l.id)
                                  }
                                  className="flex w-full flex-wrap items-center justify-between gap-2 text-left cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                                      {l.company || 'Untitled Party'}
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                      {l.entries.length} entries · Period:{' '}
                                      {l.fromDate || 'Start'} to {l.toDate || 'Present'}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                                    <span className="text-red-600 dark:text-red-400">
                                      Dr: {sym} {formatAccountingNumber(st.totalDebit, l.numberFormat)}
                                    </span>
                                    <span className="text-emerald-700 dark:text-emerald-400">
                                      Cr: {sym} {formatAccountingNumber(st.totalCredit, l.numberFormat)}
                                    </span>
                                    <span className="font-bold text-slate-900 dark:text-white">
                                      Bal: {sym}{' '}
                                      {formatAccountingNumber(st.closingBalance, l.numberFormat, {
                                        useParentheses: true,
                                      })}
                                    </span>
                                  </div>
                                </button>

                                {isOpen && (
                                  <div className="mt-3 overflow-x-auto border-t border-slate-100 pt-2 dark:border-slate-800">
                                    {st.rows.length === 0 ? (
                                      <div className="text-[11px] text-slate-500">
                                        No entries in current period.
                                      </div>
                                    ) : (
                                      <table className="w-full text-left text-[11px]">
                                        <thead>
                                          <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                                            <th className="py-1 pr-2">Date</th>
                                            <th className="py-1 pr-2">Inv#</th>
                                            <th className="py-1 pr-2">Narration</th>
                                            <th className="py-1 pr-2 text-right">Debit</th>
                                            <th className="py-1 pr-2 text-right">Credit</th>
                                            <th className="py-1 text-right">Balance</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {st.rows.slice(0, 40).map((r) => (
                                            <tr
                                              key={r.entry.id}
                                              className="border-b border-slate-100 dark:border-slate-800/60"
                                            >
                                              <td className="py-1 pr-2 tabular-nums whitespace-nowrap">
                                                {formatStatementDate(r.entry.date)}
                                              </td>
                                              <td className="py-1 pr-2 font-mono">{r.entry.invNo || '—'}</td>
                                              <td className="py-1 pr-2 font-medium text-slate-800 dark:text-slate-200">
                                                {r.entry.narration}
                                              </td>
                                              <td className="py-1 pr-2 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                                                {r.debitNum > 0
                                                  ? formatAccountingNumber(r.debitNum, l.numberFormat)
                                                  : '—'}
                                              </td>
                                              <td className="py-1 pr-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                                {r.creditNum > 0
                                                  ? formatAccountingNumber(r.creditNum, l.numberFormat)
                                                  : '—'}
                                              </td>
                                              <td className="py-1 text-right font-mono font-semibold tabular-nums">
                                                {formatAccountingNumber(r.runningBalance, l.numberFormat, {
                                                  useParentheses: true,
                                                })}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}

                    {/* Company Invoices */}
                    {companyTab === 'invoices' && (
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                            <th className="py-2 pr-2">Invoice #</th>
                            <th className="py-2 pr-2">Client</th>
                            <th className="py-2 pr-2">Date</th>
                            <th className="py-2 pr-2">Status</th>
                            <th className="py-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedBusiness.invoices.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-6 text-center text-slate-500">
                                No invoices in this company.
                              </td>
                            </tr>
                          ) : (
                            selectedBusiness.invoices.map((inv) => (
                              <tr
                                key={inv.id}
                                className="border-b border-slate-100 dark:border-slate-800/60"
                              >
                                <td className="py-2 pr-2 font-mono font-semibold">{inv.invoiceNo}</td>
                                <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-white">
                                  {inv.partyName}
                                </td>
                                <td className="py-2 pr-2 tabular-nums">{inv.date}</td>
                                <td className="py-2 pr-2 uppercase text-[11px] font-bold">
                                  {inv.status}
                                </td>
                                <td className="py-2 text-right font-mono font-bold tabular-nums">
                                  {getCurrencySymbol(inv.currency)}{' '}
                                  {formatAccountingNumber(inv.total, 'auto')}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* Company Quotations */}
                    {companyTab === 'quotations' && (
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                            <th className="py-2 pr-2">Quote #</th>
                            <th className="py-2 pr-2">Client</th>
                            <th className="py-2 pr-2">Date</th>
                            <th className="py-2 pr-2">Status</th>
                            <th className="py-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedBusiness.quotations.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-6 text-center text-slate-500">
                                No quotations in this company.
                              </td>
                            </tr>
                          ) : (
                            selectedBusiness.quotations.map((qt) => (
                              <tr
                                key={qt.id}
                                className="border-b border-slate-100 dark:border-slate-800/60"
                              >
                                <td className="py-2 pr-2 font-mono font-semibold">{qt.quoteNo}</td>
                                <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-white">
                                  {qt.partyName}
                                </td>
                                <td className="py-2 pr-2 tabular-nums">{qt.date}</td>
                                <td className="py-2 pr-2 uppercase text-[11px] font-bold">
                                  {qt.status}
                                </td>
                                <td className="py-2 text-right font-mono font-bold tabular-nums">
                                  {getCurrencySymbol(qt.currency)}{' '}
                                  {formatAccountingNumber(qt.total, 'auto')}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* Company Purchase Orders */}
                    {companyTab === 'purchaseOrders' && (
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                            <th className="py-2 pr-2">PO #</th>
                            <th className="py-2 pr-2">Supplier</th>
                            <th className="py-2 pr-2">Expected Delivery</th>
                            <th className="py-2 pr-2">Status</th>
                            <th className="py-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(selectedBusiness.purchaseOrders ?? []).length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-6 text-center text-slate-500">
                                No purchase orders in this company.
                              </td>
                            </tr>
                          ) : (
                            (selectedBusiness.purchaseOrders ?? []).map((po) => (
                              <tr
                                key={po.id}
                                className="border-b border-slate-100 dark:border-slate-800/60"
                              >
                                <td className="py-2 pr-2 font-mono font-semibold">{po.poNo}</td>
                                <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-white">
                                  {po.supplierName}
                                </td>
                                <td className="py-2 pr-2 tabular-nums">{po.expectedDeliveryDate}</td>
                                <td className="py-2 pr-2 uppercase text-[11px] font-bold">
                                  {po.status}
                                </td>
                                <td className="py-2 text-right font-mono font-bold tabular-nums">
                                  {getCurrencySymbol(po.currency)}{' '}
                                  {formatAccountingNumber(po.total, 'auto')}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* Company Expenses */}
                    {companyTab === 'expenses' && (
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                            <th className="py-2 pr-2">Date</th>
                            <th className="py-2 pr-2">Category</th>
                            <th className="py-2 pr-2">Vendor</th>
                            <th className="py-2 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedBusiness.expenses.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="py-6 text-center text-slate-500">
                                No expenses in this company.
                              </td>
                            </tr>
                          ) : (
                            selectedBusiness.expenses.map((exp) => (
                              <tr
                                key={exp.id}
                                className="border-b border-slate-100 dark:border-slate-800/60"
                              >
                                <td className="py-2 pr-2 tabular-nums">{exp.date}</td>
                                <td className="py-2 pr-2 font-semibold">{exp.category}</td>
                                <td className="py-2 pr-2">{exp.vendor || '—'}</td>
                                <td className="py-2 text-right font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                                  {getCurrencySymbol(exp.currency)}{' '}
                                  {formatAccountingNumber(exp.amount, 'auto')}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* Company Inventory */}
                    {companyTab === 'inventory' && (
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                            <th className="py-2 pr-2">SKU</th>
                            <th className="py-2 pr-2">Product</th>
                            <th className="py-2 pr-2">Stock</th>
                            <th className="py-2 text-right">Price</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedBusiness.inventory.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="py-6 text-center text-slate-500">
                                No inventory items in this company.
                              </td>
                            </tr>
                          ) : (
                            selectedBusiness.inventory.map((it) => (
                              <tr
                                key={it.id}
                                className="border-b border-slate-100 dark:border-slate-800/60"
                              >
                                <td className="py-2 pr-2 font-mono">{it.sku}</td>
                                <td className="py-2 pr-2 font-semibold">{it.name}</td>
                                <td className="py-2 pr-2 tabular-nums">
                                  {it.stock} {it.unit}
                                </td>
                                <td className="py-2 text-right font-mono tabular-nums">
                                  {getCurrencySymbol(it.currency)}{' '}
                                  {formatAccountingNumber(it.unitPrice, 'auto')}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* Company Recurring Rules */}
                    {companyTab === 'recurring' && (
                      <div className="space-y-2">
                        {selectedBusiness.recurringRules.length === 0 ? (
                          <div className="py-6 text-center text-xs text-slate-500">
                            No recurring rules configured.
                          </div>
                        ) : (
                          selectedBusiness.recurringRules.map((rule) => (
                            <div
                              key={rule.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                            >
                              <div>
                                <div className="font-bold text-slate-900 dark:text-white">
                                  {rule.narration} ({rule.ledgerName})
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {rule.frequency} · Next: {rule.nextRunDate} · Posted:{' '}
                                  {rule.generatedCount}x
                                </div>
                              </div>
                              <div className="font-mono font-bold tabular-nums">
                                {rule.kind.toUpperCase()} {rule.amount}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {/* Company Team Members + Master Admin Role Control */}
                    {companyTab === 'members' && (
                      <div className="space-y-2">
                        {selectedBusiness.members.map((m) => (
                          <div
                            key={m.uid}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-bold text-slate-900 dark:text-white">
                                {m.displayName}
                              </div>
                              <div className="truncate text-[11px] text-slate-500">
                                {m.email} · UID: {m.uid}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {m.role === 'owner' ? (
                                <span className="font-bold uppercase text-blue-700 dark:text-blue-400">
                                  OWNER
                                </span>
                              ) : (
                                <select
                                  aria-label={`Change role for ${m.displayName}`}
                                  disabled={busyUid === `${selectedBusiness.id}:${m.uid}`}
                                  value={m.role}
                                  onChange={(e) =>
                                    void handleAdminChangeMemberRole(
                                      selectedBusiness.id,
                                      m.uid,
                                      e.target.value as 'editor' | 'viewer'
                                    )
                                  }
                                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                >
                                  <option value="editor">Editor</option>
                                  <option value="viewer">Viewer (Read Only)</option>
                                </select>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Section 2: All Registered Users */}
        {sectionTab === 'users' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-3">User</th>
                  <th className="py-2.5 pr-3">Email</th>
                  <th className="py-2.5 pr-3">Companies &amp; Roles</th>
                  <th className="py-2.5 pr-3">Joined</th>
                  <th className="py-2.5 text-right">Master Admin</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const isTargetAdmin = masterAdminUidSet.has(u.uid);
                  const isSelf = u.uid === user.uid;
                  return (
                    <tr
                      key={u.uid}
                      className="border-b border-slate-100 dark:border-slate-800/70"
                    >
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt={u.displayName}
                              referrerPolicy="no-referrer"
                              className="h-8 w-8 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                              {(u.displayName || 'U').slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {u.displayName} {isSelf ? '(You)' : ''}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400">{u.uid}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-slate-700 dark:text-slate-300">{u.email}</td>
                      <td className="py-3 pr-3">
                        {u.memberships.length === 0 ? (
                          <span className="text-slate-400">No companies</span>
                        ) : (
                          <div className="space-y-0.5">
                            {u.memberships.map((m) => (
                              <div key={m.businessId} className="text-[11px]">
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {m.businessName}
                                </span>{' '}
                                <span className="uppercase text-blue-700 dark:text-blue-400">
                                  ({m.role})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 tabular-nums text-slate-500">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 text-right">
                        {isSelf || u.email.trim().toLowerCase() === LALA_LOCK_OWNER_EMAIL ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Exclusive Master Admin
                          </span>
                        ) : isTargetAdmin ? (
                          <button
                            type="button"
                            disabled={busyUid === u.uid}
                            onClick={() => void handleRevokeStaleAdmin(u)}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 cursor-pointer"
                          >
                            <ShieldOff className="h-3 w-3" />
                            <span>Revoke Legacy Admin</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                            Standard User
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Section 3: All Clients / Party Ledgers Across All Companies */}
        {sectionTab === 'clients' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pr-3">Company</th>
                  <th className="py-2.5 pr-3">Client / Party Ledger</th>
                  <th className="py-2.5 pr-3 text-right">Entries</th>
                  <th className="py-2.5 pr-3 text-right">Total Debit</th>
                  <th className="py-2.5 pr-3 text-right">Total Credit</th>
                  <th className="py-2.5 text-right">Closing Balance</th>
                </tr>
              </thead>
              <tbody>
                {allClients.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No party clients found across companies.
                    </td>
                  </tr>
                ) : (
                  allClients.map((c) => {
                    const sym = getCurrencySymbol(c.currency);
                    return (
                      <tr
                        key={`${c.businessId}:${c.ledger.id}`}
                        className="border-b border-slate-100 dark:border-slate-800/70"
                      >
                        <td className="py-2.5 pr-3 font-medium text-slate-600 dark:text-slate-300">
                          {c.businessName}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                          {c.ledger.company}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {c.ledger.entries.length}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                          {sym} {formatAccountingNumber(c.totalDebit, c.ledger.numberFormat)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {sym} {formatAccountingNumber(c.totalCredit, c.ledger.numberFormat)}
                        </td>
                        <td className="py-2.5 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          {sym}{' '}
                          {formatAccountingNumber(c.closingBalance, c.ledger.numberFormat, {
                            useParentheses: true,
                          })}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Section 4: All Invoices Across All Companies */}
        {sectionTab === 'invoices' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pr-3">Company</th>
                  <th className="py-2.5 pr-3">Invoice #</th>
                  <th className="py-2.5 pr-3">Client / Party</th>
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 pr-3">Due Date</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {allInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No invoices found across companies.
                    </td>
                  </tr>
                ) : (
                  allInvoices.map((inv) => (
                    <tr
                      key={`${inv.businessId}:${inv.id}`}
                      className="border-b border-slate-100 dark:border-slate-800/70"
                    >
                      <td className="py-2.5 pr-3 font-medium text-slate-600 dark:text-slate-300">
                        {inv.businessName}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-white">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">
                        {inv.partyName}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{inv.date}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{inv.dueDate}</td>
                      <td className="py-2.5 pr-3 uppercase text-[11px] font-bold">
                        <span
                          className={
                            inv.status === 'paid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : inv.status === 'overdue'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {getCurrencySymbol(inv.currency)}{' '}
                        {formatAccountingNumber(inv.total, 'auto')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

import {
  AlertTriangle,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { convertCurrencyAmount, getCurrencySymbol } from '../data/currenciesAndTaxes';
import type {
  ExpenseDoc,
  FinanceSettings,
  InvoiceDoc,
  LedgerDocument,
} from '../types/ledger';
import {
  computeCategoryBudgetSummary,
  inferExpenseCategory,
} from '../utils/categoryBudgets';
import {
  computeLedgerStatement,
  formatAccountingNumber,
  parseAmount,
} from '../utils/ledgerFormat';
import {
  ActivityGridSvgIcon,
  BudgetMeterSvgIcon,
  CalendarRangeSvgIcon,
  CashflowWaveSvgIcon,
  DonutSliceSvgIcon,
  ExpenseGaveSvgIcon,
  ForecastTrendSvgIcon,
  IncomeGotSvgIcon,
  NetCashflowSvgIcon,
  RadarHealthSvgIcon,
  RadialRingSvgIcon,
  ReportsChartSvgIcon,
} from './FinanceSvgIcons';

interface AnalyticsViewProps {
  ledgers: LedgerDocument[];
  invoices: InvoiceDoc[];
  expenses: ExpenseDoc[];
  financeSettings: FinanceSettings;
  readOnly: boolean;
  onOpenAddSheet: () => void;
}

const CHART_PALETTE = [
  '#4F46E5',
  '#16A34A',
  '#FB7185',
  '#0284C7',
  '#F59E0B',
  '#7C3AED',
  '#0F766E',
  '#E11D48',
];

const FORECAST_COLORS = ['#16A34A', '#4F46E5', '#F59E0B'];

function toLocalIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getDefaultCustomRange(): { from: string; to: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  return {
    from: toLocalIsoDate(start),
    to: toLocalIsoDate(now),
  };
}

function getMonthKeyOffset(monthsBack: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

function getLastDayOfCurrentMonthIso(): string {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return toLocalIsoDate(end);
}

function getMonthsBetween(startYm: string, endYm: string): Array<{ key: string; label: string }> {
  const [sYear, sMon] = startYm.split('-').map(Number);
  const [eYear, eMon] = endYm.split('-').map(Number);
  if (!sYear || !sMon || !eYear || !eMon) return getLastSixMonths();

  const list: Array<{ key: string; label: string }> = [];
  let y = sYear;
  let m = sMon;
  let guard = 0;
  while ((y < eYear || (y === eYear && m <= eMon)) && guard < 36) {
    const mm = String(m).padStart(2, '0');
    const d = new Date(y, m - 1, 1);
    list.push({
      key: `${y}-${mm}`,
      label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
    });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return list.length > 0 ? list : getLastSixMonths();
}

function formatShortHumanDate(iso: string): string {
  if (!iso || iso.length < 10) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: '2-digit',
  });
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

function getNextThreeMonths(): Array<{ key: string; label: string }> {
  const now = new Date();
  const list: Array<{ key: string; label: string }> = [];
  for (let i = 1; i <= 3; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    list.push({
      key: `${yyyy}-${mm}`,
      label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
    });
  }
  return list;
}

function projectSeriesLinear(values: number[], horizon = 3): number[] {
  const n = values.length;
  if (n === 0) return Array.from({ length: horizon }, () => 0);
  const nonZeroCount = values.filter((v) => v > 0).length;
  if (nonZeroCount === 0) return Array.from({ length: horizon }, () => 0);
  if (nonZeroCount === 1) {
    const avg = values.reduce((a, b) => a + b, 0) / n;
    return Array.from({ length: horizon }, () => Math.max(0, Math.round(avg)));
  }

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;

  const recentSlice = values.slice(-3);
  const recentAvg = recentSlice.reduce((a, b) => a + b, 0) / recentSlice.length;

  const out: number[] = [];
  for (let k = 0; k < horizon; k++) {
    const linearPred = intercept + slope * (n + k);
    const blended = 0.65 * linearPred + 0.35 * recentAvg;
    out.push(Math.max(0, Math.round(blended)));
  }
  return out;
}

export function AnalyticsView({
  ledgers,
  invoices,
  expenses,
  financeSettings,
  readOnly,
  onOpenAddSheet,
}: AnalyticsViewProps) {
  const baseCurrency = financeSettings.baseCurrency || 'PKR';
  const sym = getCurrencySymbol(baseCurrency);
  const rates = financeSettings.exchangeRates;

  const [monthWindow, setMonthWindow] = useState<'3M' | '6M' | 'Custom'>('6M');
  const [customFrom, setCustomFrom] = useState<string>(() => getDefaultCustomRange().from);
  const [customTo, setCustomTo] = useState<string>(() => getDefaultCustomRange().to);
  const [activeCategoryIdx, setActiveCategoryIdx] = useState<number>(0);
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const { activeRangeStart, activeRangeEnd, activeRangeLabel } = useMemo(() => {
    if (monthWindow === '3M') {
      return {
        activeRangeStart: `${getMonthKeyOffset(2)}-01`,
        activeRangeEnd: getLastDayOfCurrentMonthIso(),
        activeRangeLabel: 'Last 3 months',
      };
    }
    if (monthWindow === '6M') {
      return {
        activeRangeStart: `${getMonthKeyOffset(5)}-01`,
        activeRangeEnd: getLastDayOfCurrentMonthIso(),
        activeRangeLabel: 'Last 6 months',
      };
    }
    const fallback = getDefaultCustomRange();
    const rawFrom = customFrom || fallback.from;
    const rawTo = customTo || fallback.to;
    const [start, end] = rawFrom <= rawTo ? [rawFrom, rawTo] : [rawTo, rawFrom];
    return {
      activeRangeStart: start,
      activeRangeEnd: end,
      activeRangeLabel: `${formatShortHumanDate(start)} – ${formatShortHumanDate(end)}`,
    };
  }, [monthWindow, customFrom, customTo]);

  const totalConfiguredBudget = useMemo(() => {
    const map = financeSettings.categoryBudgets ?? {};
    let sum = 0;
    for (const val of Object.values(map)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        sum += val;
      }
    }
    return Math.round(sum);
  }, [financeSettings.categoryBudgets]);

  const budgetSummary = useMemo(
    () =>
      computeCategoryBudgetSummary({
        ledgers,
        expenses,
        financeSettings,
      }),
    [ledgers, expenses, financeSettings]
  );

  const {
    monthlyData,
    categoryData,
    totalCategorySpend,
    budgetComparisonData,
    forecastData,
    forecastTopCategories,
    radarMetrics,
    allocationRings,
    activityWeeks,
    activityCounts,
    totals,
    receivableTotal,
    payableTotal,
    hasAnyData,
  } = useMemo(() => {
    const months =
      monthWindow === '3M'
        ? getLastSixMonths().slice(-3)
        : monthWindow === '6M'
          ? getLastSixMonths()
          : getMonthsBetween(activeRangeStart.slice(0, 7), activeRangeEnd.slice(0, 7));

    const monthIndex = new Map(months.map((m, idx) => [m.key, idx]));
    const forecastMonths = getLastSixMonths();
    const forecastIndex = new Map(forecastMonths.map((m, idx) => [m.key, idx]));

    const buckets = months.map((m) => ({
      month: m.label,
      monthKey: m.key,
      income: 0,
      expenses: 0,
      balance: 0,
      net: 0,
      budgetLimit: totalConfiguredBudget,
    }));

    const forecastExpenseTotals = [0, 0, 0, 0, 0, 0];
    let preWindowNet = 0;
    const catTotals = new Map<string, number>();
    const monthlyCategorySpend = new Map<string, number[]>();
    const dayActivity = new Map<string, { count: number; volume: number }>();

    const recordDay = (isoDate: string | undefined, volume: number) => {
      if (!isoDate || isoDate.length < 10) return;
      const key = isoDate.slice(0, 10);
      const prev = dayActivity.get(key) ?? { count: 0, volume: 0 };
      prev.count += 1;
      prev.volume += volume;
      dayActivity.set(key, prev);
    };

    const recordCategoryMonth = (cat: string, idx: number, amt: number) => {
      if (!monthlyCategorySpend.has(cat)) {
        monthlyCategorySpend.set(cat, [0, 0, 0, 0, 0, 0]);
      }
      const arr = monthlyCategorySpend.get(cat)!;
      arr[idx] += amt;
    };

    let totalIncome = 0;
    let totalExpenses = 0;
    let totalLedgerEntries = 0;
    let totalReceivable = 0;
    let totalPayable = 0;
    let settledOrPositiveLedgers = 0;

    for (const l of ledgers) {
      preWindowNet -= l.openingBalance || 0;
      const st = computeLedgerStatement({
        entries: l.entries,
        fromDate: '',
        toDate: '',
        openingBalance: l.openingBalance,
        showOpeningRow: l.showOpeningRow,
      });
      if (st.closingBalance > 0) {
        totalReceivable += st.closingBalance;
        settledOrPositiveLedgers += 1;
      } else if (st.closingBalance < 0) {
        totalPayable += Math.abs(st.closingBalance);
      } else {
        settledOrPositiveLedgers += 1;
      }

      for (const e of l.entries) {
        const credit = parseAmount(e.credit);
        const debit = parseAmount(e.debit);
        const dateIso = e.date ? e.date.slice(0, 10) : '';
        const ym = e.date ? e.date.slice(0, 7) : '';
        recordDay(e.date, credit + debit);

        const fIdx = forecastIndex.get(ym);
        if (debit > 0 && fIdx !== undefined) {
          const cat = inferExpenseCategory(e.narration, e.expenseCategory);
          forecastExpenseTotals[fIdx] += debit;
          recordCategoryMonth(cat, fIdx, debit);
        }

        const inActiveRange =
          Boolean(dateIso) && dateIso >= activeRangeStart && dateIso <= activeRangeEnd;

        if (inActiveRange) {
          totalLedgerEntries += 1;
          totalIncome += credit;
          totalExpenses += debit;

          if (debit > 0) {
            const cat = inferExpenseCategory(e.narration, e.expenseCategory);
            catTotals.set(cat, (catTotals.get(cat) ?? 0) + debit);
          }

          const idx = monthIndex.get(ym);
          if (idx !== undefined) {
            buckets[idx].income += credit;
            buckets[idx].expenses += debit;
          }
        } else if (dateIso && dateIso < activeRangeStart) {
          preWindowNet += credit - debit;
        }
      }
    }

    let paidInvoiceCount = 0;
    let scopedInvoiceCount = 0;
    for (const inv of invoices) {
      const amt = convertCurrencyAmount(inv.total, inv.currency, baseCurrency, rates);
      const dateIso = inv.date ? inv.date.slice(0, 10) : '';
      const ym = inv.date ? inv.date.slice(0, 7) : '';
      recordDay(inv.date, amt);
      const inActiveRange =
        Boolean(dateIso) && dateIso >= activeRangeStart && dateIso <= activeRangeEnd;

      if (inActiveRange) {
        scopedInvoiceCount += 1;
      }

      if (inv.status === 'paid') {
        if (inActiveRange) {
          paidInvoiceCount += 1;
          totalIncome += amt;
          const idx = monthIndex.get(ym);
          if (idx !== undefined) {
            buckets[idx].income += amt;
          }
        } else if (dateIso && dateIso < activeRangeStart) {
          preWindowNet += amt;
        }
      } else {
        totalReceivable += amt;
      }
    }

    let scopedExpenseCount = 0;
    for (const exp of expenses) {
      const amt = convertCurrencyAmount(exp.amount, exp.currency, baseCurrency, rates);
      const dateIso = exp.date ? exp.date.slice(0, 10) : '';
      const ym = exp.date ? exp.date.slice(0, 7) : '';
      recordDay(exp.date, amt);
      const cat = exp.category || 'Other Expense';

      const fIdx = forecastIndex.get(ym);
      if (fIdx !== undefined) {
        forecastExpenseTotals[fIdx] += amt;
        recordCategoryMonth(cat, fIdx, amt);
      }

      const inActiveRange =
        Boolean(dateIso) && dateIso >= activeRangeStart && dateIso <= activeRangeEnd;

      if (inActiveRange) {
        scopedExpenseCount += 1;
        totalExpenses += amt;
        catTotals.set(cat, (catTotals.get(cat) ?? 0) + amt);
        const idx = monthIndex.get(ym);
        if (idx !== undefined) {
          buckets[idx].expenses += amt;
        }
      } else if (dateIso && dateIso < activeRangeStart) {
        preWindowNet -= amt;
      }
    }

    let running = preWindowNet;
    for (const b of buckets) {
      b.income = Math.round(b.income);
      b.expenses = Math.round(b.expenses);
      b.net = Math.round(b.income - b.expenses);
      running += b.income - b.expenses;
      b.balance = Math.round(running);
    }

    const categories = Array.from(catTotals.entries())
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    const catSum = categories.reduce((acc, c) => acc + c.value, 0);
    const topForecastCats = categories.slice(0, 3).map((c) => c.name);
    const futureMonths = getNextThreeMonths();

    const perCatProjected = new Map<string, number[]>();
    for (const catName of topForecastCats) {
      const history = monthlyCategorySpend.get(catName) ?? [0, 0, 0, 0, 0, 0];
      perCatProjected.set(catName, projectSeriesLinear(history, 3));
    }
    const totalProjectedSeries = projectSeriesLinear(forecastExpenseTotals, 3);

    const forecastRows = [
      ...forecastMonths.slice(-3).map((fm, idx) => {
        const monthOffset = forecastMonths.length - 3 + idx;
        const row: Record<string, string | number> = {
          month: fm.label,
          totalExpenses: Math.round(forecastExpenseTotals[monthOffset] ?? 0),
        };
        for (const catName of topForecastCats) {
          row[catName] = Math.round(monthlyCategorySpend.get(catName)?.[monthOffset] ?? 0);
        }
        return row;
      }),
      ...futureMonths.map((fm, fIdx) => {
        const row: Record<string, string | number> = {
          month: `${fm.label} (Est)`,
          projectedTotal: totalProjectedSeries[fIdx] ?? 0,
        };
        for (const catName of topForecastCats) {
          row[catName] = perCatProjected.get(catName)?.[fIdx] ?? 0;
        }
        return row;
      }),
    ];

    // Business Health Radar scores (0 - 100) derived strictly from live workspace figures
    const grossFlow = totalIncome + totalExpenses;
    const collectionsScore =
      scopedInvoiceCount > 0
        ? Math.round((paidInvoiceCount / scopedInvoiceCount) * 100)
        : grossFlow > 0
          ? Math.round((totalIncome / grossFlow) * 100)
          : 0;
    const liquidityScore =
      totalIncome > 0
        ? Math.max(0, Math.min(100, Math.round(((totalIncome - totalExpenses) / totalIncome) * 100)))
        : 0;
    const budgetScore =
      budgetSummary.budgetedStatuses.length > 0
        ? Math.round(
            ((budgetSummary.budgetedStatuses.length - budgetSummary.exceededCategories.length) /
              budgetSummary.budgetedStatuses.length) *
              100
          )
        : grossFlow > 0
          ? 85
          : 0;
    const expenseControlScore =
      grossFlow > 0
        ? Math.max(0, Math.min(100, Math.round((1 - totalExpenses / (totalIncome + totalExpenses)) * 135)))
        : 0;
    const partyHealthScore =
      ledgers.length > 0 ? Math.round((settledOrPositiveLedgers / ledgers.length) * 100) : 0;

    const radarRows = [
      { metric: 'Collections', current: collectionsScore, target: 85 },
      { metric: 'Liquidity', current: liquidityScore, target: 75 },
      { metric: 'Budget Fit', current: budgetScore, target: 90 },
      { metric: 'Expense Ctrl', current: expenseControlScore, target: 80 },
      { metric: 'Party Health', current: partyHealthScore, target: 85 },
    ];

    // Capital & Balance concentric ring share (0 - 100 scale relative to total pool)
    const ringPool = Math.max(
      1,
      totalIncome + totalExpenses + totalReceivable + totalPayable
    );
    const ringRows = [
      {
        name: 'Payables',
        value: Math.round((totalPayable / ringPool) * 100),
        amount: Math.round(totalPayable),
        fill: '#FB7185',
      },
      {
        name: 'Expenses',
        value: Math.round((totalExpenses / ringPool) * 100),
        amount: Math.round(totalExpenses),
        fill: '#F59E0B',
      },
      {
        name: 'Receivables',
        value: Math.round((totalReceivable / ringPool) * 100),
        amount: Math.round(totalReceivable),
        fill: '#4F46E5',
      },
      {
        name: 'Cash Inflows',
        value: Math.round((totalIncome / ringPool) * 100),
        amount: Math.round(totalIncome),
        fill: '#16A34A',
      },
    ];

    // Build 10-week (70-day) real Activity Heatmap Matrix ending at selected end date (or today)
    const anchorParts =
      monthWindow === 'Custom' && activeRangeEnd.length === 10
        ? activeRangeEnd.split('-').map(Number)
        : null;
    const anchorDate =
      anchorParts && anchorParts[0] && anchorParts[1] && anchorParts[2]
        ? new Date(anchorParts[0], anchorParts[1] - 1, anchorParts[2])
        : new Date();
    const weeks: Array<
      Array<{ iso: string; label: string; count: number; volume: number; level: 0 | 1 | 2 | 3 | 4 }>
    > = [];
    const totalDays = 70; // 10 columns x 7 rows for clean responsive alignment
    const startDay = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      anchorDate.getDate() - (totalDays - 1)
    );
    let maxDailyCount = 1;
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + i);
      const iso = toLocalIsoDate(d);
      const hit = dayActivity.get(iso);
      if (hit && hit.count > maxDailyCount) maxDailyCount = hit.count;
    }

    for (let w = 0; w < 10; w++) {
      const col: Array<{
        iso: string;
        label: string;
        count: number;
        volume: number;
        level: 0 | 1 | 2 | 3 | 4;
      }> = [];
      for (let r = 0; r < 7; r++) {
        const offset = w * 7 + r;
        const d = new Date(
          startDay.getFullYear(),
          startDay.getMonth(),
          startDay.getDate() + offset
        );
        const iso = toLocalIsoDate(d);
        const hit = dayActivity.get(iso) ?? { count: 0, volume: 0 };
        let level: 0 | 1 | 2 | 3 | 4 = 0;
        if (hit.count > 0) {
          const ratio = hit.count / maxDailyCount;
          level = ratio >= 0.75 ? 4 : ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
        }
        col.push({
          iso,
          label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          count: hit.count,
          volume: Math.round(hit.volume),
          level,
        });
      }
      weeks.push(col);
    }

    const anyActivity =
      totalIncome > 0 ||
      totalExpenses > 0 ||
      totalReceivable > 0 ||
      totalPayable > 0 ||
      ledgers.some((l) => l.entries.length > 0) ||
      invoices.length > 0 ||
      expenses.length > 0;

    return {
      monthlyData: buckets,
      categoryData: categories,
      totalCategorySpend: catSum,
      budgetComparisonData: buckets.map((b) => ({
        month: b.month,
        actualExpenses: b.expenses,
        budgetLimit: b.budgetLimit,
        balance: b.balance,
      })),
      forecastData: forecastRows,
      forecastTopCategories: topForecastCats,
      radarMetrics: radarRows,
      allocationRings: ringRows,
      activityWeeks: weeks,
      activityCounts: {
        ledgerEntries: totalLedgerEntries,
        paidInvoices: paidInvoiceCount,
        expensesCount: scopedExpenseCount,
        partiesCount: ledgers.length,
      },
      totals: {
        income: Math.round(totalIncome),
        expenses: Math.round(totalExpenses),
        netCashflow: Math.round(totalIncome - totalExpenses),
      },
      receivableTotal: Math.round(totalReceivable),
      payableTotal: Math.round(totalPayable),
      hasAnyData: anyActivity,
    };
  }, [
    ledgers,
    invoices,
    expenses,
    baseCurrency,
    rates,
    totalConfiguredBudget,
    budgetSummary.budgetedStatuses.length,
    budgetSummary.exceededCategories.length,
    monthWindow,
    activeRangeStart,
    activeRangeEnd,
  ]);

  const visibleMonthlyData = monthlyData;
  const visibleBudgetData = budgetComparisonData;

  const safeCategoryIdx =
    categoryData.length > 0 ? Math.min(activeCategoryIdx, categoryData.length - 1) : 0;
  const highlightedCategory = categoryData[safeCategoryIdx];
  const highlightedPct =
    highlightedCategory && totalCategorySpend > 0
      ? Math.round((highlightedCategory.value / totalCategorySpend) * 100)
      : 0;

  const selectedDayInfo = useMemo(() => {
    const flat = activityWeeks.flat();
    if (selectedDayIso) {
      const match = flat.find((d) => d.iso === selectedDayIso);
      if (match) return match;
    }
    const activeDays = flat.filter((d) => d.count > 0);
    return activeDays[activeDays.length - 1] ?? flat[flat.length - 1];
  }, [activityWeeks, selectedDayIso]);

  const peakIncomeMonth = useMemo(() => {
    if (visibleMonthlyData.length === 0) return null;
    return visibleMonthlyData.reduce((best, cur) =>
      cur.income > best.income ? cur : best
    );
  }, [visibleMonthlyData]);

  const formatCompactAxis = (val: number) => {
    const abs = Math.abs(val);
    if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${(val / 1_000).toFixed(0)}K`;
    return String(val);
  };

  return (
    <div className="no-print space-y-5">
      {/* Header + Summary Strip */}
      <div className="surface-fintech-navy rounded-3xl p-5 text-white shadow-lg sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/12 ring-1 ring-white/15">
              <ReportsChartSvgIcon className="h-6 w-6" />
            </span>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Financial Analytics · {baseCurrency}
              </div>
              <h2 className="mt-0.5 font-display text-xl font-bold sm:text-2xl">
                Cashflow Graphs, Health Radar &amp; Forecast
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Analytics time period"
              className="inline-flex rounded-xl bg-slate-950/40 p-1"
            >
              {(['3M', '6M', 'Custom'] as const).map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => setMonthWindow(win)}
                  className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
                    monthWindow === win
                      ? 'bg-[#16a34a] text-white shadow-xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {win}
                </button>
              ))}
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={onOpenAddSheet}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-white px-4 text-xs font-bold text-[#0B2545] shadow-sm hover:bg-emerald-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Entry
              </button>
            )}
          </div>
        </div>

        {/* Custom Date Range Picker Bar */}
        {monthWindow === 'Custom' && (
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 rounded-2xl bg-slate-950/35 p-3 sm:flex sm:flex-wrap sm:items-end sm:gap-3">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-blue-200">
              <span>From Date</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                aria-label="Analytics custom start date"
                className="min-h-[38px] w-full rounded-xl bg-white/10 px-2.5 text-xs font-semibold text-white outline-none ring-1 ring-white/15 focus:ring-[#16a34a] [color-scheme:dark] sm:w-auto"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-blue-200">
              <span>To Date</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label="Analytics custom end date"
                className="min-h-[38px] w-full rounded-xl bg-white/10 px-2.5 text-xs font-semibold text-white outline-none ring-1 ring-white/15 focus:ring-[#16a34a] [color-scheme:dark] sm:w-auto"
              />
            </label>
            <div className="col-span-2 flex items-center justify-between gap-2 text-[11px] text-emerald-300 sm:ml-auto sm:col-span-1">
              <span className="inline-flex items-center gap-1.5 truncate font-medium">
                <CalendarRangeSvgIcon className="h-4 w-4 shrink-0 text-emerald-300" />
                <span className="truncate">{activeRangeLabel}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  const def = getDefaultCustomRange();
                  setCustomFrom(def.from);
                  setCustomTo(def.to);
                }}
                className="shrink-0 font-bold text-white/85 underline-offset-2 hover:text-white hover:underline cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-slate-950/35 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <IncomeGotSvgIcon className="h-5 w-5 shrink-0" />
              <span>Total Income / Got</span>
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">
              {sym} {formatAccountingNumber(totals.income, 'whole', { zeroAsDash: false })}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-950/35 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
              <ExpenseGaveSvgIcon className="h-5 w-5 shrink-0" />
              <span>Total Expenses / Gave</span>
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">
              {sym} {formatAccountingNumber(totals.expenses, 'whole', { zeroAsDash: false })}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-950/35 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
              <NetCashflowSvgIcon className="h-5 w-5 shrink-0" />
              <span>Net Cashflow</span>
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums">
              {sym} {formatAccountingNumber(totals.netCashflow, 'whole', { zeroAsDash: false })}
            </div>
          </div>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="card-elevated rounded-3xl p-10 text-center">
          <CashflowWaveSvgIcon className="mx-auto h-12 w-12" />
          <h3 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
            No transactions to chart yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Add ledger entries, invoices, or expenses and your Cashflow Wave, Spending Donut,
            Health Radar, Activity Matrix, and 3-Month Forecast graphs will populate automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Card 1: Smooth Layered Cashflow Wave Area Chart (Inspired by Sales Report & Budget waves) */}
          <section className="card-elevated rounded-3xl p-5 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/50">
                  <CashflowWaveSvgIcon className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Cashflow Wave Stream
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeRangeLabel} income vs. outflow curves ({baseCurrency})
                  </p>
                </div>
              </div>
              {peakIncomeMonth && (
                <div className="text-right font-mono text-xs tabular-nums">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Peak · {peakIncomeMonth.month}
                  </div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400">
                    {sym} {peakIncomeMonth.income.toLocaleString('en-US')}
                  </div>
                </div>
              )}
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={visibleMonthlyData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="ilWaveIncome" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A34A" stopOpacity={0.42} />
                      <stop offset="95%" stopColor="#16A34A" stopOpacity={0.03} />
                    </linearGradient>
                    <linearGradient id="ilWaveExpense" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FB7185" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#FB7185" stopOpacity={0.03} />
                    </linearGradient>
                    <linearGradient id="ilWaveBalance" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.18} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    tickFormatter={formatCompactAxis}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value) => `${sym} ${Number(value ?? 0).toLocaleString('en-US')}`}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Income (Got)"
                    stroke="#16A34A"
                    strokeWidth={2.75}
                    fillOpacity={1}
                    fill="url(#ilWaveIncome)"
                    dot={{ r: 4, fill: '#16A34A', strokeWidth: 2, stroke: '#ffffff' }}
                    activeDot={{ r: 6 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses (Gave)"
                    stroke="#FB7185"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#ilWaveExpense)"
                    dot={{ r: 3.5, fill: '#FB7185', strokeWidth: 2, stroke: '#ffffff' }}
                    activeDot={{ r: 5.5 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="balance"
                    name="Cumulative Balance"
                    stroke="#4F46E5"
                    strokeWidth={2.25}
                    fillOpacity={1}
                    fill="url(#ilWaveBalance)"
                    dot={{ r: 3, fill: '#4F46E5', strokeWidth: 1.5, stroke: '#ffffff' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Card 2: Interactive Donut Pie + Category Bars (Inspired by Transaction History card) */}
          <section className="card-elevated rounded-3xl p-5 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/50">
                  <DonutSliceSvgIcon className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Spending Breakdown
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tap a slice or row to inspect share
                  </p>
                </div>
              </div>
            </div>

            {categoryData.length === 0 ? (
              <div className="flex h-[240px] items-center justify-center text-xs text-slate-500">
                No debit or expense categories recorded yet.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative h-[205px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={54}
                        outerRadius={84}
                        paddingAngle={3}
                        onMouseEnter={(_, idx) => setActiveCategoryIdx(idx)}
                        onClick={(_, idx) => setActiveCategoryIdx(idx)}
                      >
                        {categoryData.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={CHART_PALETTE[index % CHART_PALETTE.length]}
                            stroke={index === safeCategoryIdx ? '#ffffff' : 'transparent'}
                            strokeWidth={index === safeCategoryIdx ? 2.5 : 0}
                            className="cursor-pointer"
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => `${sym} ${Number(value ?? 0).toLocaleString('en-US')}`}
                        contentStyle={{
                          borderRadius: '14px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Center Donut Readout */}
                  {highlightedCategory && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        {highlightedPct}%
                      </span>
                      <span className="max-w-[92px] truncate font-display text-xs font-bold text-slate-900 dark:text-white">
                        {highlightedCategory.name}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {categoryData.map((cat, idx) => {
                    const share =
                      totalCategorySpend > 0
                        ? Math.round((cat.value / totalCategorySpend) * 100)
                        : 0;
                    const color = CHART_PALETTE[idx % CHART_PALETTE.length];
                    const isFocused = idx === safeCategoryIdx;
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() => setActiveCategoryIdx(idx)}
                        className={`w-full rounded-xl px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                          isFocused
                            ? 'bg-slate-100/90 dark:bg-slate-800/75'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                              {cat.name}
                            </span>
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              · {share}%
                            </span>
                          </div>
                          <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                            {sym} {cat.value.toLocaleString('en-US')}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${Math.max(4, share)}%`, backgroundColor: color }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Card 3: Business Financial Health Radar (Inspired by Client Info Pentagon Spider Graph) */}
          <section className="card-elevated rounded-3xl p-5 lg:col-span-5">
            <div className="mb-2 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/50">
                <RadarHealthSvgIcon className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Business Health Radar
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real workspace score vs. healthy benchmark
                </p>
              </div>
            </div>

            <div className="h-[245px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarMetrics}>
                  <PolarGrid stroke="#94a3b8" strokeOpacity={0.3} />
                  <PolarAngleAxis
                    dataKey="metric"
                    tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 100]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    name="Target"
                    dataKey="target"
                    stroke="#FB7185"
                    strokeWidth={1.75}
                    fill="#FB7185"
                    fillOpacity={0.12}
                  />
                  <Radar
                    name="Current Score"
                    dataKey="current"
                    stroke="#4F46E5"
                    strokeWidth={2.5}
                    fill="#4F46E5"
                    fillOpacity={0.28}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Tooltip
                    formatter={(value) => `${Number(value ?? 0)} / 100`}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl bg-slate-50/90 p-3 dark:bg-slate-800/60">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span>Receivable (Dr)</span>
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {sym} {receivableTotal.toLocaleString('en-US')}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50/90 p-3 dark:bg-slate-800/60">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  <span>Payable (Cr)</span>
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {sym} {payableTotal.toLocaleString('en-US')}
                </div>
              </div>
            </div>
          </section>

          {/* Card 4: Activity Matrix Heatmap Grid (Inspired by Overview Calendar Matrix) */}
          <section className="card-elevated rounded-3xl p-5 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/50">
                  <ActivityGridSvgIcon className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Activity Overview Matrix
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedDayInfo
                      ? `${selectedDayInfo.label} · ${selectedDayInfo.count} ${
                          selectedDayInfo.count === 1 ? 'record' : 'records'
                        }${
                          selectedDayInfo.volume > 0
                            ? ` · ${sym} ${selectedDayInfo.volume.toLocaleString('en-US')}`
                            : ''
                        }`
                      : 'Last 10 weeks daily transaction density'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>Low</span>
                <span className="h-3 w-3 rounded-[4px] bg-slate-100 dark:bg-slate-800" />
                <span className="h-3 w-3 rounded-[4px] bg-emerald-200 dark:bg-emerald-900/70" />
                <span className="h-3 w-3 rounded-[4px] bg-emerald-500" />
                <span className="h-3 w-3 rounded-[4px] bg-indigo-600" />
                <span>Peak</span>
              </div>
            </div>

            <div className="grid grid-cols-10 gap-1.5 sm:gap-2">
              {activityWeeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-1.5 sm:gap-2">
                  {week.map((day) => {
                    const isSelected = selectedDayInfo?.iso === day.iso;
                    const bgClass =
                      day.level === 0
                        ? 'bg-slate-100 dark:bg-slate-800/80'
                        : day.level === 1
                          ? 'bg-emerald-200 dark:bg-emerald-900/70'
                          : day.level === 2
                            ? 'bg-emerald-400 dark:bg-emerald-600'
                            : day.level === 3
                              ? 'bg-indigo-400 dark:bg-indigo-500'
                              : 'bg-indigo-600 dark:bg-indigo-400';

                    return (
                      <button
                        key={day.iso}
                        type="button"
                        onClick={() => setSelectedDayIso(day.iso)}
                        onMouseEnter={() => setSelectedDayIso(day.iso)}
                        title={`${day.label}: ${day.count} transactions`}
                        aria-label={`${day.label}, ${day.count} records`}
                        className={`aspect-square w-full rounded-[6px] transition-transform cursor-pointer ${bgClass} ${
                          isSelected
                            ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900 scale-105'
                            : 'hover:scale-105'
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-2xl bg-slate-50/90 p-3 dark:bg-slate-800/60">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Ledger Entries
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {activityCounts.ledgerEntries}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50/90 p-3 dark:bg-slate-800/60">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Paid Invoices
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {activityCounts.paidInvoices}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50/90 p-3 dark:bg-slate-800/60">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Expense Logs
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {activityCounts.expensesCount}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50/90 p-3 dark:bg-slate-800/60">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Active Parties
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-indigo-700 dark:text-indigo-400">
                  {activityCounts.partiesCount}
                </div>
              </div>
            </div>
          </section>

          {/* Card 5: Monthly Outflow vs. Budget Cap + Balance Trend ComposedChart (Inspired by Fraud Score bars + smooth curve) */}
          <section className="card-elevated rounded-3xl p-5 lg:col-span-7">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/40">
                <ReportsChartSvgIcon className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Monthly Performance &amp; Budget Variance
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {totalConfiguredBudget > 0
                    ? `Outflows vs. ${sym} ${totalConfiguredBudget.toLocaleString('en-US')}/mo cap + balance curve`
                    : 'Monthly outflows paired with cumulative net balance trajectory'}
                </p>
              </div>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={visibleBudgetData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.18} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    tickFormatter={formatCompactAxis}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value) => `${sym} ${Number(value ?? 0).toLocaleString('en-US')}`}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="actualExpenses"
                    name="Monthly Expenses"
                    fill="#FB7185"
                    radius={[8, 8, 0, 0]}
                    barSize={24}
                  />
                  {totalConfiguredBudget > 0 && (
                    <Bar
                      dataKey="budgetLimit"
                      name="Budget Cap"
                      fill="#93C5FD"
                      radius={[8, 8, 0, 0]}
                      barSize={24}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="balance"
                    name="Net Cash Trajectory"
                    stroke="#4F46E5"
                    strokeWidth={3}
                    dot={{ r: 4.5, fill: '#4F46E5', strokeWidth: 2, stroke: '#ffffff' }}
                    activeDot={{ r: 6.5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Card 6: Concentric Capital Allocation Rings (Inspired by Investment & Statistics radial rings) */}
          <section className="card-elevated rounded-3xl p-5 lg:col-span-5">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/50">
                <RadialRingSvgIcon className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Capital &amp; Exposure Rings
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Share across inflows, receivables, expenses &amp; payables
                </p>
              </div>
            </div>

            <div className="h-[205px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart
                  cx="50%"
                  cy="52%"
                  innerRadius="28%"
                  outerRadius="96%"
                  barSize={12}
                  data={allocationRings}
                  startAngle={210}
                  endAngle={-60}
                >
                  <RadialBar
                    background={{ fill: 'rgba(148, 163, 184, 0.16)' }}
                    dataKey="value"
                    cornerRadius={8}
                  />
                  <Tooltip
                    formatter={(value) => `${Number(value ?? 0)}% of total volume`}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </RadialBarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              {allocationRings.map((ring) => (
                <div
                  key={ring.name}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50/90 px-3 py-2 text-xs dark:bg-slate-800/60"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: ring.fill }}
                    />
                    <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                      {ring.name}
                    </span>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {ring.value}%
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Card 7: Predictive 3-Month Expense Projection */}
          <section className="card-elevated rounded-3xl p-5 lg:col-span-12">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 dark:bg-violet-950/50">
                  <ForecastTrendSvgIcon className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    3-Month Predictive Expense Forecast ({baseCurrency})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Recent 3 months actual spending vs. projected next 3 months across total expenses and top categories
                  </p>
                </div>
              </div>
            </div>

            <div className="h-[275px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={forecastData}
                  margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.18} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    tickFormatter={formatCompactAxis}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    width={56}
                  />
                  <Tooltip
                    formatter={(value) => `${sym} ${Number(value ?? 0).toLocaleString('en-US')}`}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="totalExpenses"
                    name="Actual Total Expenses"
                    stroke="#DC2626"
                    strokeWidth={3}
                    dot={{ r: 4.5, fill: '#DC2626', strokeWidth: 2, stroke: '#ffffff' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="projectedTotal"
                    name="Projected Total (Next 3 Mo)"
                    stroke="#7C3AED"
                    strokeWidth={3}
                    strokeDasharray="6 4"
                    dot={{ r: 4.5, fill: '#7C3AED', strokeWidth: 2, stroke: '#ffffff' }}
                  />
                  {forecastTopCategories.map((catName, idx) => (
                    <Line
                      key={catName}
                      type="monotone"
                      dataKey={catName}
                      name={catName}
                      stroke={FORECAST_COLORS[idx % FORECAST_COLORS.length]}
                      strokeWidth={2}
                      dot={{ r: 3.5 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* Monthly Category Budget Tracker */}
      {budgetSummary.budgetedStatuses.length > 0 && (
        <section className="card-elevated rounded-3xl p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/50">
                <BudgetMeterSvgIcon className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Monthly Category Budgets ({budgetSummary.monthLabel})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Current month spending vs. configured category limits ({baseCurrency})
                </p>
              </div>
            </div>
            {budgetSummary.exceededCategories.length > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400">
                <AlertTriangle className="h-4 w-4" />
                {budgetSummary.exceededCategories.length}{' '}
                {budgetSummary.exceededCategories.length === 1 ? 'category' : 'categories'} over limit
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {budgetSummary.budgetedStatuses.map((b) => {
              const pct = Math.min(100, Math.round(b.percentUsed ?? 0));
              const isExceeded = b.status === 'exceeded';
              const isWarning = b.status === 'warning';
              return (
                <div
                  key={b.category}
                  className={`rounded-2xl p-4 ${
                    isExceeded
                      ? 'bg-red-50/85 dark:bg-red-950/35'
                      : isWarning
                        ? 'bg-amber-50/75 dark:bg-amber-950/25'
                        : 'bg-slate-50/80 dark:bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {b.category}
                      </div>
                      <div className="mt-0.5 text-[11px] font-semibold">
                        {isExceeded ? (
                          <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300">
                            <AlertTriangle className="h-3 w-3" />
                            Over Budget (+{sym} {Math.round(b.excess).toLocaleString('en-US')})
                          </span>
                        ) : isWarning ? (
                          <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300">
                            <AlertTriangle className="h-3 w-3" />
                            Near Limit ({b.percentUsed}%)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            Within Limit ({b.percentUsed}%)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right font-mono text-xs tabular-nums">
                      <div
                        className={`font-bold ${
                          isExceeded ? 'text-red-700 dark:text-red-300' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {sym} {Math.round(b.spent).toLocaleString('en-US')}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Limit {sym} {Math.round(b.limit ?? 0).toLocaleString('en-US')}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        isExceeded ? 'bg-red-600' : isWarning ? 'bg-amber-500' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

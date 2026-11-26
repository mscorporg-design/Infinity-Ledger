import {
  EXPENSE_CATEGORIES,
  convertCurrencyAmount,
} from '../data/currenciesAndTaxes';
import type {
  ExpenseDoc,
  FinanceSettings,
  LedgerDocument,
} from '../types/ledger';
import { parseAmount } from './ledgerFormat';

export interface CategoryBudgetStatus {
  category: string;
  spent: number;
  limit: number | null;
  remaining: number | null;
  excess: number;
  percentUsed: number | null;
  status: 'exceeded' | 'warning' | 'ok' | 'unset';
}

export interface CategoryBudgetSummary {
  monthKey: string;
  monthLabel: string;
  statuses: CategoryBudgetStatus[];
  budgetedStatuses: CategoryBudgetStatus[];
  exceededCategories: CategoryBudgetStatus[];
  nearLimitCategories: CategoryBudgetStatus[];
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

export function formatMonthLabel(monthKey: string): string {
  const m = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function inferExpenseCategory(narration: string, explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  const n = narration.toLowerCase();
  if (/electric|internet|wifi|phone|bill|utility|utilities|gas|water|wapda|ke|sui/.test(n)) {
    return 'Utilities';
  }
  if (/stationery|paper|pen|printer|toner|ink|notebook|file|binder|stamp/.test(n)) {
    return 'Stationery';
  }
  if (/food|lunch|dinner|breakfast|tea|chai|coffee|meal|snack|catering|refreshment|restaurant/.test(n)) {
    return 'Food';
  }
  if (/bank|transfer|cheque|online|hbl|meezan|ubl|mcb|bahl/.test(n)) {
    return 'Bank & Transfer Fees';
  }
  if (/rent|lease|office|shop/.test(n)) {
    return 'Rent & Facility';
  }
  if (/salary|wage|staff|payroll/.test(n)) {
    return 'Salaries & Wages';
  }
  if (/transport|freight|delivery|fuel|petrol|diesel|cargo|courier/.test(n)) {
    return 'Transport & Logistics';
  }
  if (/tax|gst|vat|fbr/.test(n)) {
    return 'Tax & Government';
  }
  if (/marketing|ads|promo|advertising/.test(n)) {
    return 'Marketing & Sales';
  }
  if (/stock|purchase|material|goods|sale/.test(n)) {
    return 'Supplies & Inventory';
  }
  return 'Other Expense';
}

export function computeCategoryBudgetSummary(params: {
  ledgers: LedgerDocument[];
  expenses: ExpenseDoc[];
  financeSettings: FinanceSettings;
  monthKey?: string;
}): CategoryBudgetSummary {
  const { ledgers, expenses, financeSettings } = params;
  const monthKey = params.monthKey || getCurrentMonthKey();
  const monthLabel = formatMonthLabel(monthKey);
  const baseCurrency = financeSettings.baseCurrency || 'PKR';
  const rates = financeSettings.exchangeRates;
  const budgets = financeSettings.categoryBudgets ?? {};

  const spentByCat = new Map<string, number>();

  for (const exp of expenses) {
    if (!exp.date || !exp.date.startsWith(monthKey)) continue;
    const cat = (exp.category || 'Other Expense').trim() || 'Other Expense';
    const converted = convertCurrencyAmount(exp.amount, exp.currency, baseCurrency, rates);
    spentByCat.set(cat, (spentByCat.get(cat) ?? 0) + converted);
  }

  for (const l of ledgers) {
    for (const e of l.entries) {
      if (!e.date || !e.date.startsWith(monthKey)) continue;
      const debit = parseAmount(e.debit);
      if (debit <= 0) continue;
      const cat = inferExpenseCategory(e.narration, e.expenseCategory);
      const entryCurrency = e.currency || baseCurrency;
      const converted = convertCurrencyAmount(debit, entryCurrency, baseCurrency, rates);
      spentByCat.set(cat, (spentByCat.get(cat) ?? 0) + converted);
    }
  }

  const allCategories = new Set<string>([
    ...EXPENSE_CATEGORIES,
    ...Object.keys(budgets),
    ...spentByCat.keys(),
  ]);

  const statuses: CategoryBudgetStatus[] = Array.from(allCategories).map((category) => {
    const spent = Math.round((spentByCat.get(category) ?? 0) * 100) / 100;
    const rawLimit = budgets[category];
    const limit = typeof rawLimit === 'number' && Number.isFinite(rawLimit) && rawLimit > 0
      ? rawLimit
      : null;

    if (limit === null) {
      return {
        category,
        spent,
        limit: null,
        remaining: null,
        excess: 0,
        percentUsed: null,
        status: 'unset',
      };
    }

    const percentUsed = Math.round((spent / limit) * 1000) / 10;
    const remaining = Math.round((limit - spent) * 100) / 100;
    const excess = spent > limit ? Math.round((spent - limit) * 100) / 100 : 0;

    let status: CategoryBudgetStatus['status'] = 'ok';
    if (spent > limit) {
      status = 'exceeded';
    } else if (spent >= limit * 0.8) {
      status = 'warning';
    }

    return {
      category,
      spent,
      limit,
      remaining,
      excess,
      percentUsed,
      status,
    };
  });

  // Sort: exceeded first, then warning, then configured budgets, then highest spend
  const rank = (s: CategoryBudgetStatus['status']) =>
    s === 'exceeded' ? 0 : s === 'warning' ? 1 : s === 'ok' ? 2 : 3;

  statuses.sort((a, b) => {
    const r = rank(a.status) - rank(b.status);
    if (r !== 0) return r;
    if (a.status === 'exceeded' && b.status === 'exceeded') {
      return b.excess - a.excess;
    }
    return b.spent - a.spent;
  });

  const budgetedStatuses = statuses.filter((s) => s.limit !== null);
  const exceededCategories = budgetedStatuses.filter((s) => s.status === 'exceeded');
  const nearLimitCategories = budgetedStatuses.filter((s) => s.status === 'warning');

  return {
    monthKey,
    monthLabel,
    statuses,
    budgetedStatuses,
    exceededCategories,
    nearLimitCategories,
  };
}

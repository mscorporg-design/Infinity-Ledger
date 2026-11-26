import type {
  ComputedLedgerRow,
  LedgerEntry,
  LedgerSearchFilters,
  NumberFormatMode,
} from '../types/ledger';
import { inferExpenseCategory } from './categoryBudgets';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Formats ISO date (YYYY-MM-DD) as "21-Oct-26" or "3-Nov-26" (matching statement picture).
 */
export function formatStatementDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = yStr.slice(-2);
  const monthIdx = Number(mStr) - 1;
  const day = Number(dStr);
  const month = SHORT_MONTHS[monthIdx] ?? mStr;
  return `${day}-${month}-${year}`;
}

/**
 * Formats ISO date (YYYY-MM-DD) as "21-October-2026" (matching top-right header in picture).
 */
export function formatHeaderDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '—';
  const [yStr, mStr, dStr] = isoDate.split('-');
  const monthIdx = Number(mStr) - 1;
  const day = Number(dStr);
  const month = FULL_MONTHS[monthIdx] ?? mStr;
  return `${day}-${month}-${yStr}`;
}

export function parseAmount(raw: string | number | undefined | null): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (!raw) return 0;
  let cleaned = String(raw)
    .replace(/\b(?:rs|pkr|inr|usd)\b\.?/gi, '')
    .replace(/[$₹€£]/g, '')
    .replace(/\/[-=]/g, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned || cleaned === '-') return 0;
  if (/^\([^()]+\)$/.test(cleaned)) {
    cleaned = `-${cleaned.slice(1, -1)}`;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round((value + Number.EPSILON) * 10000) / 10000;
  return Math.abs(rounded) < 0.00001 ? 0 : rounded;
}

/**
 * Formats numbers using accounting style:
 * - Commas: 2,587,000
 * - Negatives in parentheses when useParentheses=true: (500,000)
 * - Zero as "-" when zeroAsDash=true
 */
export function formatAccountingNumber(
  value: number,
  mode: NumberFormatMode = 'auto',
  options?: {
    useParentheses?: boolean;
    zeroAsDash?: boolean;
  }
): string {
  const { useParentheses = true, zeroAsDash = false } = options ?? {};
  const rounded = Math.abs(value) < 0.00001 ? 0 : value;

  if (rounded === 0) {
    return zeroAsDash ? '-' : '0';
  }

  const abs = Math.abs(rounded);
  let minFrac = 0;
  let maxFrac = 0;

  if (mode === 'decimals') {
    minFrac = 2;
    maxFrac = 2;
  } else if (mode === 'auto') {
    const hasFraction = Math.abs(abs - Math.round(abs)) > 0.001;
    minFrac = hasFraction ? 2 : 0;
    maxFrac = hasFraction ? 2 : 0;
  }

  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac,
  });

  if (rounded < 0) {
    return useParentheses ? `(${formatted})` : `-${formatted}`;
  }
  return formatted;
}

export function sortEntriesChronologically(entries: LedgerEntry[]): LedgerEntry[] {
  return [...entries].sort((a, b) => {
    const da = a.date || '9999-99-99';
    const db = b.date || '9999-99-99';
    const dateCmp = da.localeCompare(db);
    if (dateCmp !== 0) return dateCmp;
    const orderA = a.order ?? 0;
    const orderB = b.order ?? 0;
    if (orderA !== orderB) return orderA - orderB;
    return a.id.localeCompare(b.id);
  });
}

export function createEmptyLedgerFilters(): LedgerSearchFilters {
  return {
    query: '',
    dateFrom: '',
    dateTo: '',
    category: '',
    minAmount: '',
    maxAmount: '',
  };
}

export function countActiveLedgerFilters(filters: LedgerSearchFilters): number {
  let count = 0;
  if (filters.query.trim()) count += 1;
  if (filters.dateFrom || filters.dateTo) count += 1;
  if (filters.category.trim()) count += 1;
  if (filters.minAmount.trim() || filters.maxAmount.trim()) count += 1;
  return count;
}

export function computeLedgerStatement(params: {
  entries: LedgerEntry[];
  fromDate: string;
  toDate: string;
  openingBalance: number;
  showOpeningRow: boolean;
  searchQuery?: string;
  searchFilters?: LedgerSearchFilters;
  autoSortByDate?: boolean;
}): {
  rows: ComputedLedgerRow[];
  unfilteredRowCount: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  priorEntriesNet: number;
  priorEntriesCount: number;
} {
  const {
    entries,
    fromDate,
    toDate,
    openingBalance,
    showOpeningRow,
    searchQuery = '',
    searchFilters,
    autoSortByDate = true,
  } = params;

  const sorted = autoSortByDate ? sortEntriesChronologically(entries) : [...entries];

  let priorEntriesNet = 0;
  let priorEntriesCount = 0;

  const inDateRange = sorted.filter((entry) => {
    if (fromDate && entry.date && entry.date < fromDate) {
      priorEntriesNet = roundCurrency(
        priorEntriesNet + parseAmount(entry.debit) - parseAmount(entry.credit)
      );
      priorEntriesCount += 1;
      return false;
    }
    if (toDate && entry.date && entry.date > toDate) {
      return false;
    }
    return true;
  });

  const safeOpening = roundCurrency(openingBalance);
  let runningBalance = safeOpening;

  const computedAll: ComputedLedgerRow[] = inDateRange.map((entry, idx) => {
    const debitNum = roundCurrency(parseAmount(entry.debit));
    const creditNum = roundCurrency(parseAmount(entry.credit));
    runningBalance = roundCurrency(runningBalance + debitNum - creditNum);

    return {
      entry,
      serialNo: showOpeningRow ? idx + 2 : idx + 1,
      debitNum,
      creditNum,
      runningBalance,
    };
  });

  const effectiveFilters: LedgerSearchFilters = searchFilters ?? {
    query: searchQuery,
    dateFrom: '',
    dateTo: '',
    category: '',
    minAmount: '',
    maxAmount: '',
  };

  const q = effectiveFilters.query.trim().toLowerCase();
  const filterFrom = effectiveFilters.dateFrom.trim();
  const filterTo = effectiveFilters.dateTo.trim();
  const filterCategory = effectiveFilters.category.trim().toLowerCase();

  const rawMin = effectiveFilters.minAmount.trim();
  const parsedMin = rawMin !== '' ? Number(rawMin) : null;
  const minVal = parsedMin !== null && Number.isFinite(parsedMin) ? parsedMin : null;

  const rawMax = effectiveFilters.maxAmount.trim();
  const parsedMax = rawMax !== '' ? Number(rawMax) : null;
  const maxVal = parsedMax !== null && Number.isFinite(parsedMax) ? parsedMax : null;

  const hasAnyFilter =
    Boolean(q) ||
    Boolean(filterFrom) ||
    Boolean(filterTo) ||
    Boolean(filterCategory) ||
    minVal !== null ||
    maxVal !== null;

  const rows = hasAnyFilter
    ? computedAll.filter(({ entry, debitNum, creditNum }) => {
        if (filterFrom && (!entry.date || entry.date < filterFrom)) {
          return false;
        }
        if (filterTo && (!entry.date || entry.date > filterTo)) {
          return false;
        }

        const resolvedCategory = inferExpenseCategory(
          entry.narration,
          entry.expenseCategory
        );

        if (filterCategory && resolvedCategory.toLowerCase() !== filterCategory) {
          return false;
        }

        if (minVal !== null || maxVal !== null) {
          const txAmount = Math.max(debitNum, creditNum);
          if (txAmount <= 0) return false;
          if (minVal !== null && txAmount <= minVal) return false;
          if (maxVal !== null && txAmount >= maxVal) return false;
        }

        if (q) {
          const matchesText =
            entry.narration.toLowerCase().includes(q) ||
            entry.invNo.toLowerCase().includes(q) ||
            entry.remark.toLowerCase().includes(q) ||
            (entry.bankCode ?? '').toLowerCase().includes(q) ||
            (entry.branchDetail ?? '').toLowerCase().includes(q) ||
            resolvedCategory.toLowerCase().includes(q) ||
            formatStatementDate(entry.date).toLowerCase().includes(q) ||
            entry.date.toLowerCase().includes(q) ||
            entry.debit.toLowerCase().includes(q) ||
            entry.credit.toLowerCase().includes(q);
          if (!matchesText) return false;
        }

        return true;
      })
    : computedAll;

  const activeEntriesDebit = rows.reduce(
    (sum, row) => roundCurrency(sum + row.debitNum),
    0
  );
  const activeEntriesCredit = rows.reduce(
    (sum, row) => roundCurrency(sum + row.creditNum),
    0
  );

  const openingDebit = showOpeningRow && safeOpening > 0 ? safeOpening : 0;
  const openingCredit =
    showOpeningRow && safeOpening < 0 ? Math.abs(safeOpening) : 0;

  const totalDebit = roundCurrency(openingDebit + activeEntriesDebit);
  const totalCredit = roundCurrency(openingCredit + activeEntriesCredit);
  const closingBalance = roundCurrency(
    safeOpening + activeEntriesDebit - activeEntriesCredit
  );

  return {
    rows,
    unfilteredRowCount: computedAll.length,
    totalDebit,
    totalCredit,
    closingBalance,
    priorEntriesNet,
    priorEntriesCount,
  };
}

export function exportLedgerToCsv(params: {
  company: string;
  fromDate: string;
  toDate: string;
  openingBalance: number;
  openingRemark: string;
  showOpeningRow: boolean;
  rows: ComputedLedgerRow[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
}): void {
  const {
    company,
    fromDate,
    toDate,
    openingBalance,
    openingRemark,
    showOpeningRow,
    rows,
    totalDebit,
    totalCredit,
    closingBalance,
  } = params;

  const lines: string[][] = [
    [company],
    [`Period: ${formatHeaderDate(fromDate)} To ${formatHeaderDate(toDate)}`],
    [],
    ['S.No#', 'Date', 'Inv No#', 'Narration', 'DEBIT (Rs.)', 'CREDIT (Rs.)', 'BALANCE (Rs.)', 'REMARK'],
  ];

  if (showOpeningRow) {
    lines.push([
      '1',
      formatStatementDate(fromDate),
      '',
      'OPENING BALANCE',
      openingBalance > 0 ? String(openingBalance) : '-',
      openingBalance < 0 ? String(Math.abs(openingBalance)) : '',
      openingBalance === 0 ? '-' : String(openingBalance),
      openingRemark,
    ]);
  }

  for (const r of rows) {
    lines.push([
      String(r.serialNo),
      formatStatementDate(r.entry.date),
      r.entry.invNo,
      r.entry.narration,
      r.debitNum ? String(r.debitNum) : '',
      r.creditNum ? String(r.creditNum) : '',
      String(r.runningBalance),
      r.entry.remark.replace(/\n/g, ' | '),
    ]);
  }

  lines.push([
    '',
    '',
    '',
    'TOTAL',
    String(totalDebit),
    String(totalCredit),
    String(closingBalance),
    '',
  ]);

  const csv = lines
    .map((row) =>
      row
        .map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`)
        .join(',')
    )
    .join('\r\n');

  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${company.replace(/[^a-z0-9]+/gi, '_')}_Ledger_${fromDate || 'all'}_${toDate || 'all'}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

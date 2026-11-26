import type { LedgerEntry, RecurringFrequency, RecurringRule } from '../types/ledger';

function parseIsoParts(iso: string): { year: number; month: number; day: number } | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return { year, month, day };
}

function formatUtcParts(d: Date): string {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function advanceRecurringDate(
  isoDate: string,
  frequency: RecurringFrequency,
  anchorDay?: number
): string {
  const parts = parseIsoParts(isoDate);
  if (!parts) return isoDate;

  if (frequency === 'daily') {
    const d = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
    return formatUtcParts(d);
  }

  if (frequency === 'weekly') {
    const d = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 7));
    return formatUtcParts(d);
  }

  // Monthly: move to next month, preserving anchor day when possible
  const targetDay = anchorDay ?? parts.day;
  const nextMonthIndex = parts.month; // 0-indexed month + 1
  const lastDayOfTargetMonth = new Date(
    Date.UTC(parts.year, nextMonthIndex + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(targetDay, lastDayOfTargetMonth);
  const d = new Date(Date.UTC(parts.year, nextMonthIndex, clampedDay));
  return formatUtcParts(d);
}

export function collectDueOccurrences(
  rule: RecurringRule,
  todayIso: string,
  maxBatch = 60
): { runDates: string[]; nextRunDate: string } {
  if (!rule.active || !rule.nextRunDate || !/^\d{4}-\d{2}-\d{2}$/.test(rule.nextRunDate)) {
    return { runDates: [], nextRunDate: rule.nextRunDate };
  }

  const anchorParts = parseIsoParts(rule.startDate);
  const anchorDay = anchorParts?.day;
  const runDates: string[] = [];
  let cursor = rule.nextRunDate;

  while (
    cursor <= todayIso &&
    (!rule.endDate || cursor <= rule.endDate) &&
    runDates.length < maxBatch
  ) {
    runDates.push(cursor);
    cursor = advanceRecurringDate(cursor, rule.frequency, anchorDay);
  }

  return { runDates, nextRunDate: cursor };
}

export function buildRecurringLedgerEntry(
  rule: RecurringRule,
  runDate: string,
  sequenceNumber: number
): Omit<LedgerEntry, 'order'> {
  const safeInv = rule.invPrefix?.trim()
    ? `${rule.invPrefix.trim()}-${String(sequenceNumber).padStart(2, '0')}`
    : '';
  const freqLabel =
    rule.frequency === 'daily'
      ? 'Daily'
      : rule.frequency === 'weekly'
        ? 'Weekly'
        : 'Monthly';

  const baseRemark = rule.remark?.trim() || '';
  const remarkWithTag = baseRemark.includes('Auto-Recurring')
    ? baseRemark
    : [baseRemark, `Auto-Recurring (${freqLabel})`].filter(Boolean).join('\n');

  return {
    id: `rec-${rule.id}-${runDate}`,
    date: runDate,
    invNo: safeInv,
    narration: rule.narration.trim(),
    debit: rule.kind === 'debit' ? rule.amount.trim() : '',
    credit: rule.kind === 'credit' ? rule.amount.trim() : '',
    remark: remarkWithTag,
    bankCode: rule.bankCode || undefined,
    branchDetail: rule.branchDetail || undefined,
    expenseCategory: rule.expenseCategory || undefined,
  };
}

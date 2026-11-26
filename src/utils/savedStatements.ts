import type {
  ComputedLedgerRow,
  LedgerDocument,
  SavedStatement,
} from '../types/ledger';
import { formatStatementDate } from './ledgerFormat';

export const SAVED_STATEMENTS_STORAGE_KEY = 'lalaLockSavedStatements.v1';

export function loadSavedStatements(): SavedStatement[] {
  try {
    const raw = localStorage.getItem(SAVED_STATEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedStatement =>
        Boolean(
          item &&
            typeof item.id === 'string' &&
            typeof item.title === 'string' &&
            typeof item.company === 'string' &&
            Array.isArray(item.entries)
        )
    );
  } catch {
    return [];
  }
}

export function persistSavedStatements(statements: SavedStatement[]): boolean {
  try {
    localStorage.setItem(
      SAVED_STATEMENTS_STORAGE_KEY,
      JSON.stringify(statements)
    );
    return true;
  } catch {
    return false;
  }
}

export function buildDefaultStatementTitle(ledger: LedgerDocument): string {
  const name = ledger.company.trim() || 'Untitled Ledger';
  if (ledger.fromDate && ledger.toDate) {
    return `${name} (${formatStatementDate(ledger.fromDate)} to ${formatStatementDate(ledger.toDate)})`;
  }
  if (ledger.fromDate) {
    return `${name} (From ${formatStatementDate(ledger.fromDate)})`;
  }
  if (ledger.toDate) {
    return `${name} (Up to ${formatStatementDate(ledger.toDate)})`;
  }
  return `${name} Statement`;
}

export function createSavedStatement(params: {
  title: string;
  ledger: LedgerDocument;
  rows: ComputedLedgerRow[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
}): SavedStatement {
  const { title, ledger, rows, totalDebit, totalCredit, closingBalance } = params;
  const cleanTitle = title.trim() || buildDefaultStatementTitle(ledger);

  return {
    id: `stmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    savedAt: Date.now(),
    sourceLedgerId: ledger.id,
    company: ledger.company,
    fromDate: ledger.fromDate,
    toDate: ledger.toDate,
    openingBalance: ledger.openingBalance,
    openingRemark: ledger.openingRemark,
    showOpeningRow: ledger.showOpeningRow,
    showSpacerRow: ledger.showSpacerRow,
    numberFormat: ledger.numberFormat,
    entries: rows.map((row, idx) => ({
      ...row.entry,
      order: idx + 1,
    })),
    totalDebit,
    totalCredit,
    closingBalance,
  };
}

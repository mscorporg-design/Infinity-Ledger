import type { LedgerEntry } from '../types/ledger';
import { parseAmount, sortEntriesChronologically } from './ledgerFormat';

const MONTH_LOOKUP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export interface ParsedCsvLedgerResult {
  entries: LedgerEntry[];
  company?: string;
  openingBalance?: number;
  openingRemark?: string;
  skippedRows: number;
  invalidDatesCount: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function expandTwoDigitYear(yy: number): number {
  return yy >= 80 ? 1900 + yy : 2000 + yy;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function toIsoDate(year: number, month: number, day: number): string {
  return isValidCalendarDate(year, month, day)
    ? `${year}-${pad2(month)}-${pad2(day)}`
    : '';
}

/**
 * Normalizes common CSV / accounting statement / Excel date formats into ISO YYYY-MM-DD.
 * Supports:
 * - YYYY-MM-DD / YYYY/MM/DD
 * - DD-MMM-YY / DD-MMM-YYYY / D-MMMM-YYYY (e.g. "21-Oct-26", "3-Nov-2026")
 * - MMM DD, YYYY (e.g. "Oct 21, 2026")
 * - DD/MM/YYYY, DD-MM-YYYY, DD/MM/YY, MM/DD/YYYY (defaults to day-first when ambiguous)
 * - Excel serial date numbers (e.g. 46317)
 */
export function normalizeCsvDateToIso(raw: string, dayFirst = true): string {
  const trimmed = raw.replace(/\uFEFF/g, '').trim();
  if (!trimmed || trimmed === '-' || trimmed === '—') return '';

  // Strip optional trailing time component (e.g. "2026-11-04 10:30:00" or "2026-11-04T00:00:00Z")
  const datePart = trimmed.split(/[T\s]+(?=\d{1,2}:\d{2})/)[0].trim();

  // 1. YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
  const isoMatch = datePart.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    return toIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // 2. DD-MMM-YY / DD-MMM-YYYY / D MMM YYYY (e.g. 21-Oct-26, 3-Nov-2026)
  const dayMonthNameMatch = datePart.match(
    /^(\d{1,2})[-/\s]+([A-Za-z]+)[-/\s,]+(\d{2,4})$/
  );
  if (dayMonthNameMatch) {
    const day = Number(dayMonthNameMatch[1]);
    const month = MONTH_LOOKUP[dayMonthNameMatch[2].toLowerCase()];
    const rawYear = Number(dayMonthNameMatch[3]);
    const year = dayMonthNameMatch[3].length === 2 ? expandTwoDigitYear(rawYear) : rawYear;
    if (month) {
      return toIsoDate(year, month, day);
    }
  }

  // 3. MMM DD, YYYY / MMMM D YYYY (e.g. Oct 21, 2026)
  const monthNameDayMatch = datePart.match(
    /^([A-Za-z]+)[-/\s]+(\d{1,2})(?:,|\s)+(\d{2,4})$/
  );
  if (monthNameDayMatch) {
    const month = MONTH_LOOKUP[monthNameDayMatch[1].toLowerCase()];
    const day = Number(monthNameDayMatch[2]);
    const rawYear = Number(monthNameDayMatch[3]);
    const year = monthNameDayMatch[3].length === 2 ? expandTwoDigitYear(rawYear) : rawYear;
    if (month) {
      return toIsoDate(year, month, day);
    }
  }

  // 4. Numeric DD/MM/YYYY, DD-MM-YYYY, MM/DD/YYYY, DD/MM/YY
  const dmyMatch = datePart.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const rawYear = Number(dmyMatch[3]);
    const year = dmyMatch[3].length === 2 ? expandTwoDigitYear(rawYear) : rawYear;

    let day: number;
    let month: number;
    if (first > 12) {
      day = first;
      month = second;
    } else if (second > 12) {
      month = first;
      day = second;
    } else if (dayFirst) {
      day = first;
      month = second;
    } else {
      month = first;
      day = second;
    }
    return toIsoDate(year, month, day);
  }

  // 5. Excel serial date number (approx 1954–2146)
  if (/^\d{5}(?:\.\d+)?$/.test(datePart)) {
    const serial = Math.floor(Number(datePart));
    if (serial >= 20000 && serial <= 90000) {
      const excelEpochMs = Date.UTC(1899, 11, 30);
      const d = new Date(excelEpochMs + serial * 86400000);
      return toIsoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
  }

  // 6. Fallback native parser for other unambiguous locale strings
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    if (y >= 1900 && y <= 2100) {
      return toIsoDate(y, parsed.getMonth() + 1, parsed.getDate());
    }
  }

  return '';
}

function detectDelimiter(text: string): ',' | ';' | '\t' {
  const sampleLines = text.split(/\r\n|\n|\r/).slice(0, 6);
  const counts = { ',': 0, ';': 0, '\t': 0 };

  for (const line of sampleLines) {
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (!inQuotes && (ch === ',' || ch === ';' || ch === '\t')) {
        counts[ch] += 1;
      }
    }
  }

  if (counts['\t'] > counts[','] && counts['\t'] > counts[';']) return '\t';
  if (counts[';'] > counts[',']) return ';';
  return ',';
}

/**
 * RFC 4180 CSV parser handling quoted commas, escaped quotes (""), and multi-line cells.
 */
function parseCsvRows(rawText: string): string[][] {
  const clean = rawText.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(clean);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((value) => value.trim() !== ''));
}

function normalizeHeaderName(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function sanitizeAmountCell(raw: string | undefined): string {
  if (!raw) return '';
  let cleaned = raw.trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') return '';

  // Remove currency tokens like Rs., PKR, USD, $
  cleaned = cleaned.replace(/^(?:rs\.?|pkr|usd|\$)\s*/i, '').replace(/,/g, '').trim();

  // Strip accounting parentheses when reading explicit Debit/Credit columns
  const parenMatch = cleaned.match(/^\((.+)\)$/);
  if (parenMatch) {
    cleaned = parenMatch[1].trim();
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num) || num === 0) return '';
  return String(Math.abs(num));
}

function parseSignedAmount(raw: string | undefined): number {
  if (!raw) return 0;
  let cleaned = raw.trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') return 0;
  cleaned = cleaned.replace(/^(?:rs\.?|pkr|usd|\$)\s*/i, '').replace(/,/g, '').trim();
  let negative = false;
  const parenMatch = cleaned.match(/^\((.+)\)$/);
  if (parenMatch) {
    negative = true;
    cleaned = parenMatch[1].trim();
  } else if (cleaned.startsWith('-')) {
    negative = true;
    cleaned = cleaned.slice(1).trim();
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return 0;
  return negative ? -Math.abs(num) : num;
}

interface ColumnMap {
  date: number;
  invNo: number;
  narration: number;
  debit: number;
  credit: number;
  amount: number;
  remark: number;
}

function findHeaderRow(rows: string[][]): {
  headerIdx: number;
  columns: ColumnMap;
} {
  const limit = Math.min(rows.length, 15);
  for (let idx = 0; idx < limit; idx++) {
    const normalized = rows[idx].map(normalizeHeaderName);
    const dateIdx = normalized.findIndex((h) => h === 'date' || h === 'txndate' || h === 'entrydate');
    const narrationIdx = normalized.findIndex(
      (h) =>
        h === 'narration' ||
        h === 'description' ||
        h === 'particulars' ||
        h === 'details' ||
        h === 'memo' ||
        h === 'title'
    );
    const debitIdx = normalized.findIndex((h) => h.startsWith('debit') || h === 'dr');
    const creditIdx = normalized.findIndex((h) => h.startsWith('credit') || h === 'cr');
    const amountIdx = normalized.findIndex((h) => h === 'amount' || h === 'value');
    const invIdx = normalized.findIndex(
      (h) => h.includes('inv') || h === 'invoice' || h === 'ref' || h === 'voucher'
    );
    const remarkIdx = normalized.findIndex(
      (h) => h.startsWith('remark') || h.startsWith('note') || h === 'bank'
    );

    if (
      dateIdx !== -1 &&
      (narrationIdx !== -1 || debitIdx !== -1 || creditIdx !== -1 || amountIdx !== -1)
    ) {
      return {
        headerIdx: idx,
        columns: {
          date: dateIdx,
          invNo: invIdx,
          narration: narrationIdx,
          debit: debitIdx,
          credit: creditIdx,
          amount: amountIdx,
          remark: remarkIdx,
        },
      };
    }
  }

  // Fallback for headerless CSV files:
  // If 7+ columns -> assume [S.No, Date, InvNo, Narration, Debit, Credit, Balance, Remark]
  // Otherwise -> assume [Date, Narration, Debit, Credit, Remark]
  const width = rows[0]?.length ?? 0;
  if (width >= 7) {
    return {
      headerIdx: -1,
      columns: {
        date: 1,
        invNo: 2,
        narration: 3,
        debit: 4,
        credit: 5,
        amount: -1,
        remark: 7,
      },
    };
  }
  return {
    headerIdx: -1,
    columns: {
      date: 0,
      invNo: -1,
      narration: 1,
      debit: 2,
      credit: 3,
      amount: -1,
      remark: 4,
    },
  };
}

/**
 * Parses an uploaded CSV string into normalized LedgerEntry items ready to populate a ledger.
 * Handles CSV files exported by this app (including title/period headers, OPENING BALANCE, and TOTAL rows)
 * as well as generic accounting CSVs.
 */
export function parseLedgerCsv(
  rawText: string,
  options?: { dayFirst?: boolean }
): ParsedCsvLedgerResult {
  const dayFirst = options?.dayFirst ?? true;
  const rows = parseCsvRows(rawText);
  if (rows.length === 0) {
    throw new Error('The uploaded CSV file is empty.');
  }

  const { headerIdx, columns } = findHeaderRow(rows);

  // Extract company name if exported by Lala Lock Ledger (row 0 has single non-empty cell before header)
  let company: string | undefined;
  if (headerIdx > 0) {
    const firstRowCells = rows[0].filter((c) => c.trim() !== '');
    if (
      firstRowCells.length === 1 &&
      !/^period:/i.test(firstRowCells[0]) &&
      !normalizeCsvDateToIso(firstRowCells[0], dayFirst)
    ) {
      company = firstRowCells[0];
    }
  }

  const dataRows = headerIdx >= 0 ? rows.slice(headerIdx + 1) : rows;
  const entries: LedgerEntry[] = [];
  let openingBalance: number | undefined;
  let openingRemark: string | undefined;
  let skippedRows = 0;
  let invalidDatesCount = 0;
  const stamp = Date.now();

  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i];
    const rawDate = columns.date >= 0 ? (r[columns.date] ?? '') : '';
    const invNo = columns.invNo >= 0 ? (r[columns.invNo] ?? '').trim() : '';
    const narration = columns.narration >= 0 ? (r[columns.narration] ?? '').trim() : '';
    const rawRemark = columns.remark >= 0 ? (r[columns.remark] ?? '').trim() : '';
    const remark = rawRemark.replace(/\s*\|\s*/g, '\n');

    const upperNarration = narration.toUpperCase();

    // Skip TOTAL / CLOSING summary rows
    if (
      upperNarration === 'TOTAL' ||
      upperNarration === 'GRAND TOTAL' ||
      upperNarration === 'CLOSING BALANCE'
    ) {
      skippedRows += 1;
      continue;
    }

    // Capture OPENING BALANCE row separately instead of duplicating it as a transaction row
    if (upperNarration === 'OPENING BALANCE') {
      const openDebit = columns.debit >= 0 ? parseAmount(r[columns.debit]) : 0;
      const openCredit = columns.credit >= 0 ? parseAmount(r[columns.credit]) : 0;
      openingBalance = openDebit > 0 ? openDebit : openCredit > 0 ? -openCredit : 0;
      if (remark) openingRemark = remark;
      skippedRows += 1;
      continue;
    }

    let debit = columns.debit >= 0 ? sanitizeAmountCell(r[columns.debit]) : '';
    let credit = columns.credit >= 0 ? sanitizeAmountCell(r[columns.credit]) : '';

    if (!debit && !credit && columns.amount >= 0) {
      const signed = parseSignedAmount(r[columns.amount]);
      if (signed > 0) debit = String(signed);
      else if (signed < 0) credit = String(Math.abs(signed));
    }

    const isoDate = normalizeCsvDateToIso(rawDate, dayFirst);
    if (rawDate.trim() && !isoDate) {
      invalidDatesCount += 1;
    }

    // Skip rows that have neither a valid date, narration, debit, credit, nor remark
    if (!isoDate && !narration && !debit && !credit && !remark) {
      skippedRows += 1;
      continue;
    }

    entries.push({
      id: `csv-${stamp}-${entries.length + 1}`,
      date: isoDate,
      invNo,
      narration,
      debit,
      credit,
      remark,
      order: entries.length + 1,
    });
  }

  if (entries.length === 0) {
    throw new Error(
      'No valid transaction rows found. Check that your CSV includes Date, Narration, Debit, or Credit columns.'
    );
  }

  return {
    entries: sortEntriesChronologically(entries).map((entry, idx) => ({
      ...entry,
      order: idx + 1,
    })),
    company,
    openingBalance,
    openingRemark,
    skippedRows,
    invalidDatesCount,
  };
}

import type { LedgerDocument, LedgerState, MultiLedgerStore } from '../types/ledger';

export const MULTI_STORAGE_KEY = 'lalaLockLedgers.v3';
export const STORAGE_KEY = 'lalaLockLedger.v2';
const LEGACY_STORAGE_KEY = 'dateWiseLedger.v1';

export const LALA_LOCK_OWNER_EMAIL = 'lalalocksmcpvtltd@gmail.com';
export const LALA_LOCK_COMPANY_NAME = 'LALA LOCK (SMC-PRIVATE) LTD';
export const DEFAULT_SAMPLE_COMPANY = 'MY TRADING CO. (PVT) LTD';

function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function monthStartIso(): string {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  return new Date(first.getTime() - first.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function normalizeBrandPlaceholder(company: string): string {
  const trimmed = company.trim();
  if (!trimmed) return DEFAULT_SAMPLE_COMPANY;
  if (/^lala\s*lock\s*(\(smc-private\)\s*ltd)?$/i.test(trimmed)) {
    return DEFAULT_SAMPLE_COMPANY;
  }
  return company;
}

export function createEmptyPreAuthStore(): MultiLedgerStore {
  return {
    activeLedgerId: 'ledger-preauth-empty',
    ledgers: [
      {
        id: 'ledger-preauth-empty',
        updatedAt: 0,
        company: '',
        fromDate: '',
        toDate: '',
        openingBalance: 0,
        openingRemark: '',
        showOpeningRow: true,
        showSpacerRow: true,
        numberFormat: 'auto',
        entries: [],
      },
    ],
  };
}

export function createLalaLockLedgerDocument(): LedgerDocument {
  return {
    id: 'ledger-lala-lock',
    updatedAt: Date.now(),
    company: LALA_LOCK_COMPANY_NAME,
    fromDate: '2026-10-21',
    toDate: '2026-11-10',
    openingBalance: 0,
    openingRemark: '',
    showOpeningRow: true,
    showSpacerRow: true,
    numberFormat: 'auto',
    entries: [
      {
        id: 'row-1',
        date: '2026-10-21',
        invNo: '-',
        narration: 'PAYMENT TRANSFER IN BAHL',
        debit: '',
        credit: '500000',
        remark: 'BANK AL HABIB LTD\nCHEQUE NO (11913747)',
        order: 1,
      },
      {
        id: 'row-2',
        date: '2026-11-03',
        invNo: '-',
        narration: 'PAYMENT TRANSFER IN BAHL',
        debit: '',
        credit: '400000',
        remark: 'BANK AL HABIB LTD\nCHEQUE NO (11913747)',
        order: 2,
      },
      {
        id: 'row-3',
        date: '2026-11-04',
        invNo: '',
        narration: 'PAYMENT TRANSFER IN BAHL',
        debit: '',
        credit: '500000',
        remark: 'BANK AL HABIB LTD (HB- 7896085)\nCHEQUE NO (11913762)',
        order: 3,
      },
      {
        id: 'row-4',
        date: '2026-11-04',
        invNo: '',
        narration: 'SALES',
        debit: '2587000',
        credit: '',
        remark: '',
        order: 4,
      },
      {
        id: 'row-5',
        date: '2026-11-10',
        invNo: '',
        narration: 'SALES',
        debit: '2042138',
        credit: '',
        remark: '',
        order: 5,
      },
    ],
  };
}

export function createDefaultLedgerState(companyName = DEFAULT_SAMPLE_COMPANY): LedgerState {
  const doc = createLalaLockLedgerDocument();
  return {
    company: companyName,
    fromDate: doc.fromDate,
    toDate: doc.toDate,
    openingBalance: doc.openingBalance,
    openingRemark: doc.openingRemark,
    showOpeningRow: doc.showOpeningRow,
    showSpacerRow: doc.showSpacerRow,
    numberFormat: doc.numberFormat,
    entries: doc.entries,
  };
}

export function createBlankLedgerDocument(companyName?: string): LedgerDocument {
  const id = `ledger-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    updatedAt: Date.now(),
    company: companyName?.trim() || 'NEW ACCOUNT LEDGER',
    fromDate: monthStartIso(),
    toDate: todayIso(),
    openingBalance: 0,
    openingRemark: '',
    showOpeningRow: true,
    showSpacerRow: true,
    numberFormat: 'auto',
    entries: [],
  };
}

function replaceReceivedWithTransfer(state: LedgerState): LedgerState {
  return {
    ...state,
    entries: state.entries.map((entry) => ({
      ...entry,
      narration: entry.narration.replace(/\bRECEIVED\b/gi, 'TRANSFER'),
    })),
  };
}

function sanitizeLedgerDocument(raw: Partial<LedgerDocument>, fallbackId: string): LedgerDocument {
  const base = createDefaultLedgerState();
  return {
    ...base,
    ...raw,
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : fallbackId,
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
    company: typeof raw.company === 'string' ? normalizeBrandPlaceholder(raw.company) : base.company,
    fromDate: typeof raw.fromDate === 'string' ? raw.fromDate : '',
    toDate: typeof raw.toDate === 'string' ? raw.toDate : '',
    openingBalance:
      typeof raw.openingBalance === 'number' && Number.isFinite(raw.openingBalance)
        ? raw.openingBalance
        : Number(raw.openingBalance) || 0,
    openingRemark: typeof raw.openingRemark === 'string' ? raw.openingRemark : '',
    showOpeningRow: typeof raw.showOpeningRow === 'boolean' ? raw.showOpeningRow : true,
    showSpacerRow: typeof raw.showSpacerRow === 'boolean' ? raw.showSpacerRow : true,
    numberFormat:
      raw.numberFormat === 'whole' || raw.numberFormat === 'decimals' || raw.numberFormat === 'auto'
        ? raw.numberFormat
        : 'auto',
    entries: Array.isArray(raw.entries) ? raw.entries : [],
  };
}

export function loadMultiLedgerStore(): MultiLedgerStore {
  try {
    const multiRaw = localStorage.getItem(MULTI_STORAGE_KEY);
    if (multiRaw) {
      const parsed = JSON.parse(multiRaw) as Partial<MultiLedgerStore>;
      if (parsed && Array.isArray(parsed.ledgers) && parsed.ledgers.length > 0) {
        const sanitized = parsed.ledgers.map((l, idx) =>
          sanitizeLedgerDocument(l ?? {}, `ledger-${Date.now()}-${idx}`)
        );
        const activeExists = sanitized.some((l) => l.id === parsed.activeLedgerId);
        return {
          activeLedgerId: activeExists ? (parsed.activeLedgerId as string) : sanitized[0].id,
          ledgers: sanitized,
        };
      }
    }

    const v2Raw = localStorage.getItem(STORAGE_KEY);
    if (v2Raw) {
      const parsed = JSON.parse(v2Raw) as Partial<LedgerState>;
      if (parsed && Array.isArray(parsed.entries)) {
        const migrated = replaceReceivedWithTransfer({
          ...createDefaultLedgerState(),
          ...parsed,
        });
        const doc: LedgerDocument = {
          ...migrated,
          id: 'ledger-default',
          updatedAt: Date.now(),
        };
        return { activeLedgerId: doc.id, ledgers: [doc] };
      }
    }

    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        company?: string;
        opening?: number;
        entries?: Array<{
          id?: number | string;
          date?: string;
          narration?: string;
          debit?: string | number;
          credit?: string | number;
          remark?: string;
        }>;
      };
      if (legacy?.entries && legacy.entries.length > 0) {
        const dates = legacy.entries.map((e) => e.date).filter(Boolean) as string[];
        dates.sort();
        const migrated = replaceReceivedWithTransfer({
          ...createDefaultLedgerState(),
          company: normalizeBrandPlaceholder(legacy.company || DEFAULT_SAMPLE_COMPANY),
          openingBalance: Number(legacy.opening || 0),
          fromDate: dates[0] || '2026-10-21',
          toDate: dates[dates.length - 1] || '2026-11-10',
          entries: legacy.entries.map((e, idx) => ({
            id: String(e.id ?? `legacy-${idx}`),
            date: e.date || '',
            invNo: '',
            narration: e.narration || '',
            debit: e.debit ? String(e.debit) : '',
            credit: e.credit ? String(e.credit) : '',
            remark: e.remark || '',
            order: idx + 1,
          })),
        });
        const doc: LedgerDocument = {
          ...migrated,
          id: 'ledger-default',
          updatedAt: Date.now(),
        };
        return { activeLedgerId: doc.id, ledgers: [doc] };
      }
    }
  } catch {
    // Fallback to blank statement
  }

  const blankDoc = createBlankLedgerDocument('MY BUSINESS LEDGER');
  return {
    activeLedgerId: blankDoc.id,
    ledgers: [blankDoc],
  };
}

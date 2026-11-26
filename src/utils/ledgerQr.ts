import type { LedgerDocument, LedgerEntry, NumberFormatMode } from '../types/ledger';
import { createDefaultLedgerState } from '../data/defaultLedger';

export const MAX_QR_BYTES = 2300;

export interface QrSnapshotResult {
  json: string;
  byteLength: number;
  fitsInQr: boolean;
  compacted: boolean;
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function buildFullSnapshot(ledger: LedgerDocument): string {
  return JSON.stringify({
    app: 'Ledger',
    v: 1,
    ledger: {
      id: ledger.id,
      company: ledger.company,
      fromDate: ledger.fromDate,
      toDate: ledger.toDate,
      openingBalance: ledger.openingBalance,
      ...(ledger.openingRemark ? { openingRemark: ledger.openingRemark } : {}),
      showOpeningRow: ledger.showOpeningRow,
      numberFormat: ledger.numberFormat,
      entries: ledger.entries.map((e) => ({
        id: e.id,
        date: e.date,
        invNo: e.invNo,
        narration: e.narration,
        debit: e.debit,
        credit: e.credit,
        remark: e.remark,
        order: e.order,
      })),
    },
  });
}

function buildCompactSnapshot(ledger: LedgerDocument): string {
  return JSON.stringify({
    v: 1,
    ledger: {
      company: ledger.company,
      fromDate: ledger.fromDate,
      toDate: ledger.toDate,
      openingBalance: ledger.openingBalance,
      ...(ledger.openingRemark ? { openingRemark: ledger.openingRemark } : {}),
      showOpeningRow: ledger.showOpeningRow,
      numberFormat: ledger.numberFormat,
      entries: ledger.entries.map((e) => {
        const compact: Record<string, string | number> = {
          date: e.date,
          narration: e.narration,
        };
        if (e.invNo) compact.invNo = e.invNo;
        if (e.debit) compact.debit = e.debit;
        if (e.credit) compact.credit = e.credit;
        if (e.remark) compact.remark = e.remark;
        return compact;
      }),
    },
  });
}

export function createLedgerQrSnapshot(ledger: LedgerDocument): QrSnapshotResult {
  const fullJson = buildFullSnapshot(ledger);
  const fullBytes = utf8ByteLength(fullJson);
  if (fullBytes <= 1600) {
    return {
      json: fullJson,
      byteLength: fullBytes,
      fitsInQr: true,
      compacted: false,
    };
  }

  const compactJson = buildCompactSnapshot(ledger);
  const compactBytes = utf8ByteLength(compactJson);
  return {
    json: compactJson,
    byteLength: compactBytes,
    fitsInQr: compactBytes <= MAX_QR_BYTES,
    compacted: true,
  };
}

export function parseLedgerFromQrJson(rawText: string): LedgerDocument {
  const parsed = JSON.parse(rawText) as {
    ledger?: Partial<LedgerDocument>;
    ledgers?: Array<Partial<LedgerDocument>>;
    store?: { ledgers?: Array<Partial<LedgerDocument>> };
  } & Partial<LedgerDocument>;

  const candidate =
    parsed.ledger ??
    parsed.ledgers?.[0] ??
    parsed.store?.ledgers?.[0] ??
    (Array.isArray(parsed.entries) ? parsed : null);

  if (!candidate || !Array.isArray(candidate.entries)) {
    throw new Error('No valid ledger entries found in JSON.');
  }

  const defaults = createDefaultLedgerState();
  const validFormat: NumberFormatMode =
    candidate.numberFormat === 'whole' ||
    candidate.numberFormat === 'decimals' ||
    candidate.numberFormat === 'auto'
      ? candidate.numberFormat
      : defaults.numberFormat;

  const entries: LedgerEntry[] = candidate.entries.map((item, idx) => ({
    id:
      typeof item?.id === 'string' && item.id.trim() !== ''
        ? item.id
        : `qr-row-${Date.now()}-${idx + 1}`,
    date: String(item?.date ?? ''),
    invNo: String(item?.invNo ?? ''),
    narration: String(item?.narration ?? ''),
    debit: item?.debit != null ? String(item.debit) : '',
    credit: item?.credit != null ? String(item.credit) : '',
    remark: String(item?.remark ?? ''),
    order: typeof item?.order === 'number' ? item.order : idx + 1,
  }));

  return {
    id: `ledger-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    updatedAt: Date.now(),
    company:
      typeof candidate.company === 'string' && candidate.company.trim() !== ''
        ? candidate.company
        : 'SHARED LEDGER',
    fromDate: typeof candidate.fromDate === 'string' ? candidate.fromDate : '',
    toDate: typeof candidate.toDate === 'string' ? candidate.toDate : '',
    openingBalance:
      typeof candidate.openingBalance === 'number' && Number.isFinite(candidate.openingBalance)
        ? candidate.openingBalance
        : 0,
    openingRemark:
      typeof candidate.openingRemark === 'string' ? candidate.openingRemark : '',
    showOpeningRow:
      typeof candidate.showOpeningRow === 'boolean' ? candidate.showOpeningRow : true,
    showSpacerRow:
      typeof candidate.showSpacerRow === 'boolean' ? candidate.showSpacerRow : true,
    numberFormat: validFormat,
    entries,
  };
}

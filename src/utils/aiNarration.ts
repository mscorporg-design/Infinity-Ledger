import type { LedgerEntry } from '../types/ledger';
import { parseAmount } from './ledgerFormat';

export interface AiNarrationResponse {
  suggestedNarration: string;
  alternatives: string[];
  confidence: 'high' | 'medium' | 'low';
  reason: string;
}

export function suggestNarrationOffline(params: {
  targetEntry: LedgerEntry;
  historyEntries: LedgerEntry[];
}): AiNarrationResponse {
  const { targetEntry, historyEntries } = params;
  const hasDebit = parseAmount(targetEntry.debit) > 0;
  const hasCredit = parseAmount(targetEntry.credit) > 0;
  const hasInv = targetEntry.invNo.trim() !== '';
  const remarkLower = targetEntry.remark.trim().toLowerCase();

  const history = historyEntries.filter(
    (e) => e.id !== targetEntry.id && e.narration.trim() !== ''
  );

  const scores = new Map<string, number>();

  for (const item of history) {
    const narration = item.narration.trim();
    const itemDebit = parseAmount(item.debit) > 0;
    const itemCredit = parseAmount(item.credit) > 0;
    const itemInv = item.invNo.trim() !== '';
    const itemRemark = item.remark.trim().toLowerCase();

    let weight = 1;
    if (hasDebit && itemDebit) weight += 4;
    if (hasCredit && itemCredit) weight += 4;
    if (hasInv && itemInv) weight += 2;
    if (!hasInv && !itemInv) weight += 1;
    if (remarkLower && itemRemark) {
      const tokens = remarkLower.split(/\s+/).filter((t) => t.length >= 3);
      for (const tok of tokens) {
        if (itemRemark.includes(tok)) weight += 2;
      }
    }

    scores.set(narration, (scores.get(narration) ?? 0) + weight);
  }

  // Fallback accounting conventions if ledger has no matching history yet
  const defaults = hasCredit
    ? ['PAYMENT TRANSFER IN BAHL', 'BANK TRANSFER', 'CASH TRANSFER']
    : hasDebit
      ? ['SALES', 'CHEQUE RETURNED', 'CASH TRANSFER']
      : ['SALES', 'PAYMENT TRANSFER IN BAHL', 'BANK TRANSFER'];

  for (let i = 0; i < defaults.length; i++) {
    const label = defaults[i];
    if (!scores.has(label)) {
      scores.set(label, 0.5 - i * 0.1);
    }
  }

  const ranked = Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  const primary = ranked[0] || defaults[0];
  const alternatives = ranked.slice(1, 4);

  return {
    suggestedNarration: primary,
    alternatives,
    confidence: history.length > 0 ? 'medium' : 'low',
    reason: 'Offline mode: matched from saved ledger history',
  };
}

export async function fetchNarrationSuggestion(
  params: {
    company: string;
    targetEntry: LedgerEntry;
    historyEntries: LedgerEntry[];
  },
  signal?: AbortSignal
): Promise<AiNarrationResponse> {
  const { company, targetEntry, historyEntries } = params;

  const history = historyEntries
    .filter((e) => e.id !== targetEntry.id && e.narration.trim() !== '')
    .map((e) => ({
      date: e.date,
      invNo: e.invNo,
      narration: e.narration,
      debit: e.debit,
      credit: e.credit,
      remark: e.remark,
    }));

  const res = await fetch('/api/suggest-narration', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      company,
      entry: {
        date: targetEntry.date,
        invNo: targetEntry.invNo,
        debit: targetEntry.debit,
        credit: targetEntry.credit,
        remark: targetEntry.remark,
        partialNarration: targetEntry.narration,
      },
      history,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<AiNarrationResponse> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  return {
    suggestedNarration: String(data.suggestedNarration ?? '').trim(),
    alternatives: Array.isArray(data.alternatives) ? data.alternatives : [],
    confidence:
      data.confidence === 'high' ||
      data.confidence === 'medium' ||
      data.confidence === 'low'
        ? data.confidence
        : 'medium',
    reason: String(data.reason ?? '').trim(),
  };
}

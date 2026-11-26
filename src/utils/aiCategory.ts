import { EXPENSE_CATEGORIES } from '../data/currenciesAndTaxes';

export interface CategorySuggestionResponse {
  suggestedCategory: string;
  alternatives: string[];
  confidence: 'high' | 'medium' | 'low';
  reason: string;
  source: 'ai' | 'offline';
}

const KEYWORD_RULES: Array<{ category: string; pattern: RegExp; reason: string }> = [
  {
    category: 'Utilities',
    pattern: /\b(electric|electricity|wapda|lesco|k-electric|ke|iesco|gas|sui|water|internet|wifi|fiber|ptcl|nayatel|stormfiber|bill|utility|utilities|mobile|phone|recharge|topup)\b/i,
    reason: 'Matched utility / telecom bill keywords in narration.',
  },
  {
    category: 'Stationery',
    pattern: /\b(stationery|stationary|paper|ream|pen|pencil|marker|folder|file|binder|toner|ink|cartridge|printer|photocopy|printing|register|notebook|envelope|stapler|stamp)\b/i,
    reason: 'Matched office stationery & printing keywords in narration.',
  },
  {
    category: 'Food',
    pattern: /\b(food|lunch|dinner|breakfast|tea|chai|coffee|snack|snacks|refreshment|refreshments|meal|meals|catering|restaurant|cafe|bakery|water bottle|biryani|pizza|hotel)\b/i,
    reason: 'Matched food & refreshment keywords in narration.',
  },
  {
    category: 'Transport & Logistics',
    pattern: /\b(fuel|petrol|diesel|cng|uber|careem|indrive|rickshaw|taxi|freight|cargo|courier|tcs|leopards|delivery|shipping|toll|truck|van|fare|travel)\b/i,
    reason: 'Matched transport, fuel, or delivery keywords in narration.',
  },
  {
    category: 'Rent & Facility',
    pattern: /\b(rent|lease|landlord|godown|warehouse|shop rent|office rent|maintenance|repair|plumber|electrician|cleaning|janitorial|security)\b/i,
    reason: 'Matched rent or facility maintenance keywords in narration.',
  },
  {
    category: 'Salaries & Wages',
    pattern: /\b(salary|salaries|wage|wages|payroll|staff|employee|bonus|overtime|advance salary|labor|labour)\b/i,
    reason: 'Matched staff salary or wage keywords in narration.',
  },
  {
    category: 'Bank & Transfer Fees',
    pattern: /\b(bank|fee|charges|commission|ibft|cheque|checkbook|sms alert|annual fee|swift|wire|pos|merchant fee|atm)\b/i,
    reason: 'Matched banking fee or transfer keywords in narration.',
  },
  {
    category: 'Tax & Government',
    pattern: /\b(tax|gst|vat|fbr|withholding|wht|income tax|sales tax|challan|excise|stamp duty|license|registration|govt)\b/i,
    reason: 'Matched tax or government fee keywords in narration.',
  },
  {
    category: 'Marketing & Sales',
    pattern: /\b(ad|ads|advertising|marketing|facebook|meta|google ads|instagram|banner|flex|brochure|flyer|promo|promotion|commission)\b/i,
    reason: 'Matched marketing or promotion keywords in narration.',
  },
  {
    category: 'Supplies & Inventory',
    pattern: /\b(stock|inventory|purchase|raw material|goods|hardware|lock|packaging|carton|box|tape|bubble wrap|wholesale|supplier)\b/i,
    reason: 'Matched inventory or business supplies keywords in narration.',
  },
];

export function suggestCategoryOffline(
  narration: string,
  remark = ''
): CategorySuggestionResponse {
  const combined = `${narration} ${remark}`.trim();
  const matches: Array<{ category: string; reason: string }> = [];

  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(combined)) {
      matches.push({ category: rule.category, reason: rule.reason });
    }
  }

  if (matches.length > 0) {
    const primary = matches[0];
    const alternatives = Array.from(
      new Set([
        ...matches.slice(1).map((m) => m.category),
        ...EXPENSE_CATEGORIES.filter((c) => c !== primary.category),
      ])
    ).slice(0, 3);

    return {
      suggestedCategory: primary.category,
      alternatives,
      confidence: 'medium',
      reason: primary.reason,
      source: 'offline',
    };
  }

  return {
    suggestedCategory: 'Other Expense',
    alternatives: ['Utilities', 'Stationery', 'Food'],
    confidence: 'low',
    reason: 'No specific keyword matched; defaulted to Other Expense.',
    source: 'offline',
  };
}

export async function fetchCategorySuggestion(
  params: {
    narration: string;
    kind?: 'debit' | 'credit';
    remark?: string;
    amount?: number;
    categories?: string[];
  },
  signal?: AbortSignal
): Promise<CategorySuggestionResponse> {
  const narration = params.narration.trim();
  if (!narration) {
    return suggestCategoryOffline('', params.remark);
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return suggestCategoryOffline(narration, params.remark);
  }

  const res = await fetch('/api/suggest-category', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      narration,
      kind: params.kind,
      remark: params.remark,
      amount: params.amount,
      categories: params.categories ?? [...EXPENSE_CATEGORIES],
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<CategorySuggestionResponse> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Category suggestion failed (${res.status})`);
  }

  return {
    suggestedCategory: String(data.suggestedCategory ?? 'Other Expense').trim(),
    alternatives: Array.isArray(data.alternatives)
      ? data.alternatives.map((c) => String(c).trim()).filter(Boolean).slice(0, 3)
      : [],
    confidence:
      data.confidence === 'high' ||
      data.confidence === 'medium' ||
      data.confidence === 'low'
        ? data.confidence
        : 'medium',
    reason: String(data.reason ?? '').trim(),
    source: 'ai',
  };
}

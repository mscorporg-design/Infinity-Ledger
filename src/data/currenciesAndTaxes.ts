export interface CurrencyDefinition {
  code: string;
  symbol: string;
  name: string;
  country: string;
  defaultRateToBasePkr: number;
}

export const GLOBAL_CURRENCIES: CurrencyDefinition[] = [
  { code: 'PKR', symbol: 'Rs.', name: 'Pakistani Rupee', country: 'Pakistan', defaultRateToBasePkr: 1 },
  { code: 'USD', symbol: '$', name: 'US Dollar', country: 'United States', defaultRateToBasePkr: 278.5 },
  { code: 'EUR', symbol: '€', name: 'Euro', country: 'European Union', defaultRateToBasePkr: 301.2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', country: 'United Kingdom', defaultRateToBasePkr: 353.8 },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', country: 'United Arab Emirates', defaultRateToBasePkr: 75.8 },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', country: 'Saudi Arabia', defaultRateToBasePkr: 74.2 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', country: 'India', defaultRateToBasePkr: 3.31 },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', country: 'Canada', defaultRateToBasePkr: 201.4 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', country: 'Australia', defaultRateToBasePkr: 181.6 },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', country: 'China', defaultRateToBasePkr: 38.6 },
];

export interface TaxPreset {
  id: string;
  country: string;
  taxName: string;
  rate: number;
  description: string;
}

export const GLOBAL_TAX_PRESETS: TaxPreset[] = [
  { id: 'PK_GST', country: 'Pakistan', taxName: 'GST', rate: 18, description: 'Pakistan Standard General Sales Tax (18%)' },
  { id: 'AE_VAT', country: 'UAE', taxName: 'VAT', rate: 5, description: 'United Arab Emirates Standard VAT (5%)' },
  { id: 'SA_VAT', country: 'Saudi Arabia', taxName: 'VAT', rate: 15, description: 'Kingdom of Saudi Arabia ZATCA VAT (15%)' },
  { id: 'UK_VAT', country: 'United Kingdom', taxName: 'VAT', rate: 20, description: 'UK HMRC Standard VAT (20%)' },
  { id: 'IN_GST', country: 'India', taxName: 'GST', rate: 18, description: 'India Standard Goods & Services Tax (18%)' },
  { id: 'EU_VAT', country: 'European Union', taxName: 'VAT', rate: 21, description: 'EU Standard Value Added Tax (21%)' },
  { id: 'US_SALES', country: 'United States', taxName: 'Sales Tax', rate: 8.25, description: 'US State/Local Sales Tax Benchmark (8.25%)' },
  { id: 'ZERO', country: 'Tax-Exempt', taxName: 'Exempt', rate: 0, description: 'Zero-rated / Tax-Exempt Business' },
];

export const DEFAULT_EXCHANGE_RATES: Record<string, number> = Object.fromEntries(
  GLOBAL_CURRENCIES.map((c) => [c.code, c.defaultRateToBasePkr])
);

export function getCurrencySymbol(code?: string): string {
  if (!code) return 'Rs.';
  const found = GLOBAL_CURRENCIES.find((c) => c.code === code);
  return found?.symbol ?? code;
}

/**
 * Converts an amount from `fromCode` into `toCode` using rates defined relative to PKR.
 */
export function convertCurrencyAmount(
  amount: number,
  fromCode: string,
  toCode: string,
  rates: Record<string, number> = DEFAULT_EXCHANGE_RATES
): number {
  if (!Number.isFinite(amount) || amount === 0) return 0;
  if (!fromCode || !toCode || fromCode === toCode) return amount;
  const fromRate = rates[fromCode] ?? DEFAULT_EXCHANGE_RATES[fromCode] ?? 1;
  const toRate = rates[toCode] ?? DEFAULT_EXCHANGE_RATES[toCode] ?? 1;
  if (toRate <= 0) return amount;
  return (amount * fromRate) / toRate;
}

export const EXPENSE_CATEGORIES = [
  'Utilities',
  'Stationery',
  'Food',
  'Supplies & Inventory',
  'Rent & Facility',
  'Transport & Logistics',
  'Salaries & Wages',
  'Bank & Transfer Fees',
  'Tax & Government',
  'Marketing & Sales',
  'Other Expense',
] as const;

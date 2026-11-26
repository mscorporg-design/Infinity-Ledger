export type NumberFormatMode = 'auto' | 'whole' | 'decimals';

export type AppModuleId =
  | 'home'
  | 'ledger'
  | 'analytics'
  | 'invoices'
  | 'quotations'
  | 'purchaseOrders'
  | 'recurring'
  | 'cashbook'
  | 'expenses'
  | 'inventory'
  | 'reports'
  | 'reminders'
  | 'currency'
  | 'tax'
  | 'backup'
  | 'masterAdmin';

export interface LedgerEntry {
  id: string;
  date: string; // YYYY-MM-DD
  invNo: string;
  narration: string;
  debit: string; // raw numeric string or empty
  credit: string; // raw numeric string or empty
  remark: string;
  order?: number;
  bankCode?: string;
  branchDetail?: string;
  currency?: string;
  exchangeRate?: number;
  taxRate?: number;
  expenseCategory?: string;
  receiptImage?: string;
}

export interface LedgerState {
  company: string;
  fromDate: string;
  toDate: string;
  openingBalance: number;
  openingRemark: string;
  showOpeningRow: boolean;
  showSpacerRow: boolean;
  numberFormat: NumberFormatMode;
  entries: LedgerEntry[];
}

export interface LedgerDocument extends LedgerState {
  id: string;
  updatedAt: number;
}

export interface MultiLedgerStore {
  activeLedgerId: string;
  ledgers: LedgerDocument[];
}

export interface ComputedLedgerRow {
  entry: LedgerEntry;
  serialNo: number;
  debitNum: number;
  creditNum: number;
  runningBalance: number;
}

export type EditableColumnKey =
  | 'date'
  | 'invNo'
  | 'narration'
  | 'debit'
  | 'credit'
  | 'remark';

export interface ActiveCell {
  rowId: string; // 'opening' | entry.id
  col: EditableColumnKey;
}

export interface LedgerSearchFilters {
  query: string;
  dateFrom: string;
  dateTo: string;
  category: string;
  minAmount: string;
  maxAmount: string;
}

export interface NarrationSuggestion {
  rowId: string;
  serialNo?: number;
  suggestedNarration: string;
  alternatives: string[];
  confidence: 'high' | 'medium' | 'low';
  reason: string;
  autoApplied: boolean;
}

export interface SavedStatement {
  id: string;
  title: string;
  savedAt: number;
  sourceLedgerId: string;
  company: string;
  fromDate: string;
  toDate: string;
  openingBalance: number;
  openingRemark: string;
  showOpeningRow: boolean;
  showSpacerRow: boolean;
  numberFormat: NumberFormatMode;
  entries: LedgerEntry[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
}

export type BusinessRole = 'owner' | 'editor' | 'viewer';

export interface LocalBusinessWorkspace {
  id: string;
  name: string;
  operatorLabel: string;
  store: MultiLedgerStore;
  savedStatements: SavedStatement[];
  updatedAt: number;
}

export interface MultiBusinessLocalStore {
  activeBusinessId: string;
  businesses: LocalBusinessWorkspace[];
}

export interface BusinessWorkspaceSummary {
  id: string;
  name: string;
  operatorLabel: string;
  role: BusinessRole;
  isCloud: boolean;
  updatedAt: number;
}

export interface BusinessMember {
  uid: string;
  email: string;
  displayName: string;
  role: BusinessRole;
  addedBy: string;
  inviteId: string;
}

export interface BusinessInvite {
  id: string;
  businessId: string;
  businessName: string;
  toEmail: string;
  role: 'editor' | 'viewer';
  status: 'pending' | 'accepted' | 'declined';
  invitedBy: string;
  invitedByName: string;
}

export interface DocumentLineItem {
  id: string;
  description: string;
  qty: number;
  rate: number;
  inventoryItemId?: string;
  sku?: string;
  unit?: string;
}

export type InvoiceKind =
  | 'tax'
  | 'commercial'
  | 'proforma'
  | 'challan'
  | 'credit_note'
  | 'debit_note'
  | 'purchase_bill'
  | 'recurring';

export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'overdue' | 'cancelled';

export interface InvoiceDoc {
  id: string;
  invoiceNo: string;
  kind: InvoiceKind;
  partyName: string;
  date: string;
  dueDate: string;
  currency: string;
  taxName: string;
  taxRate: number;
  status: InvoiceStatus;
  notes: string;
  lineItems: DocumentLineItem[];
  subtotal: number;
  discountAmount?: number;
  taxAmount: number;
  total: number;
  paidAmount?: number;
  poNumber?: string;
  deliveryTerms?: string;
  paymentTerms?: string;
  postedLedgerId?: string;
  updatedAt: number;
}

export type QuotationKind = 'quotation' | 'estimate' | 'tender' | 'work_order';
export type QuotationStatus = 'draft' | 'sent' | 'approved' | 'rejected' | 'converted';

export interface QuotationDoc {
  id: string;
  quoteNo: string;
  quoteKind?: QuotationKind;
  partyName: string;
  date: string;
  validUntil: string;
  currency: string;
  taxName: string;
  taxRate: number;
  status: QuotationStatus;
  convertedInvoiceId?: string;
  notes: string;
  lineItems: DocumentLineItem[];
  subtotal: number;
  discountAmount?: number;
  taxAmount: number;
  total: number;
  deliveryTerms?: string;
  paymentTerms?: string;
  updatedAt: number;
}

export type PurchaseOrderStatus =
  | 'draft'
  | 'ordered'
  | 'in_transit'
  | 'received'
  | 'billed'
  | 'cancelled';

export interface PurchaseOrderDoc {
  id: string;
  poNo: string;
  supplierName: string;
  supplierContact?: string;
  orderDate: string;
  expectedDeliveryDate: string;
  receivedDate?: string;
  warehouse?: string;
  currency: string;
  taxName: string;
  taxRate: number;
  status: PurchaseOrderStatus;
  convertedBillId?: string;
  notes: string;
  lineItems: DocumentLineItem[];
  subtotal: number;
  discountAmount?: number;
  taxAmount: number;
  total: number;
  deliveryTerms?: string;
  paymentTerms?: string;
  updatedAt: number;
}

export interface ExpenseDoc {
  id: string;
  date: string;
  category: string;
  vendor: string;
  amount: number;
  currency: string;
  taxRate: number;
  paymentMethod: string;
  notes: string;
  receiptImage?: string;
  updatedAt: number;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  stock: number;
  minStock: number;
  unit: string;
  unitPrice: number;
  currency: string;
  updatedAt: number;
}

export interface FinanceSettings {
  baseCurrency: string;
  exchangeRates: Record<string, number>;
  taxPresetId: string;
  taxName: string;
  taxRate: number;
  taxRegNo: string;
  categoryBudgets?: Record<string, number>;
  updatedAt: number;
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly';

export interface RecurringRule {
  id: string;
  ledgerId: string;
  ledgerName: string;
  kind: 'debit' | 'credit';
  amount: string;
  narration: string;
  invPrefix?: string;
  remark?: string;
  bankCode?: string;
  branchDetail?: string;
  expenseCategory?: string;
  frequency: RecurringFrequency;
  startDate: string; // YYYY-MM-DD
  nextRunDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  lastGeneratedDate?: string;
  generatedCount: number;
  active: boolean;
  updatedAt: number;
}

export interface MasterAdminConfig {
  ownerUid: string;
  ownerEmail: string;
  displayName: string;
  claimedAt: number;
}

export interface MasterAdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'master_admin';
  grantedBy: string;
  createdAt: number;
}

export interface PlatformUserRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  activeBusinessId: string;
  createdAt: number;
  updatedAt: number;
  memberships: Array<{
    businessId: string;
    businessName: string;
    role: BusinessRole;
  }>;
}

export interface PlatformBusinessRecord {
  id: string;
  name: string;
  ownerId: string;
  operatorLabel: string;
  createdAt: number;
  updatedAt: number;
  members: BusinessMember[];
  ledgers: LedgerDocument[];
  invoices: InvoiceDoc[];
  quotations: QuotationDoc[];
  purchaseOrders?: PurchaseOrderDoc[];
  expenses: ExpenseDoc[];
  inventory: InventoryItem[];
  recurringRules: RecurringRule[];
  financeSettings: FinanceSettings | null;
}

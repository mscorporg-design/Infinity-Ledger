import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AlertTriangle, Eye, HardDriveDownload, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AddEntryBottomSheet } from './components/AddEntryBottomSheet';
import { AnalyticsView } from './components/AnalyticsView';
import { AuthGateScreen } from './components/AuthGateScreen';
import { BusinessTeamModal } from './components/BusinessTeamModal';
import { CsvImportModal } from './components/CsvImportModal';
import { DesktopSidebar } from './components/DesktopSidebar';
import {
  AnalyticsNavSvgIcon,
  CloudBackupSvgIcon,
  HomeNavSvgIcon,
  LedgerNavSvgIcon,
} from './components/FinanceSvgIcons';
import { HomeDashboard } from './components/HomeDashboard';
import { LedgerCardList } from './components/LedgerCardList';
import { LedgerStatementTable } from './components/LedgerStatementTable';
import { LedgerSwitcher } from './components/LedgerSwitcher';
import { MobileAppView, type MobileTab } from './components/MobileAppView';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  ONBOARDING_SEEN_KEY,
  OnboardingGuideCard,
} from './components/OnboardingGuideCard';
import { OverviewDeck } from './components/OverviewDeck';
import { PrintStatementModal } from './components/PrintStatementModal';
import { QuickSummaryCard } from './components/QuickSummaryCard';
import { ReceiptPreviewModal } from './components/ReceiptPreviewModal';
import { SavedStatementsModal } from './components/SavedStatementsModal';
import { ShareQrModal } from './components/ShareQrModal';
import { SmartNarrationBanner } from './components/SmartNarrationBanner';
import { SplashScreen } from './components/SplashScreen';
import { StatementControls } from './components/StatementControls';
import { TopBar } from './components/TopBar';
import { CashbookModule } from './components/modules/CashbookModule';
import {
  CloudBackupModule,
  MultiCurrencyModule,
  TaxSettingsModule,
} from './components/modules/CurrencyTaxModules';
import { ExpensesModule } from './components/modules/ExpensesModule';
import { InventoryModule } from './components/modules/InventoryModule';
import { InvoicesModule } from './components/modules/InvoicesModule';
import { MasterAdminModule } from './components/modules/MasterAdminModule';
import {
  PurchaseOrdersModule,
  type ReceivePoOptions,
  type ReceivePoResult,
} from './components/modules/PurchaseOrdersModule';
import { QuotationsModule } from './components/modules/QuotationsModule';
import { RecurringModule } from './components/modules/RecurringModule';
import { RemindersModule } from './components/modules/RemindersModule';
import { ReportsModule } from './components/modules/ReportsModule';
import {
  DEFAULT_EXCHANGE_RATES,
  EXPENSE_CATEGORIES,
  convertCurrencyAmount,
  getCurrencySymbol,
} from './data/currenciesAndTaxes';
import {
  LALA_LOCK_COMPANY_NAME,
  LALA_LOCK_OWNER_EMAIL,
  createBlankLedgerDocument,
  createDefaultLedgerState,
  createEmptyPreAuthStore,
  createLalaLockLedgerDocument,
} from './data/defaultLedger';
import { auth, googleProvider } from './firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  acceptBusinessInvite,
  cancelBusinessInvite,
  createCloudBusiness,
  declineBusinessInvite,
  deleteCloudExpense,
  deleteCloudInventoryItem,
  deleteCloudInvoice,
  deleteCloudPurchaseOrder,
  deleteCloudQuotation,
  deleteCloudRecurringRule,
  deleteStatementFromCloud,
  ensureUserProfile,
  inviteBusinessMember,
  removeBusinessMember,
  saveCloudFinanceSettings,
  saveStatementToCloud,
  setActiveCloudBusinessId,
  subscribeBusinessExpenses,
  subscribeBusinessInventory,
  subscribeBusinessInvoices,
  subscribeBusinessLedgers,
  subscribeBusinessMembers,
  subscribeBusinessPurchaseOrders,
  subscribeBusinessQuotations,
  subscribeBusinessRecurringRules,
  subscribeBusinessSavedStatements,
  subscribeFinanceSettings,
  subscribeIncomingInvites,
  subscribeMasterAdminStatus,
  subscribeSentInvites,
  subscribeUserMemberships,
  syncLedgerDiffToCloud,
  updateCloudBusinessInfo,
  updateMemberRole,
  upsertCloudExpense,
  upsertCloudInventoryItem,
  upsertCloudInvoice,
  upsertCloudPurchaseOrder,
  upsertCloudQuotation,
  upsertCloudRecurringRule,
} from './services/firestoreLedger';
import type {
  ActiveCell,
  AppModuleId,
  BusinessInvite,
  BusinessMember,
  BusinessRole,
  BusinessWorkspaceSummary,
  ExpenseDoc,
  FinanceSettings,
  InventoryItem,
  InvoiceDoc,
  InvoiceKind,
  LedgerDocument,
  LedgerEntry,
  LedgerSearchFilters,
  LedgerState,
  MasterAdminConfig,
  MultiLedgerStore,
  NarrationSuggestion,
  NumberFormatMode,
  PurchaseOrderDoc,
  QuotationDoc,
  RecurringRule,
  SavedStatement,
} from './types/ledger';
import {
  fetchNarrationSuggestion,
  suggestNarrationOffline,
} from './utils/aiNarration';
import { computeCategoryBudgetSummary } from './utils/categoryBudgets';
import {
  parseLedgerCsv,
  type ParsedCsvLedgerResult,
} from './utils/csvLedger';
import {
  computeLedgerStatement,
  countActiveLedgerFilters,
  createEmptyLedgerFilters,
  exportLedgerToCsv,
  sortEntriesChronologically,
} from './utils/ledgerFormat';
import {
  type LedgerStoreAction,
  createInitialHistoryState,
  getActiveLedgerDocument,
  ledgerHistoryReducer,
} from './utils/ledgerReducer';
import {
  advanceRecurringDate,
  buildRecurringLedgerEntry,
  collectDueOccurrences,
} from './utils/recurringSchedule';
import { createSavedStatement } from './utils/savedStatements';

function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

const THEME_STORAGE_KEY = 'lalaLockTheme.v1';
const AUTO_FILL_STORAGE_KEY = 'lalaLockAutoFill.v1';
const AUTO_CATEGORY_STORAGE_KEY = 'ledgerAutoSuggestCategory.v1';
const AUTO_SORT_DATE_STORAGE_KEY = 'infinityLedgerAutoSortByDate.v1';
const SIDEBAR_COLLAPSED_STORAGE_KEY = 'infinityLedgerSidebarCollapsed.v1';

function createDefaultFinanceSettings(): FinanceSettings {
  return {
    baseCurrency: 'PKR',
    exchangeRates: { ...DEFAULT_EXCHANGE_RATES },
    taxPresetId: 'PK_GST',
    taxName: 'GST',
    taxRate: 18,
    taxRegNo: '',
    categoryBudgets: {},
    updatedAt: Date.now(),
  };
}

function getInitialTheme(): 'pastel' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'pastel') return saved;
    const offlineTheme = (window as { __LALA_OFFLINE_THEME__?: string })
      .__LALA_OFFLINE_THEME__;
    if (offlineTheme === 'dark' || offlineTheme === 'pastel') return offlineTheme;
  } catch {
    // Ignore storage errors
  }
  return 'pastel';
}

function getInitialAutoCategorize(): boolean {
  try {
    const saved = localStorage.getItem(AUTO_FILL_STORAGE_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

function getInitialAutoSuggestCategory(): boolean {
  try {
    const saved = localStorage.getItem(AUTO_CATEGORY_STORAGE_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

function getInitialOnboardingVisible(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_SEEN_KEY) !== 'true';
  } catch {
    return true;
  }
}

function getInitialAutoSortByDate(): boolean {
  try {
    const saved = localStorage.getItem(AUTO_SORT_DATE_STORAGE_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

function formatCloudError(errOrMsg: unknown): string {
  const raw = errOrMsg instanceof Error ? errOrMsg.message : String(errOrMsg ?? '');
  const lower = raw.toLowerCase();
  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied')
  ) {
    return 'Cloud permission notice: Your account may currently have Read-Only (Viewer) access to this workspace, or your active business access changed. Ask the Business Owner for Editor access, or switch workspaces.';
  }
  return raw || 'Unable to sync with Cloud Firestore.';
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [theme, setTheme] = useState<'pastel' | 'dark'>(() => getInitialTheme());
  const [autoCategorize, setAutoCategorize] = useState<boolean>(() =>
    getInitialAutoCategorize()
  );
  const [autoSuggestCategory, setAutoSuggestCategory] = useState<boolean>(() =>
    getInitialAutoSuggestCategory()
  );
  const [autoSortByDate, setAutoSortByDate] = useState<boolean>(() =>
    getInitialAutoSortByDate()
  );

  // Branded Splash + 4-step Onboarding state
  const [showSplash, setShowSplash] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() =>
    getInitialOnboardingVisible()
  );

  // Start strictly blank before authentication so zero business data exists pre-login
  const [historyState, dispatch] = useReducer(
    ledgerHistoryReducer,
    undefined,
    () => createInitialHistoryState(createEmptyPreAuthStore())
  );
  const { store, undoStack, redoStack } = historyState;

  const [savedStatements, setSavedStatements] = useState<SavedStatement[]>([]);
  const [invoices, setInvoices] = useState<InvoiceDoc[]>([]);
  const [quotations, setQuotations] = useState<QuotationDoc[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderDoc[]>([]);
  const [expenses, setExpenses] = useState<ExpenseDoc[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([]);
  const [financeSettings, setFinanceSettings] = useState<FinanceSettings>(() =>
    createDefaultFinanceSettings()
  );

  // Firebase Auth + Cloud Firestore state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [membershipsLoading, setMembershipsLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudMemberships, setCloudMemberships] = useState<BusinessWorkspaceSummary[]>(
    []
  );
  const [activeCloudBusinessId, setActiveCloudBizState] = useState<string>('');
  const [cloudMembers, setCloudMembers] = useState<BusinessMember[]>([]);
  const [incomingInvites, setIncomingInvites] = useState<BusinessInvite[]>([]);
  const [sentInvites, setSentInvites] = useState<BusinessInvite[]>([]);
  const [businessTeamModalOpen, setBusinessTeamModalOpen] = useState(false);
  const [isMasterAdmin, setIsMasterAdmin] = useState(false);
  const [masterAdminConfig, setMasterAdminConfig] = useState<MasterAdminConfig | null>(null);
  const preferredBizIdRef = useRef<string>('');

  const [activeModule, setActiveModule] = useState<AppModuleId>('home');
  const [mobileTab, setMobileTab] = useState<MobileTab>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        SIDEBAR_COLLAPSED_STORAGE_KEY,
        sidebarCollapsed ? 'true' : 'false'
      );
    } catch {
      // Ignore storage errors
    }
  }, [sidebarCollapsed]);
  const [searchFilters, setSearchFilters] = useState<LedgerSearchFilters>(() =>
    createEmptyLedgerFilters()
  );
  const resetSearchFilters = useCallback(
    () => setSearchFilters(createEmptyLedgerFilters()),
    []
  );
  const [dismissedBudgetAlertSig, setDismissedBudgetAlertSig] = useState('');
  const [activeCell, setActiveCell] = useState<ActiveCell | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [saveLabel, setSaveLabel] = useState('Synced to Cloud DB');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'cards' : 'table'
  );
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addSheetDefaultKind, setAddSheetDefaultKind] = useState<'debit' | 'credit'>('debit');
  const [receiptPreview, setReceiptPreview] = useState<{ src: string; title: string } | null>(
    null
  );
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [statementsModalOpen, setStatementsModalOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvFileName, setCsvFileName] = useState('');
  const [csvRawText, setCsvRawText] = useState('');
  const [csvDayFirst, setCsvDayFirst] = useState(true);
  const [csvParsedResult, setCsvParsedResult] = useState<ParsedCsvLedgerResult | null>(
    null
  );
  const [csvParseError, setCsvParseError] = useState<string | null>(null);

  const [loadingAiRowId, setLoadingAiRowId] = useState<string | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<NarrationSuggestion | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastAddedRowId, setLastAddedRowId] = useState<string | null>(null);
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);
  const [sessionMutationCount, setSessionMutationCount] = useState(0);
  const [backupPromptSnoozedAt, setBackupPromptSnoozedAt] = useState(0);

  const autoFilledRowsRef = useRef<Set<string>>(new Set());
  const aiDebounceRef = useRef<number | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const deepLinkParams = useMemo(() => {
    if (typeof window === 'undefined') {
      return { businessId: '', ledgerId: '', module: '' };
    }
    const sp = new URLSearchParams(window.location.search);
    return {
      businessId: sp.get('businessId')?.trim() ?? '',
      ledgerId: sp.get('ledgerId')?.trim() ?? '',
      module: sp.get('module')?.trim() ?? '',
    };
  }, []);
  const deepLinkBizRef = useRef<string>(deepLinkParams.businessId);
  const deepLinkLedgerRef = useRef<string>(deepLinkParams.ledgerId);
  const deepLinkModuleRef = useRef<string>(deepLinkParams.module);

  // Cloud sync refs
  const activeLedgerIdRef = useRef<string>(store.activeLedgerId);
  activeLedgerIdRef.current = store.activeLedgerId;
  const latestStoreRef = useRef<MultiLedgerStore>(store);
  latestStoreRef.current = store;
  const activeCellRef = useRef<ActiveCell | null>(activeCell);
  activeCellRef.current = activeCell;
  const isApplyingCloudSnapshotRef = useRef(false);
  const hasPendingLocalSyncRef = useRef(false);
  const cloudReadyForBizRef = useRef<string | null>(null);
  const lastCloudStoreRef = useRef<MultiLedgerStore | null>(null);
  const syncedLedgerEntryIdsRef = useRef<Map<string, Set<string>>>(new Map());
  const cloudSyncTimerRef = useRef<number | null>(null);
  const autoProvisionedUidRef = useRef<string | null>(null);
  const processingRecurringRef = useRef(false);

  const ledger: LedgerDocument = useMemo(
    () => getActiveLedgerDocument(store),
    [store]
  );
  const latestLedgerRef = useRef<LedgerDocument>(ledger);
  latestLedgerRef.current = ledger;
  const signedInEmailLower = (cloudUser?.email ?? '').trim().toLowerCase();
  const isLalaLockOwner = Boolean(
    cloudUser && signedInEmailLower === LALA_LOCK_OWNER_EMAIL
  );
  const effectiveMasterAdmin = Boolean(isLalaLockOwner && isMasterAdmin);
  const hasLalaLockBusiness = useMemo(
    () => cloudMemberships.some((b) => /lala\s*lock/i.test(b.name)),
    [cloudMemberships]
  );

  // Derived active business / role / greeting (strictly Cloud-authenticated)
  const businessesList: BusinessWorkspaceSummary[] = useMemo(
    () => (cloudUser ? cloudMemberships : []),
    [cloudUser, cloudMemberships]
  );

  const currentBusinessId = cloudUser ? activeCloudBusinessId : '';

  const currentBusinessSummary = useMemo(
    () =>
      businessesList.find((b) => b.id === currentBusinessId) ??
      businessesList[0],
    [businessesList, currentBusinessId]
  );

  const currentMemberRecord = useMemo(
    () => (cloudUser ? cloudMembers.find((m) => m.uid === cloudUser.uid) : undefined),
    [cloudUser, cloudMembers]
  );

  // Never falsely mark an owner or loading workspace as Read-Only Viewer
  const resolvedRole: BusinessRole =
    cloudUser && (currentMemberRecord?.role || currentBusinessSummary?.role)
      ? (currentMemberRecord?.role ?? currentBusinessSummary?.role ?? 'owner')
      : 'owner';
  const activeRole: BusinessRole = resolvedRole;
  const isReadOnly = Boolean(
    cloudUser &&
      !membershipsLoading &&
      currentBusinessSummary &&
      resolvedRole === 'viewer'
  );

  const greetingName = useMemo(() => {
    if (cloudUser?.displayName) {
      return cloudUser.displayName.split(' ')[0];
    }
    if (cloudUser?.email) {
      return cloudUser.email.split('@')[0];
    }
    return 'Account';
  }, [cloudUser]);

  const baseCurrency = financeSettings.baseCurrency || 'PKR';
  const baseCurrencySym = getCurrencySymbol(baseCurrency);

  const budgetSummary = useMemo(
    () =>
      computeCategoryBudgetSummary({
        ledgers: store.ledgers,
        expenses,
        financeSettings,
      }),
    [store.ledgers, expenses, financeSettings]
  );

  const budgetAlertSig = useMemo(
    () =>
      budgetSummary.exceededCategories
        .map((b) => `${b.category}:${Math.round(b.spent)}/${Math.round(b.limit ?? 0)}`)
        .join('|'),
    [budgetSummary.exceededCategories]
  );

  const partyNames = useMemo(
    () =>
      Array.from(
        new Set(store.ledgers.map((l) => l.company.trim()).filter(Boolean))
      ),
    [store.ledgers]
  );

  // Sync .dark class on <html>, PWA theme-color meta, and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', theme === 'dark' ? '#0B1120' : '#0B2545');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_FILL_STORAGE_KEY, String(autoCategorize));
    } catch {
      // Ignore storage errors
    }
  }, [autoCategorize]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_CATEGORY_STORAGE_KEY, String(autoSuggestCategory));
    } catch {
      // Ignore storage errors
    }
  }, [autoSuggestCategory]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_SORT_DATE_STORAGE_KEY, String(autoSortByDate));
    } catch {
      // Ignore storage errors
    }
  }, [autoSortByDate]);

  // Firebase Auth listener (clears all in-memory business data immediately on sign-out)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCloudUser(user);
      setAuthLoading(false);
      setCloudError(null);
      if (!user) {
        setMembershipsLoading(false);
        setCloudMemberships([]);
        setActiveCloudBizState('');
        setCloudMembers([]);
        setIncomingInvites([]);
        setSentInvites([]);
        setSavedStatements([]);
        setInvoices([]);
        setQuotations([]);
        setPurchaseOrders([]);
        setExpenses([]);
        setInventory([]);
        setRecurringRules([]);
        setFinanceSettings(createDefaultFinanceSettings());
        setIsMasterAdmin(false);
        setMasterAdminConfig(null);
        preferredBizIdRef.current = '';
        setActiveModule('home');
        setMobileTab('home');
        resetSearchFilters();
        setActiveCell(null);
        setBusinessTeamModalOpen(false);
        dispatch({ type: 'REPLACE_STORE', store: createEmptyPreAuthStore() });
        cloudReadyForBizRef.current = null;
        lastCloudStoreRef.current = null;
        autoProvisionedUidRef.current = null;
        return;
      }
      setMembershipsLoading(true);
      try {
        const preferredBizId = await ensureUserProfile(user);
        preferredBizIdRef.current = preferredBizId || '';
      } catch (err: unknown) {
        setCloudError(formatCloudError(err));
      }
    });
    return () => unsub();
  }, [resetSearchFilters]);

  // Subscribe to Master Admin RBAC status
  useEffect(() => {
    if (!cloudUser) return;
    return subscribeMasterAdminStatus(
      cloudUser,
      ({ isMasterAdmin: nextMaster, config }) => {
        setIsMasterAdmin(nextMaster);
        setMasterAdminConfig(config);
      }
    );
  }, [cloudUser]);

  // Subscribe to Cloud Memberships + Incoming Invites when signed in
  useEffect(() => {
    if (!cloudUser) return;

    const emailLower = (cloudUser.email ?? '').trim().toLowerCase();
    const isOwnerOfLalaLock = emailLower === LALA_LOCK_OWNER_EMAIL;
    let membershipsLoadedOnce = false;

    const unsubMemberships = subscribeUserMemberships(
      cloudUser.uid,
      async (list) => {
        setCloudMemberships(list);
        if (list.length === 0) {
          if (
            !membershipsLoadedOnce &&
            autoProvisionedUidRef.current !== cloudUser.uid
          ) {
            membershipsLoadedOnce = true;
            autoProvisionedUidRef.current = cloudUser.uid;
            try {
              setSaveLabel('Setting up Cloud workspace...');
              const defaultName = isOwnerOfLalaLock
                ? LALA_LOCK_COMPANY_NAME
                : cloudUser.displayName
                ? `${cloudUser.displayName.split(' ')[0]}'s Business`
                : 'My Business';
              const seedLedger = isOwnerOfLalaLock
                ? createLalaLockLedgerDocument()
                : createBlankLedgerDocument(defaultName);

              const newBizId = await createCloudBusiness({
                user: cloudUser,
                name: defaultName,
                operatorLabel: cloudUser.displayName || 'Owner',
                seedLedgers: [seedLedger],
                seedStatements: [],
              });
              if (isOwnerOfLalaLock) {
                try {
                  localStorage.setItem(`lalaSeeded_${cloudUser.uid}`, 'true');
                } catch {
                  // Ignore storage errors
                }
              }
              setActiveCloudBizState(newBizId);
              setSaveLabel('Synced to Cloud DB');
              setCloudError(null);
            } catch (err: unknown) {
              setCloudError(formatCloudError(err));
              setMembershipsLoading(false);
            }
          } else {
            setMembershipsLoading(false);
          }
          return;
        }
        membershipsLoadedOnce = true;
        setMembershipsLoading(false);

        const hasLalaAlready = list.some((b) => /lala\s*lock/i.test(b.name));
        let alreadySeededFlag = false;
        try {
          alreadySeededFlag =
            localStorage.getItem(`lalaSeeded_${cloudUser.uid}`) === 'true';
        } catch {
          alreadySeededFlag = false;
        }
        if (
          isOwnerOfLalaLock &&
          !hasLalaAlready &&
          !alreadySeededFlag &&
          autoProvisionedUidRef.current !== cloudUser.uid
        ) {
          autoProvisionedUidRef.current = cloudUser.uid;
          try {
            localStorage.setItem(`lalaSeeded_${cloudUser.uid}`, 'true');
          } catch {
            // Ignore
          }
          try {
            const newBizId = await createCloudBusiness({
              user: cloudUser,
              name: LALA_LOCK_COMPANY_NAME,
              operatorLabel: cloudUser.displayName || 'Owner',
              seedLedgers: [createLalaLockLedgerDocument()],
              seedStatements: [],
            });
            setActiveCloudBizState(newBizId);
            return;
          } catch {
            // Non-blocking fallback
          }
        }

        const preferredLala = isOwnerOfLalaLock
          ? list.find((b) => /lala\s*lock/i.test(b.name))
          : undefined;
        setActiveCloudBizState((curr) => {
          if (
            deepLinkBizRef.current &&
            list.some((b) => b.id === deepLinkBizRef.current)
          ) {
            const targetBiz = deepLinkBizRef.current;
            deepLinkBizRef.current = '';
            return targetBiz;
          }
          if (curr && list.some((b) => b.id === curr)) return curr;
          if (
            preferredBizIdRef.current &&
            list.some((b) => b.id === preferredBizIdRef.current)
          ) {
            return preferredBizIdRef.current;
          }
          return preferredLala?.id ?? list[0].id;
        });
      },
      (msg) => {
        setCloudError(formatCloudError(msg));
        setMembershipsLoading(false);
      }
    );

    const unsubInvites = cloudUser.email
      ? subscribeIncomingInvites(
          cloudUser.email,
          setIncomingInvites,
          (msg) => setCloudError(formatCloudError(msg))
        )
      : () => {};

    return () => {
      unsubMemberships();
      unsubInvites();
    };
  }, [cloudUser]);

  // Subscribe to Active Cloud Business Ledgers, Members, Invites, Statements & Accounting Modules
  useEffect(() => {
    if (!cloudUser || !activeCloudBusinessId) return;

    cloudReadyForBizRef.current = null;
    lastCloudStoreRef.current = null;
    syncedLedgerEntryIdsRef.current = new Map();
    hasPendingLocalSyncRef.current = false;
    setRecurringRules([]);

    const unsubLedgers = subscribeBusinessLedgers(
      activeCloudBusinessId,
      activeLedgerIdRef,
      (cloudStore, syncedIds) => {
        const isFirstLoad = cloudReadyForBizRef.current !== activeCloudBusinessId;
        syncedLedgerEntryIdsRef.current = syncedIds;
        lastCloudStoreRef.current = cloudStore;
        cloudReadyForBizRef.current = activeCloudBusinessId;

        if (!isFirstLoad && (hasPendingLocalSyncRef.current || activeCellRef.current !== null)) {
          return;
        }

        isApplyingCloudSnapshotRef.current = true;
        dispatch({ type: 'REPLACE_STORE', store: cloudStore });
        setSaveLabel('Synced to Cloud DB');
        setCloudError(null);
        window.setTimeout(() => {
          isApplyingCloudSnapshotRef.current = false;
        }, 0);
      },
      (msg) => setCloudError(formatCloudError(msg))
    );

    const unsubMembers = subscribeBusinessMembers(
      activeCloudBusinessId,
      setCloudMembers
    );
    const unsubSent = subscribeSentInvites(
      cloudUser.uid,
      activeCloudBusinessId,
      setSentInvites
    );
    const unsubStatements = subscribeBusinessSavedStatements(
      activeCloudBusinessId,
      (stmts) => setSavedStatements(stmts)
    );
    const unsubInvoices = subscribeBusinessInvoices(
      activeCloudBusinessId,
      setInvoices
    );
    const unsubQuotations = subscribeBusinessQuotations(
      activeCloudBusinessId,
      setQuotations
    );
    const unsubPurchaseOrders = subscribeBusinessPurchaseOrders(
      activeCloudBusinessId,
      setPurchaseOrders
    );
    const unsubExpenses = subscribeBusinessExpenses(
      activeCloudBusinessId,
      setExpenses
    );
    const unsubInventory = subscribeBusinessInventory(
      activeCloudBusinessId,
      setInventory
    );
    const unsubRecurring = subscribeBusinessRecurringRules(
      activeCloudBusinessId,
      setRecurringRules,
      (msg) => setCloudError(msg)
    );
    const unsubSettings = subscribeFinanceSettings(
      activeCloudBusinessId,
      setFinanceSettings
    );

    return () => {
      unsubLedgers();
      unsubMembers();
      unsubSent();
      unsubStatements();
      unsubInvoices();
      unsubQuotations();
      unsubPurchaseOrders();
      unsubExpenses();
      unsubInventory();
      unsubRecurring();
      unsubSettings();
    };
  }, [cloudUser, activeCloudBusinessId]);

  // Apply share deep-link ledger & module selection once business ledgers hydrate
  useEffect(() => {
    if (!cloudUser || !activeCloudBusinessId || store.ledgers.length === 0) return;
    if (cloudReadyForBizRef.current !== activeCloudBusinessId) return;

    const targetLedgerId = deepLinkLedgerRef.current;
    const targetMod = deepLinkModuleRef.current;
    if (!targetLedgerId && !targetMod) return;

    if (targetLedgerId && store.ledgers.some((l) => l.id === targetLedgerId)) {
      if (store.activeLedgerId !== targetLedgerId) {
        dispatch({ type: 'SELECT_LEDGER', id: targetLedgerId });
      }
      setActiveModule('ledger');
      setMobileTab('entries');
      deepLinkLedgerRef.current = '';
      deepLinkModuleRef.current = '';
    } else if (targetMod === 'ledger') {
      setActiveModule('ledger');
      setMobileTab('entries');
      deepLinkModuleRef.current = '';
    }
  }, [cloudUser, activeCloudBusinessId, store.ledgers, store.activeLedgerId]);

  // Debounced sync of local ledger mutations to Cloud Firestore
  useEffect(() => {
    if (!cloudUser || !activeCloudBusinessId) return;
    if (isApplyingCloudSnapshotRef.current) return;
    if (cloudReadyForBizRef.current !== activeCloudBusinessId) return;
    if (isReadOnly) return;

    const prevCloud = lastCloudStoreRef.current;
    if (!prevCloud || prevCloud === store) return;

    hasPendingLocalSyncRef.current = true;
    setSaveLabel('Syncing to Cloud DB...');

    if (cloudSyncTimerRef.current) {
      window.clearTimeout(cloudSyncTimerRef.current);
    }

    const bizIdSnapshot = activeCloudBusinessId;
    const userSnapshot = cloudUser;
    const nextStoreSnapshot = store;

    cloudSyncTimerRef.current = window.setTimeout(async () => {
      try {
        await syncLedgerDiffToCloud({
          businessId: bizIdSnapshot,
          user: userSnapshot,
          prevStore: lastCloudStoreRef.current ?? prevCloud,
          nextStore: nextStoreSnapshot,
          syncedLedgerEntryIds: syncedLedgerEntryIdsRef.current,
        });
        lastCloudStoreRef.current = nextStoreSnapshot;
        if (latestStoreRef.current === nextStoreSnapshot) {
          hasPendingLocalSyncRef.current = false;
          setSaveLabel('Synced to Cloud DB');
        }
        setCloudError(null);
      } catch (err: unknown) {
        if (latestStoreRef.current === nextStoreSnapshot) {
          hasPendingLocalSyncRef.current = false;
        }
        const msg =
          err instanceof Error ? err.message : 'Cloud sync failed.';
        setCloudError(msg);
        setSaveLabel('Cloud sync error');
      }
    }, 400);

    return () => {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, [store, cloudUser, activeCloudBusinessId, isReadOnly]);

  // Process active recurring schedules that have reached or passed nextRunDate
  const runDueRecurringRules = useCallback(
    async (rulesToCheck: RecurringRule[]): Promise<number> => {
      if (
        !cloudUser ||
        !activeCloudBusinessId ||
        isReadOnly ||
        cloudReadyForBizRef.current !== activeCloudBusinessId
      ) {
        return 0;
      }
      if (processingRecurringRef.current) return 0;

      const today = todayIso();
      const dueRules = rulesToCheck.filter(
        (r) => r.active && r.nextRunDate <= today && (!r.endDate || r.nextRunDate <= r.endDate)
      );
      if (dueRules.length === 0) return 0;

      processingRecurringRef.current = true;
      try {
        const currentLedgers = latestStoreRef.current.ledgers;
        const items: Array<{ ledgerId: string; entry: Omit<LedgerEntry, 'order'> }> = [];
        const updatedRules: RecurringRule[] = [];

        for (const rule of dueRules) {
          const targetLedger = currentLedgers.find((l) => l.id === rule.ledgerId);
          if (!targetLedger) continue;

          const { runDates, nextRunDate } = collectDueOccurrences(rule, today);
          if (runDates.length === 0) continue;

          const existingIds = new Set(targetLedger.entries.map((e) => e.id));
          let seq = rule.generatedCount || 0;
          let lastAddedDate = rule.lastGeneratedDate;
          let addedCount = 0;
          for (const runDate of runDates) {
            const candidateId = `rec-${rule.id}-${runDate}`;
            if (existingIds.has(candidateId)) continue;
            seq += 1;
            addedCount += 1;
            lastAddedDate = runDate;
            const entry = buildRecurringLedgerEntry(rule, runDate, seq);
            items.push({ ledgerId: rule.ledgerId, entry });
          }

          if (addedCount > 0 || nextRunDate !== rule.nextRunDate) {
            updatedRules.push({
              ...rule,
              nextRunDate,
              lastGeneratedDate: lastAddedDate,
              generatedCount: seq,
              updatedAt: Date.now(),
            });
          }
        }

        if (items.length > 0) {
          hasPendingLocalSyncRef.current = true;
          dispatch({
            type: 'APPLY_RECURRING_ENTRIES',
            items,
            now: Date.now(),
          });
        }

        if (updatedRules.length > 0) {
          await Promise.all(
            updatedRules.map((u) =>
              upsertCloudRecurringRule(activeCloudBusinessId, u, false)
            )
          );
        }
        return items.length;
      } catch (err: unknown) {
        setCloudError(formatCloudError(err));
        return 0;
      } finally {
        processingRecurringRef.current = false;
      }
    },
    [cloudUser, activeCloudBusinessId, isReadOnly]
  );

  // Automatically duplicate due recurring entries on workspace load / schedule update
  useEffect(() => {
    if (
      !cloudUser ||
      !activeCloudBusinessId ||
      isReadOnly ||
      cloudReadyForBizRef.current !== activeCloudBusinessId ||
      recurringRules.length === 0 ||
      store.ledgers.length === 0
    ) {
      return;
    }

    const today = todayIso();
    const hasDue = recurringRules.some(
      (r) => r.active && r.nextRunDate <= today && (!r.endDate || r.nextRunDate <= r.endDate)
    );
    if (!hasDue) return;

    void runDueRecurringRules(recurringRules);
  }, [cloudUser, activeCloudBusinessId, isReadOnly, recurringRules, store.ledgers.length, runDueRecurringRules]);

  // Cleanup pending AI timers/requests on unmount
  useEffect(() => {
    return () => {
      if (aiDebounceRef.current) window.clearTimeout(aiDebounceRef.current);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      aiAbortRef.current?.abort();
    };
  }, []);

  // Scroll newly added entry into view and focus narration on cards mode
  useEffect(() => {
    if (!lastAddedRowId) return;
    const raf = requestAnimationFrame(() => {
      const candidates = Array.from(
        document.querySelectorAll<HTMLElement>(
          `[data-row-id="${lastAddedRowId}"][data-view-kind="${viewMode}"]`
        )
      );
      const target =
        candidates.find((el) => el.offsetParent !== null) ?? candidates[0];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (viewMode === 'cards') {
          const narrationInput = target.querySelector<HTMLInputElement>(
            'input[data-field="narration"]'
          );
          narrationInput?.focus();
        }
      }
      setLastAddedRowId(null);
    });
    return () => cancelAnimationFrame(raf);
  }, [lastAddedRowId, viewMode]);

  const handleSelectModule = useCallback(
    (mod: AppModuleId) => {
      if (mod === 'masterAdmin' && !isLalaLockOwner) {
        setActiveModule('home');
        setMobileTab('home');
        return;
      }
      setActiveModule(mod);
      if (mod === 'home') {
        setMobileTab('home');
      } else if (mod === 'ledger') {
        setMobileTab('entries');
      } else if (mod === 'analytics') {
        setMobileTab('analytics');
      }
    },
    [isLalaLockOwner]
  );

  const handleMobileTabChange = useCallback((tab: MobileTab) => {
    setMobileTab(tab);
    if (tab === 'home') {
      setActiveModule('home');
    } else if (tab === 'analytics') {
      setActiveModule('analytics');
    } else if (tab === 'entries' || tab === 'parties') {
      setActiveModule('ledger');
    } else if (tab === 'more') {
      setActiveModule('home');
    }
  }, []);

  const openAddSheet = useCallback(
    (defaultKind: 'debit' | 'credit' = 'debit') => {
      if (isReadOnly) return;
      setAddSheetDefaultKind(defaultKind);
      setAddSheetOpen(true);
    },
    [isReadOnly]
  );

  const dispatchLocalMutation = useCallback(
    (action: LedgerStoreAction, trackEdit = true) => {
      // Mark pending local sync synchronously BEFORE render/onBlur so cloud snapshots never overwrite edits
      hasPendingLocalSyncRef.current = true;
      if (trackEdit) {
        setSessionMutationCount((c) => c + 1);
      }
      dispatch(action);
    },
    []
  );

  const triggerRowHighlight = useCallback((rowId: string) => {
    setHighlightedRowId(rowId);
    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedRowId((curr) => (curr === rowId ? null : curr));
    }, 2200);
  }, []);

  const commitChange = useCallback(
    (updater: (prev: LedgerState) => LedgerState, coalesce = false) => {
      if (isReadOnly) return;
      dispatchLocalMutation({
        type: 'COMMIT_ACTIVE',
        updater,
        coalesce,
        now: Date.now(),
      });
    },
    [isReadOnly, dispatchLocalMutation]
  );

  const handleUndo = useCallback(() => {
    if (isReadOnly) return;
    dispatchLocalMutation({ type: 'UNDO' }, false);
  }, [isReadOnly, dispatchLocalMutation]);

  const handleRedo = useCallback(() => {
    if (isReadOnly) return;
    dispatchLocalMutation({ type: 'REDO' }, false);
  }, [isReadOnly, dispatchLocalMutation]);

  const handleToggleAutoSortByDate = useCallback(() => {
    setAutoSortByDate((prev) => {
      const next = !prev;
      if (next && !isReadOnly) {
        dispatchLocalMutation(
          { type: 'SORT_ACTIVE_BY_DATE', now: Date.now() },
          false
        );
      }
      return next;
    });
  }, [isReadOnly, dispatchLocalMutation]);

  // Global Undo/Redo keyboard shortcut when not actively typing inside an input/textarea
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isEditingField) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const computed = useMemo(
    () =>
      computeLedgerStatement({
        entries: ledger.entries,
        fromDate: ledger.fromDate,
        toDate: ledger.toDate,
        openingBalance: ledger.openingBalance,
        showOpeningRow: ledger.showOpeningRow,
        searchFilters,
        autoSortByDate,
      }),
    [
      ledger.entries,
      ledger.fromDate,
      ledger.toDate,
      ledger.openingBalance,
      ledger.showOpeningRow,
      searchFilters,
      autoSortByDate,
    ]
  );

  const availableFilterCategories = useMemo(() => {
    const set = new Set<string>(EXPENSE_CATEGORIES);
    for (const entry of ledger.entries) {
      if (entry.expenseCategory && entry.expenseCategory.trim()) {
        set.add(entry.expenseCategory.trim());
      }
    }
    return Array.from(set);
  }, [ledger.entries]);

  const activeFilterCount = useMemo(
    () => countActiveLedgerFilters(searchFilters),
    [searchFilters]
  );

  const narrationSuggestions = useMemo(() => {
    const base = [
      'PAYMENT TRANSFER IN HBL',
      'PAYMENT TRANSFER IN MEEZAN BANK',
      'PAYMENT TRANSFER IN BAHL',
      'PAYMENT TRANSFER IN UBL',
      'PAYMENT TRANSFER IN MCB',
      'EASYPAISA / JAZZCASH TRANSFER',
      'SALES',
      'CASH TRANSFER',
      'CHEQUE RETURNED',
    ];
    const fromRows = ledger.entries
      .map((e) => e.narration.trim())
      .filter(Boolean);
    return Array.from(new Set([...fromRows, ...base]));
  }, [ledger.entries]);

  const runAiSuggestion = useCallback(
    async (
      entrySnapshot: LedgerEntry,
      serialNo: number | undefined,
      mode: 'auto' | 'manual',
      historyPool: LedgerEntry[],
      companyName: string
    ) => {
      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;

      setLoadingAiRowId(entrySnapshot.id);
      setAiError(null);

      try {
        const isLocalHtmlFile =
          window.location.protocol === 'file:' ||
          window.location.protocol === 'content:';
        const result =
          !navigator.onLine || isLocalHtmlFile
            ? suggestNarrationOffline({
                targetEntry: entrySnapshot,
                historyEntries: historyPool,
              })
            : await fetchNarrationSuggestion(
                {
                  company: companyName,
                  targetEntry: entrySnapshot,
                  historyEntries: historyPool,
                },
                controller.signal
              );

        if (controller.signal.aborted || !result.suggestedNarration) {
          return;
        }

        let didAutoApply = false;
        if (mode === 'auto' && result.confidence !== 'low') {
          const latestDoc = latestLedgerRef.current;
          const targetRow = latestDoc.entries.find((e) => e.id === entrySnapshot.id);
          const wasAutoFilled = autoFilledRowsRef.current.has(entrySnapshot.id);
          const canOverwrite =
            Boolean(targetRow) &&
            (targetRow!.narration.trim() === '' || wasAutoFilled);

          if (canOverwrite) {
            didAutoApply = true;
            autoFilledRowsRef.current.add(entrySnapshot.id);
            hasPendingLocalSyncRef.current = true;
            dispatch({
              type: 'AUTO_APPLY_AI_NARRATION',
              rowId: entrySnapshot.id,
              narration: result.suggestedNarration,
              wasAutoFilled,
              now: Date.now(),
            });
          }
        }

        setAiSuggestion({
          rowId: entrySnapshot.id,
          serialNo,
          suggestedNarration: result.suggestedNarration,
          alternatives: result.alternatives,
          confidence: result.confidence,
          reason: result.reason,
          autoApplied: didAutoApply,
        });
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to fetch AI narration suggestion.';
        setAiError(message);
      } finally {
        if (!controller.signal.aborted) {
          setLoadingAiRowId(null);
        }
      }
    },
    []
  );

  const handleRequestAiSuggest = (entryId: string, serialNo: number) => {
    if (isReadOnly) return;
    const targetEntry = ledger.entries.find((e) => e.id === entryId);
    if (!targetEntry) return;
    runAiSuggestion(targetEntry, serialNo, 'manual', ledger.entries, ledger.company);
  };

  const handleApplySuggestion = (rowId: string, narration: string) => {
    if (isReadOnly) return;
    autoFilledRowsRef.current.delete(rowId);
    commitChange((prev) => ({
      ...prev,
      entries: prev.entries.map((item) =>
        item.id === rowId ? { ...item, narration } : item
      ),
    }));
    setAiSuggestion((prev) =>
      prev && prev.rowId === rowId
        ? { ...prev, autoApplied: true, suggestedNarration: narration }
        : prev
    );
  };

  const handleSelectLedger = (id: string) => {
    if (id === store.activeLedgerId) return;
    if (aiDebounceRef.current) window.clearTimeout(aiDebounceRef.current);
    aiAbortRef.current?.abort();
    dispatch({ type: 'SELECT_LEDGER', id });
    resetSearchFilters();
    setActiveCell(null);
    setConfirmClear(false);
    setAiSuggestion(null);
    setAiError(null);
    setLoadingAiRowId(null);
  };

  const handleCreateLedger = (companyName: string) => {
    if (isReadOnly) return;
    const newDoc = createBlankLedgerDocument(companyName);
    if (aiDebounceRef.current) window.clearTimeout(aiDebounceRef.current);
    aiAbortRef.current?.abort();
    dispatchLocalMutation({ type: 'CREATE_LEDGER', doc: newDoc });
    resetSearchFilters();
    setActiveCell(null);
    setConfirmClear(false);
    setAiSuggestion(null);
    setAiError(null);
    setLoadingAiRowId(null);
  };

  const handleImportQrLedger = (importedDoc: LedgerDocument) => {
    if (isReadOnly) return;
    if (aiDebounceRef.current) window.clearTimeout(aiDebounceRef.current);
    aiAbortRef.current?.abort();
    dispatchLocalMutation({ type: 'IMPORT_QR_LEDGER', doc: importedDoc });
    resetSearchFilters();
    setActiveCell(null);
    setConfirmClear(false);
    setAiSuggestion(null);
    setAiError(null);
    setLoadingAiRowId(null);
    setSaveLabel('Ledger imported from QR');
  };

  const handleDeleteLedger = (id: string) => {
    if (isReadOnly) return;
    dispatchLocalMutation({ type: 'DELETE_LEDGER', id });
    resetSearchFilters();
    setActiveCell(null);
    setConfirmClear(false);
    setAiSuggestion(null);
    setAiError(null);
  };

  const handleAddRow = () => {
    if (isReadOnly) return;
    const id = `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    resetSearchFilters();
    dispatchLocalMutation({
      type: 'ADD_ENTRY',
      id,
      fallbackDate: todayIso(),
      autoSortByDate,
      now: Date.now(),
    });
    setActiveCell({ rowId: id, col: 'narration' });
    setLastAddedRowId(id);
  };

  const handleSaveSheetEntry = (entry: Omit<LedgerEntry, 'id' | 'order'>) => {
    if (isReadOnly) return;
    const id = `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    resetSearchFilters();
    dispatchLocalMutation({
      type: 'ADD_FILLED_ENTRY',
      entry: { ...entry, id },
      autoSortByDate,
      now: Date.now(),
    });
    triggerRowHighlight(id);
    setLastAddedRowId(id);
    setSaveLabel('Entry added');
  };

  const handleInsertBelow = (afterId: string) => {
    if (isReadOnly) return;
    const id = `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    resetSearchFilters();
    dispatchLocalMutation({
      type: 'INSERT_BELOW',
      afterId,
      id,
      fallbackDate: todayIso(),
      autoSortByDate,
      now: Date.now(),
    });
    setActiveCell({ rowId: id, col: 'narration' });
    setLastAddedRowId(id);
  };

  const handleUpdateEntry = (
    id: string,
    key: keyof LedgerEntry,
    value: string
  ) => {
    if (isReadOnly) return;
    if (key === 'narration') {
      autoFilledRowsRef.current.delete(id);
    }

    if (key === 'date' && value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      if (
        (searchFilters.dateFrom && value < searchFilters.dateFrom) ||
        (searchFilters.dateTo && value > searchFilters.dateTo)
      ) {
        setSearchFilters((prev) => ({ ...prev, dateFrom: '', dateTo: '' }));
      }
      triggerRowHighlight(id);
    }

    dispatchLocalMutation({
      type: 'UPDATE_ENTRY',
      id,
      key,
      value,
      autoSortByDate,
      now: Date.now(),
    });

    if (key === 'date' && value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      requestAnimationFrame(() => {
        const candidates = Array.from(
          document.querySelectorAll<HTMLElement>(
            `[data-row-id="${id}"][data-view-kind="${viewMode}"]`
          )
        );
        const target =
          candidates.find((el) => el.offsetParent !== null) ?? candidates[0];
        if (target) {
          const rect = target.getBoundingClientRect();
          if (rect.top < 72 || rect.bottom > window.innerHeight - 60) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
      });
    }

    const currentEntry = latestLedgerRef.current.entries.find((e) => e.id === id);
    const nextEntry = currentEntry ? { ...currentEntry, [key]: value } : null;

    const triggerKeys: Array<keyof LedgerEntry> = ['debit', 'credit', 'invNo', 'remark'];
    if (
      autoCategorize &&
      nextEntry &&
      triggerKeys.includes(key) &&
      (nextEntry.narration.trim() === '' || autoFilledRowsRef.current.has(id))
    ) {
      const hasSignal =
        nextEntry.debit.trim() !== '' ||
        nextEntry.credit.trim() !== '' ||
        nextEntry.invNo.trim() !== '' ||
        nextEntry.remark.trim() !== '';

      if (aiDebounceRef.current) {
        window.clearTimeout(aiDebounceRef.current);
      }

      if (hasSignal) {
        const computedRow = computed.rows.find((r) => r.entry.id === id);
        aiDebounceRef.current = window.setTimeout(() => {
          const latest = latestLedgerRef.current;
          const freshEntry = latest.entries.find((e) => e.id === id) ?? nextEntry;
          runAiSuggestion(
            freshEntry,
            computedRow?.serialNo,
            'auto',
            latest.entries,
            latest.company
          );
        }, 600);
      }
    }
  };

  const handleDeleteEntry = (id: string) => {
    if (isReadOnly) return;
    autoFilledRowsRef.current.delete(id);
    dispatchLocalMutation({ type: 'DELETE_ENTRY', id, now: Date.now() });
    if (activeCell?.rowId === id) {
      setActiveCell(null);
    }
    if (aiSuggestion?.rowId === id) {
      setAiSuggestion(null);
    }
  };

  const handleMoveSameDate = (id: string, direction: 'up' | 'down') => {
    if (isReadOnly) return;
    commitChange((prev) => {
      const sorted = sortEntriesChronologically(prev.entries).map((item, i) => ({
        ...item,
        order: i + 1,
      }));
      const idx = sorted.findIndex((item) => item.id === id);
      if (idx < 0) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
      if (sorted[idx].date !== sorted[swapIdx].date) return prev;

      const tempOrder = sorted[idx].order;
      sorted[idx] = { ...sorted[idx], order: sorted[swapIdx].order };
      sorted[swapIdx] = { ...sorted[swapIdx], order: tempOrder };

      return {
        ...prev,
        entries: sortEntriesChronologically(sorted),
      };
    });
  };

  const handleApplyPresetRange = (preset: 'picture' | 'month' | 'all') => {
    if (isReadOnly) return;
    if (preset === 'all') {
      commitChange((prev) => ({ ...prev, fromDate: '', toDate: '' }));
    } else if (preset === 'month') {
      const now = new Date();
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const firstIso = new Date(first.getTime() - first.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
      commitChange((prev) => ({
        ...prev,
        fromDate: firstIso,
        toDate: todayIso(),
      }));
    } else {
      commitChange((prev) => ({
        ...prev,
        fromDate: '2026-10-21',
        toDate: '2026-11-10',
      }));
    }
  };

  const handleResetSample = () => {
    if (isReadOnly) return;
    setConfirmClear(false);
    resetSearchFilters();
    setAiSuggestion(null);
    setAiError(null);
    if (isLalaLockOwner) {
      commitChange(() => createDefaultLedgerState(LALA_LOCK_COMPANY_NAME));
    } else {
      commitChange((prev) => ({
        ...createBlankLedgerDocument(prev.company || 'MY BUSINESS LEDGER'),
      }));
    }
  };

  const handleConfirmClear = () => {
    if (isReadOnly) return;
    setConfirmClear(false);
    setAiSuggestion(null);
    setAiError(null);
    commitChange((prev) => ({
      ...prev,
      openingBalance: 0,
      openingRemark: '',
      entries: [],
    }));
  };

  const handleExportCsv = () => {
    exportLedgerToCsv({
      company: ledger.company,
      fromDate: ledger.fromDate,
      toDate: ledger.toDate,
      openingBalance: ledger.openingBalance,
      openingRemark: ledger.openingRemark,
      showOpeningRow: ledger.showOpeningRow,
      rows: computed.rows,
      totalDebit: computed.totalDebit,
      totalCredit: computed.totalCredit,
      closingBalance: computed.closingBalance,
    });
  };

  const handleExportBackup = () => {
    const payload = {
      app: 'INFINITY LEDGER — Global Business Accounting',
      version: 2,
      exportedAt: new Date().toISOString(),
      store,
      financeSettings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `infinity-ledger-backup-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSessionMutationCount(0);
    setBackupPromptSnoozedAt(0);
    setSaveLabel('Backup downloaded');
  };

  const handleImportBackup = async (file: File) => {
    if (isReadOnly) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        store?: Partial<MultiLedgerStore>;
        ledgers?: LedgerDocument[];
        activeLedgerId?: string;
      };
      const candidate = parsed.store ?? parsed;
      if (
        !candidate ||
        !Array.isArray(candidate.ledgers) ||
        candidate.ledgers.length === 0
      ) {
        setAiError('Invalid backup file. Please select a ledger backup JSON file.');
        return;
      }

      const validLedgers: LedgerDocument[] = candidate.ledgers.filter(
        (item): item is LedgerDocument =>
          Boolean(
            item &&
              typeof item.id === 'string' &&
              typeof item.company === 'string' &&
              Array.isArray(item.entries)
          )
      );

      if (validLedgers.length === 0) {
        setAiError('No valid ledgers found inside the backup file.');
        return;
      }

      const activeExists = validLedgers.some(
        (l) => l.id === candidate.activeLedgerId
      );
      dispatchLocalMutation({
        type: 'REPLACE_STORE',
        store: {
          activeLedgerId: activeExists
            ? String(candidate.activeLedgerId)
            : validLedgers[0].id,
          ledgers: validLedgers,
        },
      });
      resetSearchFilters();
      setActiveCell(null);
      setConfirmClear(false);
      setAiSuggestion(null);
      setAiError(null);
      setSaveLabel('Backup restored');
    } catch {
      setAiError('Could not read the backup file. Please ensure it is valid JSON.');
    }
  };

  const handleSaveStatement = async (title: string) => {
    if (isReadOnly) return;
    const snapshot = createSavedStatement({
      title,
      ledger,
      rows: computed.rows,
      totalDebit: computed.totalDebit,
      totalCredit: computed.totalCredit,
      closingBalance: computed.closingBalance,
    });
    setSavedStatements((prev) => [snapshot, ...prev]);
    if (cloudUser && activeCloudBusinessId) {
      await saveStatementToCloud(activeCloudBusinessId, snapshot);
    }
    setSaveLabel('Statement saved');
  };

  const handleOpenSavedAsLedger = (stmt: SavedStatement) => {
    if (isReadOnly) return;
    if (aiDebounceRef.current) window.clearTimeout(aiDebounceRef.current);
    aiAbortRef.current?.abort();
    const newDoc: LedgerDocument = {
      id: `ledger-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: Date.now(),
      company: stmt.company || stmt.title,
      fromDate: stmt.fromDate,
      toDate: stmt.toDate,
      openingBalance: stmt.openingBalance,
      openingRemark: stmt.openingRemark,
      showOpeningRow: stmt.showOpeningRow,
      showSpacerRow: stmt.showSpacerRow,
      numberFormat: stmt.numberFormat,
      entries: stmt.entries.map((entry, idx) => ({
        ...entry,
        id: `stmt-row-${Date.now()}-${idx + 1}`,
      })),
    };
    dispatchLocalMutation({ type: 'CREATE_LEDGER', doc: newDoc });
    resetSearchFilters();
    setActiveCell(null);
    setConfirmClear(false);
    setAiSuggestion(null);
    setAiError(null);
    setLoadingAiRowId(null);
    setSaveLabel('Saved statement opened');
  };

  const handleLoadSavedIntoCurrent = (stmt: SavedStatement) => {
    if (isReadOnly) return;
    resetSearchFilters();
    setActiveCell(null);
    setConfirmClear(false);
    setAiSuggestion(null);
    setAiError(null);
    commitChange(() => ({
      company: stmt.company,
      fromDate: stmt.fromDate,
      toDate: stmt.toDate,
      openingBalance: stmt.openingBalance,
      openingRemark: stmt.openingRemark,
      showOpeningRow: stmt.showOpeningRow,
      showSpacerRow: stmt.showSpacerRow,
      numberFormat: stmt.numberFormat,
      entries: stmt.entries.map((entry, idx) => ({
        ...entry,
        id: `restored-row-${Date.now()}-${idx + 1}`,
      })),
    }));
    setSaveLabel('Statement restored');
  };

  const handleExportSavedStatementCsv = (stmt: SavedStatement) => {
    const stmtComputed = computeLedgerStatement({
      entries: stmt.entries,
      fromDate: stmt.fromDate,
      toDate: stmt.toDate,
      openingBalance: stmt.openingBalance,
      showOpeningRow: stmt.showOpeningRow,
    });
    exportLedgerToCsv({
      company: stmt.company,
      fromDate: stmt.fromDate,
      toDate: stmt.toDate,
      openingBalance: stmt.openingBalance,
      openingRemark: stmt.openingRemark,
      showOpeningRow: stmt.showOpeningRow,
      rows: stmtComputed.rows,
      totalDebit: stmtComputed.totalDebit,
      totalCredit: stmtComputed.totalCredit,
      closingBalance: stmtComputed.closingBalance,
    });
  };

  const handleDeleteSavedStatement = async (id: string) => {
    if (isReadOnly) return;
    setSavedStatements((prev) => prev.filter((item) => item.id !== id));
    if (cloudUser && activeCloudBusinessId) {
      await deleteStatementFromCloud(activeCloudBusinessId, id);
    }
  };

  const runCsvParse = (rawText: string, dayFirst: boolean) => {
    try {
      const result = parseLedgerCsv(rawText, { dayFirst });
      setCsvParsedResult(result);
      setCsvParseError(null);
    } catch (err: unknown) {
      setCsvParsedResult(null);
      setCsvParseError(
        err instanceof Error ? err.message : 'Unable to parse CSV file.'
      );
    }
  };

  const handleImportCsvFile = async (file: File) => {
    if (isReadOnly) return;
    try {
      const text = await file.text();
      setCsvFileName(file.name);
      setCsvRawText(text);
      runCsvParse(text, csvDayFirst);
      setCsvModalOpen(true);
    } catch {
      setCsvFileName(file.name);
      setCsvRawText('');
      setCsvParsedResult(null);
      setCsvParseError('Could not read the uploaded CSV file.');
      setCsvModalOpen(true);
    }
  };

  const handleToggleCsvDayFirst = (nextDayFirst: boolean) => {
    setCsvDayFirst(nextDayFirst);
    if (csvRawText) {
      runCsvParse(csvRawText, nextDayFirst);
    }
  };

  const handleConfirmCsvImport = (mode: 'append' | 'replace') => {
    if (!csvParsedResult || isReadOnly) return;

    const importedDates = csvParsedResult.entries
      .map((e) => e.date)
      .filter(Boolean)
      .sort();
    const minImported = importedDates[0] ?? '';
    const maxImported = importedDates[importedDates.length - 1] ?? '';

    resetSearchFilters();
    setActiveCell(null);
    setConfirmClear(false);
    setAiSuggestion(null);
    setAiError(null);

    commitChange((prev) => {
      const combined =
        mode === 'append'
          ? [...prev.entries, ...csvParsedResult.entries]
          : csvParsedResult.entries;

      const sorted = sortEntriesChronologically(combined).map((entry, idx) => ({
        ...entry,
        order: idx + 1,
      }));

      let nextFromDate = prev.fromDate;
      let nextToDate = prev.toDate;

      if (mode === 'replace') {
        nextFromDate = minImported;
        nextToDate = maxImported;
      } else {
        if (nextFromDate && minImported && minImported < nextFromDate) {
          nextFromDate = minImported;
        }
        if (nextToDate && maxImported && maxImported > nextToDate) {
          nextToDate = maxImported;
        }
      }

      return {
        ...prev,
        fromDate: nextFromDate,
        toDate: nextToDate,
        openingBalance:
          mode === 'replace' && csvParsedResult.openingBalance !== undefined
            ? csvParsedResult.openingBalance
            : prev.openingBalance,
        openingRemark:
          mode === 'replace' && csvParsedResult.openingRemark !== undefined
            ? csvParsedResult.openingRemark
            : prev.openingRemark,
        entries: sorted,
      };
    });

    setCsvModalOpen(false);
    setSaveLabel(
      mode === 'append'
        ? `Added ${csvParsedResult.entries.length} CSV entries`
        : `Populated ${csvParsedResult.entries.length} CSV entries`
    );
  };

  // Multi-Business & Multi-User handlers
  const handleSignInGoogle = async () => {
    setCloudError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSwitchGoogleAccount = async () => {
    await handleSignInGoogle();
  };

  const handleShareLedger = useCallback(async (): Promise<boolean> => {
    try {
      const url = new URL(window.location.href);
      if (activeCloudBusinessId) {
        url.searchParams.set('businessId', activeCloudBusinessId);
      }
      if (store.activeLedgerId) {
        url.searchParams.set('ledgerId', store.activeLedgerId);
      }
      url.searchParams.set('module', 'ledger');
      const shareUrl = url.toString();
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      window.history.replaceState(null, '', url.pathname + url.search);
      setSaveLabel('Shareable link copied');
      return true;
    } catch {
      return false;
    }
  }, [activeCloudBusinessId, store.activeLedgerId]);

  const handleSignOut = async () => {
    await signOut(auth);
    dispatch({ type: 'REPLACE_STORE', store: createEmptyPreAuthStore() });
    setSavedStatements([]);
    setInvoices([]);
    setQuotations([]);
    setPurchaseOrders([]);
    setExpenses([]);
    setInventory([]);
    setRecurringRules([]);
    setFinanceSettings(createDefaultFinanceSettings());
    setBusinessTeamModalOpen(false);
    resetSearchFilters();
    setActiveCell(null);
    setSessionMutationCount(0);
    setBackupPromptSnoozedAt(0);
    setSaveLabel('Signed out');
  };

  const handleSelectBusiness = async (businessId: string) => {
    if (!cloudUser) return;
    setActiveCloudBizState(businessId);
    await setActiveCloudBusinessId(cloudUser.uid, businessId);
    setBusinessTeamModalOpen(false);
  };

  const handleCreateBusiness = async (name: string, operatorLabel: string) => {
    if (!cloudUser) return;
    const seedLedger = createBlankLedgerDocument(name);
    const newBizId = await createCloudBusiness({
      user: cloudUser,
      name,
      operatorLabel,
      seedLedgers: [seedLedger],
    });
    setActiveCloudBizState(newBizId);
  };

  const handleProvisionLalaLock = async () => {
    if (!cloudUser || !isLalaLockOwner) return;
    const newBizId = await createCloudBusiness({
      user: cloudUser,
      name: LALA_LOCK_COMPANY_NAME,
      operatorLabel: cloudUser.displayName || 'Owner',
      seedLedgers: [createLalaLockLedgerDocument()],
      seedStatements: [],
    });
    setActiveCloudBizState(newBizId);
  };

  const handleUpdateBusinessInfo = async (
    name: string,
    operatorLabel: string
  ) => {
    if (!cloudUser || !activeCloudBusinessId) return;
    await updateCloudBusinessInfo({
      uid: cloudUser.uid,
      businessId: activeCloudBusinessId,
      name,
      operatorLabel,
    });
  };

  const handleCompleteOnboarding = () => {
    try {
      localStorage.setItem(ONBOARDING_SEEN_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    setShowOnboarding(false);
  };

  // Module Cloud CRUD handlers
  const handleSaveInvoice = async (inv: InvoiceDoc, isNew: boolean) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await upsertCloudInvoice(activeCloudBusinessId, inv, isNew);
    setSessionMutationCount((c) => c + 1);
  };

  const handleDeleteInvoice = async (id: string) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await deleteCloudInvoice(activeCloudBusinessId, id);
  };

  const handleSaveQuotation = async (quote: QuotationDoc, isNew: boolean) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await upsertCloudQuotation(activeCloudBusinessId, quote, isNew);
  };

  const handleDeleteQuotation = async (id: string) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await deleteCloudQuotation(activeCloudBusinessId, id);
  };

  const handleSavePurchaseOrder = async (po: PurchaseOrderDoc, isNew: boolean) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await upsertCloudPurchaseOrder(activeCloudBusinessId, po, isNew);
    setSessionMutationCount((c) => c + 1);
  };

  const handleDeletePurchaseOrder = async (id: string) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await deleteCloudPurchaseOrder(activeCloudBusinessId, id);
  };

  const handleReceiveAndConvertPurchaseOrder = async (
    po: PurchaseOrderDoc,
    options: ReceivePoOptions
  ): Promise<ReceivePoResult> => {
    if (!activeCloudBusinessId || isReadOnly) {
      throw new Error('Read-only access cannot receive purchase orders.');
    }

    const billNo =
      po.poNo.replace(/^PO-/i, 'PB-') !== po.poNo
        ? po.poNo.replace(/^PO-/i, 'PB-')
        : `PB-${Date.now().toString().slice(-4)}`;

    const receivedDate = options.receivedDate || todayIso();
    const dueDaysDate = new Date(`${receivedDate}T00:00:00`);
    if (!Number.isNaN(dueDaysDate.getTime())) {
      dueDaysDate.setDate(dueDaysDate.getDate() + 15);
    }
    const defaultDueDate = !Number.isNaN(dueDaysDate.getTime())
      ? new Date(dueDaysDate.getTime() - dueDaysDate.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 10)
      : receivedDate;

    const newBill: InvoiceDoc = {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      invoiceNo: billNo,
      kind: 'purchase_bill',
      partyName: po.supplierName,
      date: receivedDate,
      dueDate: defaultDueDate,
      currency: po.currency,
      taxName: po.taxName,
      taxRate: po.taxRate,
      status: 'unpaid',
      notes: po.notes
        ? `${po.notes} (Received against ${po.poNo})`
        : `Converted from Purchase Order ${po.poNo}`,
      lineItems: po.lineItems,
      subtotal: po.subtotal,
      discountAmount: po.discountAmount || 0,
      taxAmount: po.taxAmount,
      total: po.total,
      paidAmount: 0,
      poNumber: po.poNo,
      deliveryTerms: po.deliveryTerms || (po.warehouse ? `Warehouse: ${po.warehouse}` : ''),
      paymentTerms: po.paymentTerms || '',
      postedLedgerId: '',
      updatedAt: Date.now(),
    };

    await upsertCloudInvoice(activeCloudBusinessId, newBill, true);

    // Automatically restock Inventory SKUs & optionally create missing SKUs
    const workingInventory = [...inventory];
    let updatedSkuCount = 0;
    let createdSkuCount = 0;

    for (const line of po.lineItems) {
      const addQty = Math.max(0, Number(line.qty) || 0);
      if (addQty <= 0) continue;

      let matched: InventoryItem | undefined;
      if (line.inventoryItemId) {
        matched = workingInventory.find((it) => it.id === line.inventoryItemId);
      }
      if (!matched && line.sku && line.sku.trim()) {
        const skuLower = line.sku.trim().toLowerCase();
        matched = workingInventory.find((it) => it.sku.trim().toLowerCase() === skuLower);
      }
      if (!matched && line.description.trim()) {
        const descLower = line.description.trim().toLowerCase();
        matched = workingInventory.find((it) => it.name.trim().toLowerCase() === descLower);
      }

      if (matched) {
        const updatedItem: InventoryItem = {
          ...matched,
          stock: Math.round((matched.stock + addQty) * 1000) / 1000,
          unitPrice: line.rate > 0 ? line.rate : matched.unitPrice,
          updatedAt: Date.now(),
        };
        await upsertCloudInventoryItem(activeCloudBusinessId, updatedItem, false);
        const idx = workingInventory.findIndex((it) => it.id === matched.id);
        if (idx >= 0) workingInventory[idx] = updatedItem;
        updatedSkuCount += 1;
      } else if (options.autoCreateMissingSkus && line.description.trim()) {
        const newItem: InventoryItem = {
          id: `sku-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sku:
            (line.sku || '').trim() ||
            `SKU-${Date.now().toString().slice(-4)}-${createdSkuCount + 1}`,
          name: line.description.trim(),
          category: 'Purchased Goods',
          stock: Math.round(addQty * 1000) / 1000,
          minStock: Math.max(1, Math.round(addQty * 0.2)),
          unit: (line.unit || 'pcs').trim() || 'pcs',
          unitPrice: Math.max(0, Number(line.rate) || 0),
          currency: po.currency || baseCurrency,
          updatedAt: Date.now(),
        };
        await upsertCloudInventoryItem(activeCloudBusinessId, newItem, true);
        workingInventory.push(newItem);
        createdSkuCount += 1;
      }
    }

    await upsertCloudPurchaseOrder(
      activeCloudBusinessId,
      {
        ...po,
        status: 'billed',
        receivedDate,
        convertedBillId: newBill.id,
        updatedAt: Date.now(),
      },
      false
    );

    setSessionMutationCount((c) => c + 1);
    setSaveLabel(`${po.poNo} received & converted to ${newBill.invoiceNo}`);

    return {
      bill: newBill,
      updatedSkuCount,
      createdSkuCount,
    };
  };

  const handleConvertQuoteToInvoice = async (
    quote: QuotationDoc,
    targetKind: InvoiceKind = 'tax'
  ): Promise<InvoiceDoc> => {
    if (!activeCloudBusinessId || isReadOnly) {
      throw new Error('Read-only access cannot convert quotations.');
    }
    const prefixMap: Record<InvoiceKind, string> = {
      tax: 'INV',
      commercial: 'CINV',
      proforma: 'PI',
      challan: 'DC',
      credit_note: 'CN',
      debit_note: 'DN',
      purchase_bill: 'PB',
      recurring: 'RINV',
    };
    const prefix = prefixMap[targetKind] || 'INV';
    const nextNo =
      quote.quoteNo.replace(/^(QT|EST|RFQ|WO)-/i, `${prefix}-`) ||
      `${prefix}-${Date.now().toString().slice(-4)}`;

    const newInvoice: InvoiceDoc = {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      invoiceNo: nextNo,
      kind: targetKind,
      partyName: quote.partyName,
      date: todayIso(),
      dueDate: quote.validUntil || todayIso(),
      currency: quote.currency,
      taxName: quote.taxName,
      taxRate: targetKind === 'challan' ? 0 : quote.taxRate,
      status: 'unpaid',
      notes: quote.notes || `Converted from ${quote.quoteNo}`,
      lineItems: quote.lineItems,
      subtotal: quote.subtotal,
      discountAmount: quote.discountAmount || 0,
      taxAmount: targetKind === 'challan' ? 0 : quote.taxAmount,
      total:
        targetKind === 'challan'
          ? Math.max(0, quote.subtotal - (quote.discountAmount || 0))
          : quote.total,
      paidAmount: 0,
      poNumber: quote.quoteNo,
      deliveryTerms: quote.deliveryTerms || '',
      paymentTerms: quote.paymentTerms || '',
      postedLedgerId: '',
      updatedAt: Date.now(),
    };
    await upsertCloudInvoice(activeCloudBusinessId, newInvoice, true);
    await upsertCloudQuotation(
      activeCloudBusinessId,
      {
        ...quote,
        status: 'converted',
        convertedInvoiceId: newInvoice.id,
        updatedAt: Date.now(),
      },
      false
    );
    return newInvoice;
  };

  const handlePostInvoiceToLedger = async (inv: InvoiceDoc, targetLedgerId: string) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    const targetLedger = latestStoreRef.current.ledgers.find((l) => l.id === targetLedgerId);
    if (!targetLedger) {
      throw new Error('Selected party ledger was not found.');
    }
    const candidateId = `inv-post-${inv.id}`;
    if (!targetLedger.entries.some((e) => e.id === candidateId)) {
      const baseAmt = convertCurrencyAmount(
        inv.total,
        inv.currency || baseCurrency,
        baseCurrency,
        financeSettings.exchangeRates
      );
      const rounded = String(Math.round(baseAmt * 100) / 100);
      const isCreditSide = inv.kind === 'credit_note' || inv.kind === 'purchase_bill';
      const itemSummary = inv.lineItems
        .slice(0, 2)
        .map((li) => li.description)
        .filter(Boolean)
        .join(', ');

      dispatchLocalMutation({
        type: 'APPLY_RECURRING_ENTRIES',
        items: [
          {
            ledgerId: targetLedgerId,
            entry: {
              id: candidateId,
              date: inv.date || todayIso(),
              invNo: inv.invoiceNo,
              narration: itemSummary
                ? `${inv.kind.replace('_', ' ').toUpperCase()}: ${itemSummary}`
                : `${inv.kind.replace('_', ' ').toUpperCase()} (${inv.partyName})`,
              debit: isCreditSide ? '' : rounded,
              credit: isCreditSide ? rounded : '',
              remark: inv.notes || inv.paymentTerms || inv.poNumber || '',
            },
          },
        ],
        now: Date.now(),
      });
    }

    await upsertCloudInvoice(
      activeCloudBusinessId,
      {
        ...inv,
        postedLedgerId: targetLedgerId,
        updatedAt: Date.now(),
      },
      false
    );
    setSaveLabel(`Posted ${inv.invoiceNo} to ${targetLedger.company}`);
  };

  const handleSaveExpense = async (exp: ExpenseDoc, isNew: boolean) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await upsertCloudExpense(activeCloudBusinessId, exp, isNew);
    setSessionMutationCount((c) => c + 1);
  };

  const handleDeleteExpense = async (id: string) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await deleteCloudExpense(activeCloudBusinessId, id);
  };

  const handleBulkPostExpensesToLedger = async (
    expensesToPost: ExpenseDoc[],
    targetLedgerId: string
  ) => {
    if (isReadOnly || expensesToPost.length === 0) return;
    const targetLedger = latestStoreRef.current.ledgers.find(
      (l) => l.id === targetLedgerId
    );
    if (!targetLedger) {
      throw new Error('Selected party ledger was not found.');
    }
    const existingIds = new Set(targetLedger.entries.map((e) => e.id));
    const items: Array<{ ledgerId: string; entry: Omit<LedgerEntry, 'order'> }> = [];
    for (const exp of expensesToPost) {
      const candidateId = `exp-post-${exp.id}`;
      if (existingIds.has(candidateId)) continue;
      const baseAmt = convertCurrencyAmount(
        exp.amount,
        exp.currency || baseCurrency,
        baseCurrency,
        financeSettings.exchangeRates
      );
      items.push({
        ledgerId: targetLedgerId,
        entry: {
          id: candidateId,
          date: exp.date || todayIso(),
          narration: exp.vendor
            ? `EXPENSE: ${exp.vendor.toUpperCase()} (${exp.category})`
            : `EXPENSE: ${exp.category.toUpperCase()}`,
          invNo: '',
          remark: exp.notes || exp.category,
          expenseCategory: exp.category,
          debit: String(Math.round(baseAmt * 100) / 100),
          credit: '',
          receiptImage: exp.receiptImage,
        },
      });
    }
    if (items.length > 0) {
      dispatchLocalMutation({
        type: 'APPLY_RECURRING_ENTRIES',
        items,
        now: Date.now(),
      });
      setSaveLabel(`Posted ${items.length} expense(s) to ${targetLedger.company}`);
    }
  };

  const handleSaveInventoryItem = async (item: InventoryItem, isNew: boolean) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await upsertCloudInventoryItem(activeCloudBusinessId, item, isNew);
  };

  const handleDeleteInventoryItem = async (id: string) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await deleteCloudInventoryItem(activeCloudBusinessId, id);
  };

  const handleSaveRecurringRule = async (rule: RecurringRule, isNew: boolean) => {
    if (!activeCloudBusinessId || !cloudUser || isReadOnly) return;

    // Ensure the target ledger exists in Firestore before recurring rule create/update passes security rules
    if (
      lastCloudStoreRef.current &&
      lastCloudStoreRef.current !== latestStoreRef.current
    ) {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }
      const nextStoreSnapshot = latestStoreRef.current;
      await syncLedgerDiffToCloud({
        businessId: activeCloudBusinessId,
        user: cloudUser,
        prevStore: lastCloudStoreRef.current,
        nextStore: nextStoreSnapshot,
        syncedLedgerEntryIds: syncedLedgerEntryIdsRef.current,
      });
      lastCloudStoreRef.current = nextStoreSnapshot;
      hasPendingLocalSyncRef.current = false;
      setSaveLabel('Synced to Cloud DB');
    }

    await upsertCloudRecurringRule(activeCloudBusinessId, rule, isNew);

    const today = todayIso();
    if (rule.active && rule.nextRunDate <= today && (!rule.endDate || rule.nextRunDate <= rule.endDate)) {
      await runDueRecurringRules([rule]);
    }
  };

  const handleDeleteRecurringRule = async (ruleId: string) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    await deleteCloudRecurringRule(activeCloudBusinessId, ruleId);
  };

  const handlePostRecurringRuleNow = async (rule: RecurringRule): Promise<number> => {
    if (!activeCloudBusinessId || isReadOnly) return 0;

    const targetLedger = latestStoreRef.current.ledgers.find((l) => l.id === rule.ledgerId);
    if (!targetLedger) {
      throw new Error('Target party ledger no longer exists.');
    }

    const targetDate =
      rule.nextRunDate && /^\d{4}-\d{2}-\d{2}$/.test(rule.nextRunDate)
        ? rule.nextRunDate
        : todayIso();
    const startMatch = rule.startDate.match(/^\d{4}-\d{2}-(\d{2})$/);
    const anchorDay = startMatch ? Number(startMatch[1]) : undefined;
    const nextSeq = (rule.generatedCount || 0) + 1;
    const entry = buildRecurringLedgerEntry(rule, targetDate, nextSeq);

    if (targetLedger.entries.some((e) => e.id === entry.id)) {
      return 0;
    }

    dispatchLocalMutation({
      type: 'APPLY_RECURRING_ENTRIES',
      items: [{ ledgerId: rule.ledgerId, entry }],
      now: Date.now(),
    });

    await upsertCloudRecurringRule(
      activeCloudBusinessId,
      {
        ...rule,
        nextRunDate: advanceRecurringDate(targetDate, rule.frequency, anchorDay),
        lastGeneratedDate: targetDate,
        generatedCount: nextSeq,
        updatedAt: Date.now(),
      },
      false
    );

    return 1;
  };

  const handleSaveFinanceSettings = async (next: FinanceSettings) => {
    if (!activeCloudBusinessId || isReadOnly) return;
    setFinanceSettings(next);
    await saveCloudFinanceSettings(activeCloudBusinessId, next);
  };

  // Strict Auth Gate: before Google Sign-In, NEVER render any business data or ledger UI
  if (authLoading || !cloudUser) {
    return (
      <>
        {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}
        <AuthGateScreen
          authLoading={authLoading}
          signingIn={signingIn}
          error={cloudError}
          theme={theme}
          onToggleTheme={() =>
            setTheme((prev) => (prev === 'pastel' ? 'dark' : 'pastel'))
          }
          onSignInGoogle={handleSignInGoogle}
        />
      </>
    );
  }

  const businessName = currentBusinessSummary?.name || 'My Business';
  const isDedicatedSubModule =
    activeModule !== 'home' && activeModule !== 'ledger' && activeModule !== 'analytics';

  const renderDedicatedModule = () => {
    switch (activeModule) {
      case 'invoices':
        return (
          <InvoicesModule
            businessName={businessName}
            invoices={invoices}
            financeSettings={financeSettings}
            partyNames={partyNames}
            inventory={inventory}
            ledgers={store.ledgers.map((l) => ({ id: l.id, company: l.company }))}
            readOnly={isReadOnly}
            onBackHome={() => handleSelectModule('home')}
            onSaveInvoice={handleSaveInvoice}
            onDeleteInvoice={handleDeleteInvoice}
            onPostToLedger={handlePostInvoiceToLedger}
          />
        );
      case 'quotations':
        return (
          <QuotationsModule
            businessName={businessName}
            quotations={quotations}
            financeSettings={financeSettings}
            partyNames={partyNames}
            inventory={inventory}
            readOnly={isReadOnly}
            onBackHome={() => handleSelectModule('home')}
            onSaveQuotation={handleSaveQuotation}
            onDeleteQuotation={handleDeleteQuotation}
            onConvertToInvoice={handleConvertQuoteToInvoice}
          />
        );
      case 'purchaseOrders':
        return (
          <PurchaseOrdersModule
            businessName={businessName}
            purchaseOrders={purchaseOrders}
            financeSettings={financeSettings}
            partyNames={partyNames}
            supplierNames={expenses.map((e) => e.vendor).filter(Boolean)}
            inventory={inventory}
            readOnly={isReadOnly}
            onBackHome={() => handleSelectModule('home')}
            onSavePurchaseOrder={handleSavePurchaseOrder}
            onDeletePurchaseOrder={handleDeletePurchaseOrder}
            onReceiveAndConvertToBill={handleReceiveAndConvertPurchaseOrder}
            onOpenInvoices={() => handleSelectModule('invoices')}
            onOpenInventory={() => handleSelectModule('inventory')}
          />
        );
      case 'cashbook':
        return (
          <CashbookModule
            ledgers={store.ledgers}
            expenses={expenses}
            baseCurrency={baseCurrency}
            numberFormat={ledger.numberFormat}
            readOnly={isReadOnly}
            onBackHome={() => handleSelectModule('home')}
            onOpenAddEntry={(kind) => openAddSheet(kind)}
            onPreviewReceipt={(src, title) => setReceiptPreview({ src, title })}
          />
        );
      case 'expenses':
        return (
          <ExpensesModule
            ledgers={store.ledgers}
            expenses={expenses}
            financeSettings={financeSettings}
            readOnly={isReadOnly}
            autoSuggestCategory={autoSuggestCategory}
            onToggleAutoSuggestCategory={() => setAutoSuggestCategory((prev) => !prev)}
            onBackHome={() => handleSelectModule('home')}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
            onBulkPostToLedger={handleBulkPostExpensesToLedger}
            onSaveFinanceSettings={handleSaveFinanceSettings}
            onPreviewReceipt={(src, title) => setReceiptPreview({ src, title })}
          />
        );
      case 'inventory':
        return (
          <InventoryModule
            inventory={inventory}
            financeSettings={financeSettings}
            readOnly={isReadOnly}
            onBackHome={() => handleSelectModule('home')}
            onSaveItem={handleSaveInventoryItem}
            onDeleteItem={handleDeleteInventoryItem}
          />
        );
      case 'recurring':
        return (
          <RecurringModule
            ledgers={store.ledgers}
            activeLedgerId={store.activeLedgerId}
            recurringRules={recurringRules}
            financeSettings={financeSettings}
            readOnly={isReadOnly}
            onBackHome={() => handleSelectModule('home')}
            onSaveRule={handleSaveRecurringRule}
            onDeleteRule={handleDeleteRecurringRule}
            onPostRuleNow={handlePostRecurringRuleNow}
            onRunDueRulesNow={() => runDueRecurringRules(recurringRules)}
            onOpenLedger={(id) => {
              handleSelectLedger(id);
              handleSelectModule('ledger');
            }}
          />
        );
      case 'reports':
        return (
          <ReportsModule
            businessName={businessName}
            ledgers={store.ledgers}
            invoices={invoices}
            expenses={expenses}
            financeSettings={financeSettings}
            numberFormat={ledger.numberFormat}
            onBackHome={() => handleSelectModule('home')}
          />
        );
      case 'reminders':
        return (
          <RemindersModule
            businessName={businessName}
            ledgers={store.ledgers}
            invoices={invoices}
            baseCurrency={baseCurrency}
            numberFormat={ledger.numberFormat}
            onBackHome={() => handleSelectModule('home')}
          />
        );
      case 'currency':
        return (
          <MultiCurrencyModule
            financeSettings={financeSettings}
            readOnly={isReadOnly}
            onBackHome={() => handleSelectModule('home')}
            onSaveSettings={handleSaveFinanceSettings}
          />
        );
      case 'tax':
        return (
          <TaxSettingsModule
            financeSettings={financeSettings}
            readOnly={isReadOnly}
            onBackHome={() => handleSelectModule('home')}
            onSaveSettings={handleSaveFinanceSettings}
          />
        );
      case 'backup':
        return (
          <CloudBackupModule
            businessName={businessName}
            isOnline={isOnline}
            isCloudSignedIn={Boolean(cloudUser)}
            saveLabel={saveLabel}
            savedStatementsCount={savedStatements.length}
            readOnly={isReadOnly}
            onBackHome={() => handleSelectModule('home')}
            onOpenSavedStatements={() => setStatementsModalOpen(true)}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onExportCsv={handleExportCsv}
          />
        );
      case 'masterAdmin':
        if (!effectiveMasterAdmin) return null;
        return (
          <MasterAdminModule
            user={cloudUser}
            isMasterAdmin={effectiveMasterAdmin}
            masterAdminConfig={masterAdminConfig}
            onOpenBusiness={async (bizId) => {
              await handleSelectBusiness(bizId);
              handleSelectModule('ledger');
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="surface-ambient-band min-h-screen overflow-x-hidden pb-24 text-slate-900 dark:text-slate-100 md:pb-8">
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}

      {!showSplash && showOnboarding && (
        <OnboardingGuideCard
          onComplete={handleCompleteOnboarding}
          onOpenBusinessTeam={() => setBusinessTeamModalOpen(true)}
        />
      )}

      <TopBar
        company={ledger.company}
        businessName={businessName}
        greetingName={greetingName}
        userEmail={cloudUser.email}
        userPhotoUrl={cloudUser.photoURL}
        isCloudSignedIn={Boolean(cloudUser)}
        isMasterAdmin={effectiveMasterAdmin}
        pendingInvitesCount={incomingInvites.length}
        saveLabel={saveLabel}
        isOnline={isOnline}
        theme={theme}
        activeModule={activeModule}
        canUndo={undoStack.length > 0 && !isReadOnly}
        onUndo={handleUndo}
        onSelectModule={handleSelectModule}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'pastel' ? 'dark' : 'pastel'))
        }
        onOpenBusinessTeam={() => setBusinessTeamModalOpen(true)}
        onSwitchGoogleAccount={() => void handleSwitchGoogleAccount()}
        onSignOut={() => void handleSignOut()}
        onOpenGuide={() => setShowOnboarding(true)}
        onPrint={() => setPrintModalOpen(true)}
        onExportCsv={handleExportCsv}
      />

      <div className="mx-auto flex max-w-[1440px] items-start">
        <DesktopSidebar
          activeModule={activeModule}
          collapsed={sidebarCollapsed}
          isCloudSignedIn={Boolean(cloudUser)}
          isMasterAdmin={effectiveMasterAdmin}
          overBudgetCount={budgetSummary.exceededCategories.length}
          lowStockCount={inventory.filter((i) => i.stock <= i.minStock).length}
          pendingPoCount={
            purchaseOrders.filter(
              (p) => p.status === 'ordered' || p.status === 'in_transit'
            ).length
          }
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onSelectModule={handleSelectModule}
          onOpenBusinessTeam={() => setBusinessTeamModalOpen(true)}
        />

        <main className="min-w-0 flex-1 px-3.5 py-4 sm:px-6 sm:py-6">
        {membershipsLoading && cloudMemberships.length === 0 ? (
          <div className="card-elevated my-8 flex flex-col items-center justify-center gap-3 rounded-3xl p-10 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-blue-700 dark:text-blue-400" />
            <div className="font-display text-base font-bold text-slate-900 dark:text-white">
              Loading your business workspace...
            </div>
            <p className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Syncing your Cloud Firestore ledgers and verifying your Owner / Editor permissions.
            </p>
          </div>
        ) : (
          <>
            {cloudError && (
              <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
                <span>{cloudError}</span>
                <button
                  type="button"
                  onClick={() => setCloudError(null)}
                  className="font-bold underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {isReadOnly && (
              <div className="no-print mb-4 flex items-center gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-900 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-200">
                <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  You are viewing <strong>{currentBusinessSummary?.name}</strong> with
                  Read-Only (Viewer) permission. Ask the Business Owner for Editor access to
                  add or modify entries.
                </span>
              </div>
            )}

            {budgetSummary.exceededCategories.length > 0 &&
              activeModule !== 'expenses' &&
              dismissedBudgetAlertSig !== budgetAlertSig && (
                <div
                  role="alert"
                  className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-800/80 dark:bg-red-950/50 dark:text-red-100"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-bold">
                        Monthly Budget Limit Exceeded ({budgetSummary.monthLabel}):{' '}
                      </span>
                      <span>
                        {budgetSummary.exceededCategories
                          .map(
                            (b) =>
                              `${b.category} (${baseCurrencySym} ${Math.round(b.spent).toLocaleString('en-US')} / ${baseCurrencySym} ${Math.round(b.limit ?? 0).toLocaleString('en-US')})`
                          )
                          .join(', ')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSelectModule('expenses')}
                      className="rounded-lg bg-red-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-800 cursor-pointer"
                    >
                      Review Budgets
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedBudgetAlertSig(budgetAlertSig)}
                      className="font-bold text-red-800 underline hover:text-red-950 dark:text-red-200 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

            {sessionMutationCount - backupPromptSnoozedAt >= 8 && !isReadOnly && (
              <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-100">
                <div className="flex items-center gap-2.5">
                  <HardDriveDownload
                    className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-bold">Local Safety Backup Recommended:</strong>{' '}
                    You have made {sessionMutationCount} accounting updates this session. Save an offline JSON snapshot for extra peace of mind.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Download JSON Backup
                  </button>
                  <button
                    type="button"
                    onClick={() => setBackupPromptSnoozedAt(sessionMutationCount)}
                    className="font-bold text-emerald-800 underline hover:text-emerald-950 dark:text-emerald-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Remind Later
                  </button>
                </div>
              </div>
            )}

            {isDedicatedSubModule ? (
              renderDedicatedModule()
            ) : (
              <>
                {/* Mobile Native App Shell (<768px) */}
                <MobileAppView
                  activeTab={mobileTab}
                  onTabChange={handleMobileTabChange}
                  onSelectModule={handleSelectModule}
                  ledger={ledger}
                  ledgers={store.ledgers}
                  activeLedgerId={store.activeLedgerId}
                  businessName={businessName}
                  isCloudSignedIn={Boolean(cloudUser)}
                  isMasterAdmin={effectiveMasterAdmin}
                  isOnline={isOnline}
                  pendingInvitesCount={incomingInvites.length}
                  saveLabel={saveLabel}
                  readOnly={isReadOnly}
                  rows={computed.rows}
                  unfilteredRowCount={computed.unfilteredRowCount}
                  totalDebit={computed.totalDebit}
                  totalCredit={computed.totalCredit}
                  closingBalance={computed.closingBalance}
                  invoices={invoices}
                  quotations={quotations}
                  purchaseOrders={purchaseOrders}
                  expenses={expenses}
                  inventory={inventory}
                  recurringCount={recurringRules.filter((r) => r.active).length}
                  overBudgetCount={budgetSummary.exceededCategories.length}
                  financeSettings={financeSettings}
                  viewMode={viewMode}
                  filters={searchFilters}
                  autoCategorize={autoCategorize}
                  autoSuggestCategory={autoSuggestCategory}
                  autoSortByDate={autoSortByDate}
                  canUndo={undoStack.length > 0 && !isReadOnly}
                  canRedo={redoStack.length > 0 && !isReadOnly}
                  confirmClear={confirmClear}
                  loadingAiRowId={loadingAiRowId}
                  highlightedRowId={highlightedRowId}
                  narrationSuggestions={narrationSuggestions}
                  savedStatementsCount={savedStatements.length}
                  onViewModeChange={setViewMode}
                  onFiltersChange={setSearchFilters}
                  onOpenAddSheet={openAddSheet}
                  onOpenBusinessTeam={() => setBusinessTeamModalOpen(true)}
                  onOpenGuide={() => setShowOnboarding(true)}
                  onOpenSavedStatements={() => setStatementsModalOpen(true)}
                  onOpenQr={() => setQrModalOpen(true)}
                  onShareLedger={handleShareLedger}
                  onPreviewReceipt={(src, title) => setReceiptPreview({ src, title })}
                  onPrint={() => setPrintModalOpen(true)}
                  onExportCsv={handleExportCsv}
                  onImportCsv={handleImportCsvFile}
                  onExportBackup={handleExportBackup}
                  onImportBackup={handleImportBackup}
                  onSelectLedger={handleSelectLedger}
                  onCreateLedger={handleCreateLedger}
                  onDeleteLedger={handleDeleteLedger}
                  onCompanyChange={(val) =>
                    commitChange((prev) => ({ ...prev, company: val }), true)
                  }
                  onFromDateChange={(val) =>
                    commitChange((prev) => ({ ...prev, fromDate: val }))
                  }
                  onToDateChange={(val) =>
                    commitChange((prev) => ({ ...prev, toDate: val }))
                  }
                  onOpeningBalanceChange={(val) =>
                    commitChange((prev) => ({ ...prev, openingBalance: val }), true)
                  }
                  onOpeningRemarkChange={(val) =>
                    commitChange((prev) => ({ ...prev, openingRemark: val }), true)
                  }
                  onToggleOpeningRow={() =>
                    commitChange((prev) => ({
                      ...prev,
                      showOpeningRow: !prev.showOpeningRow,
                    }))
                  }
                  onToggleAutoCategorize={() => setAutoCategorize((prev) => !prev)}
                  onToggleAutoSuggestCategory={() =>
                    setAutoSuggestCategory((prev) => !prev)
                  }
                  onToggleAutoSortByDate={handleToggleAutoSortByDate}
                  onNumberFormatChange={(mode: NumberFormatMode) =>
                    commitChange((prev) => ({ ...prev, numberFormat: mode }))
                  }
                  onApplyPresetRange={handleApplyPresetRange}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onResetSample={handleResetSample}
                  onRequestClear={() => !isReadOnly && setConfirmClear(true)}
                  onConfirmClear={handleConfirmClear}
                  onCancelClear={() => setConfirmClear(false)}
                  onUpdateEntry={handleUpdateEntry}
                  onDeleteEntry={handleDeleteEntry}
                  onInsertBelow={handleInsertBelow}
                  onMoveSameDate={handleMoveSameDate}
                  onRequestAiSuggest={handleRequestAiSuggest}
                />

                {/* Desktop & Tablet Workspace (>=768px) */}
                <div className="hidden md:block">
                  {activeModule === 'home' && (
                    <HomeDashboard
                      ledgers={store.ledgers}
                      activeLedgerId={store.activeLedgerId}
                      invoices={invoices}
                      quotations={quotations}
                      purchaseOrders={purchaseOrders}
                      expenses={expenses}
                      inventory={inventory}
                      recurringCount={recurringRules.filter((r) => r.active).length}
                      overBudgetCount={budgetSummary.exceededCategories.length}
                      financeSettings={financeSettings}
                      numberFormat={ledger.numberFormat}
                      readOnly={isReadOnly}
                      isOnline={isOnline}
                      isCloudSignedIn={Boolean(cloudUser)}
                      isMasterAdmin={effectiveMasterAdmin}
                      onSelectModule={handleSelectModule}
                      onSelectLedgerAndOpen={(id) => {
                        handleSelectLedger(id);
                        handleSelectModule('ledger');
                      }}
                      onOpenAddSheet={openAddSheet}
                      onOpenBusinessTeam={() => setBusinessTeamModalOpen(true)}
                      onPreviewReceipt={(src, title) => setReceiptPreview({ src, title })}
                    />
                  )}

                  {activeModule === 'analytics' && (
                    <AnalyticsView
                      ledgers={store.ledgers}
                      invoices={invoices}
                      expenses={expenses}
                      financeSettings={financeSettings}
                      readOnly={isReadOnly}
                      onOpenAddSheet={() => openAddSheet('debit')}
                    />
                  )}

                  {activeModule === 'ledger' && (
                    <>
                      <QuickSummaryCard
                        entries={ledger.entries}
                        numberFormat={ledger.numberFormat}
                        baseCurrency={baseCurrency}
                      />

                      <LedgerSwitcher
                        ledgers={store.ledgers}
                        activeLedgerId={store.activeLedgerId}
                        onSelectLedger={handleSelectLedger}
                        onCreateLedger={handleCreateLedger}
                        onDeleteLedger={handleDeleteLedger}
                      />

                      <OverviewDeck
                        fromDate={ledger.fromDate}
                        toDate={ledger.toDate}
                        openingBalance={ledger.openingBalance}
                        totalDebit={computed.totalDebit}
                        totalCredit={computed.totalCredit}
                        closingBalance={computed.closingBalance}
                        entryCount={computed.rows.length}
                        numberFormat={ledger.numberFormat}
                        baseCurrency={baseCurrency}
                        readOnly={isReadOnly}
                        onAddRow={() => openAddSheet('debit')}
                        onPrint={() => setPrintModalOpen(true)}
                      />

                      <StatementControls
                        company={ledger.company}
                        fromDate={ledger.fromDate}
                        toDate={ledger.toDate}
                        openingBalance={ledger.openingBalance}
                        searchQuery={searchFilters.query}
                        numberFormat={ledger.numberFormat}
                        baseCurrency={baseCurrency}
                        showOpeningRow={ledger.showOpeningRow}
                        autoCategorize={autoCategorize}
                        autoSuggestCategory={autoSuggestCategory}
                        autoSortByDate={autoSortByDate}
                        viewMode={viewMode}
                        canUndo={undoStack.length > 0 && !isReadOnly}
                        canRedo={redoStack.length > 0 && !isReadOnly}
                        confirmClear={confirmClear}
                        priorEntriesCount={computed.priorEntriesCount}
                        priorEntriesNet={computed.priorEntriesNet}
                        onCompanyChange={(val) =>
                          commitChange((prev) => ({ ...prev, company: val }), true)
                        }
                        onFromDateChange={(val) =>
                          commitChange((prev) => ({ ...prev, fromDate: val }))
                        }
                        onToDateChange={(val) =>
                          commitChange((prev) => ({ ...prev, toDate: val }))
                        }
                        onOpeningBalanceChange={(val) =>
                          commitChange((prev) => ({ ...prev, openingBalance: val }), true)
                        }
                        onSearchChange={(q) =>
                          setSearchFilters((prev) => ({ ...prev, query: q }))
                        }
                        onNumberFormatChange={(mode: NumberFormatMode) =>
                          commitChange((prev) => ({ ...prev, numberFormat: mode }))
                        }
                        onToggleOpeningRow={() =>
                          commitChange((prev) => ({
                            ...prev,
                            showOpeningRow: !prev.showOpeningRow,
                          }))
                        }
                        onToggleAutoCategorize={() => setAutoCategorize((prev) => !prev)}
                        onToggleAutoSuggestCategory={() =>
                          setAutoSuggestCategory((prev) => !prev)
                        }
                        onToggleAutoSortByDate={handleToggleAutoSortByDate}
                        onViewModeChange={setViewMode}
                        onApplyPresetRange={handleApplyPresetRange}
                        onAddRow={() => openAddSheet('debit')}
                        onUndo={handleUndo}
                        onRedo={handleRedo}
                        onPrint={() => setPrintModalOpen(true)}
                        onExportCsv={handleExportCsv}
                        onImportCsv={handleImportCsvFile}
                        onExportBackup={handleExportBackup}
                        onImportBackup={handleImportBackup}
                        onResetSample={handleResetSample}
                        onRequestClear={() => !isReadOnly && setConfirmClear(true)}
                        onConfirmClear={handleConfirmClear}
                        onCancelClear={() => setConfirmClear(false)}
                        onCarryForwardPrior={() =>
                          commitChange((prev) => ({
                            ...prev,
                            openingBalance: computed.priorEntriesNet,
                          }))
                        }
                        savedStatementsCount={savedStatements.length}
                        onOpenSavedStatements={() => setStatementsModalOpen(true)}
                        activeFilterCount={activeFilterCount}
                        onResetFilters={resetSearchFilters}
                      />

                      <SmartNarrationBanner
                        loadingRowId={loadingAiRowId}
                        suggestion={aiSuggestion}
                        error={aiError}
                        onApply={handleApplySuggestion}
                        onDismiss={() => {
                          setAiSuggestion(null);
                          setAiError(null);
                        }}
                      />

                      {viewMode === 'cards' && (
                        <LedgerCardList
                          fromDate={ledger.fromDate}
                          openingBalance={ledger.openingBalance}
                          openingRemark={ledger.openingRemark}
                          showOpeningRow={ledger.showOpeningRow}
                          numberFormat={ledger.numberFormat}
                          baseCurrency={baseCurrency}
                          rows={computed.rows}
                          unfilteredRowCount={computed.unfilteredRowCount}
                          hasActiveFilters={activeFilterCount > 0}
                          loadingAiRowId={loadingAiRowId}
                          onOpeningBalanceChange={(val) =>
                            commitChange((prev) => ({ ...prev, openingBalance: val }), true)
                          }
                          onOpeningRemarkChange={(val) =>
                            commitChange((prev) => ({ ...prev, openingRemark: val }), true)
                          }
                          onUpdateEntry={handleUpdateEntry}
                          onDeleteEntry={handleDeleteEntry}
                          onAddRow={() => openAddSheet('debit')}
                          onClearFilters={resetSearchFilters}
                          onRequestAiSuggest={handleRequestAiSuggest}
                          onPreviewReceipt={(src, title) => setReceiptPreview({ src, title })}
                        />
                      )}
                    </>
                  )}
                </div>

                {/* Statement table stays mounted for Desktop Ledger & Print/PDF across Home/Analytics/Ledger */}
                <div
                  className={
                    activeModule === 'ledger'
                      ? viewMode === 'cards'
                        ? 'hidden print:block'
                        : 'hidden md:block print:block'
                      : 'hidden print:block'
                  }
                >
                  <LedgerStatementTable
                    company={ledger.company}
                    fromDate={ledger.fromDate}
                    toDate={ledger.toDate}
                    openingBalance={ledger.openingBalance}
                    openingRemark={ledger.openingRemark}
                    showOpeningRow={ledger.showOpeningRow}
                    showSpacerRow={ledger.showSpacerRow}
                    numberFormat={ledger.numberFormat}
                    baseCurrency={baseCurrency}
                    rows={computed.rows}
                    unfilteredRowCount={computed.unfilteredRowCount}
                    filters={searchFilters}
                    availableCategories={availableFilterCategories}
                    totalDebit={computed.totalDebit}
                    totalCredit={computed.totalCredit}
                    closingBalance={computed.closingBalance}
                    activeCell={viewMode === 'table' && activeModule === 'ledger' ? activeCell : null}
                    narrationSuggestions={narrationSuggestions}
                    loadingAiRowId={loadingAiRowId}
                    onFiltersChange={setSearchFilters}
                    onSetActiveCell={setActiveCell}
                    onCompanyChange={(val) =>
                      commitChange((prev) => ({ ...prev, company: val }), true)
                    }
                    onOpeningBalanceChange={(val) =>
                      commitChange((prev) => ({ ...prev, openingBalance: val }), true)
                    }
                    onOpeningRemarkChange={(val) =>
                      commitChange((prev) => ({ ...prev, openingRemark: val }), true)
                    }
                    onUpdateEntry={handleUpdateEntry}
                    onDeleteEntry={handleDeleteEntry}
                    onInsertBelow={handleInsertBelow}
                    onMoveSameDate={handleMoveSameDate}
                    onAddFirstEntry={handleAddRow}
                    onRequestAiSuggest={handleRequestAiSuggest}
                    onSaveStatement={() => setStatementsModalOpen(true)}
                    onShareLedger={handleShareLedger}
                    onPrint={() => setPrintModalOpen(true)}
                    highlightedRowId={highlightedRowId}
                    onPreviewReceipt={(src, title) => setReceiptPreview({ src, title })}
                  />
                </div>
              </>
            )}
          </>
        )}

        <footer className="no-print mt-8 hidden items-center justify-between gap-4 rounded-2xl bg-[#16181e] px-5 py-3.5 text-xs text-slate-300 shadow-[0_14px_30px_-14px_rgba(15,23,42,0.55)] dark:bg-[#0f172a] md:flex">
          <div className="flex items-center gap-2.5 min-w-0">
            <CloudBackupSvgIcon className="h-4 w-4 shrink-0" />
            <span className="truncate font-medium">
              {cloudUser
                ? 'Synced in Cloud Firestore · Negative balances appear in parentheses'
                : 'Saved locally · Negative balances appear in parentheses'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(
              [
                { id: 'home', label: 'Home', icon: HomeNavSvgIcon },
                { id: 'ledger', label: 'Ledger', icon: LedgerNavSvgIcon },
                { id: 'analytics', label: 'Analytics', icon: AnalyticsNavSvgIcon },
              ] as const
            ).map((item) => {
              const NavIcon = item.icon;
              const isAct = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectModule(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                    isAct
                      ? 'bg-white/12 text-emerald-400 shadow-xs'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <NavIcon active={isAct} glowGradient={isAct} className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </footer>
        </main>
      </div>

      <MobileBottomNav
        activeTab={mobileTab}
        readOnly={isReadOnly}
        onTabChange={handleMobileTabChange}
        onAddRow={() => openAddSheet('debit')}
      />

      <AddEntryBottomSheet
        isOpen={addSheetOpen}
        defaultDate={
          ledger.toDate && (!ledger.fromDate || ledger.toDate >= ledger.fromDate)
            ? ledger.toDate
            : ledger.fromDate || todayIso()
        }
        defaultKind={addSheetDefaultKind}
        baseCurrency={baseCurrency}
        exchangeRates={financeSettings.exchangeRates}
        defaultTaxRate={financeSettings.taxRate}
        narrationSuggestions={narrationSuggestions}
        autoSuggestCategory={autoSuggestCategory}
        categoryBudgetSummary={budgetSummary}
        onToggleAutoSuggestCategory={() => setAutoSuggestCategory((prev) => !prev)}
        onClose={() => setAddSheetOpen(false)}
        onSaveEntry={handleSaveSheetEntry}
      />

      <ReceiptPreviewModal
        imageSrc={receiptPreview?.src ?? null}
        title={receiptPreview?.title}
        onClose={() => setReceiptPreview(null)}
      />

      <BusinessTeamModal
        isOpen={businessTeamModalOpen}
        user={cloudUser}
        authLoading={authLoading}
        cloudError={cloudError}
        businesses={businessesList}
        activeBusinessId={currentBusinessId}
        activeOperatorLabel={
          currentBusinessSummary?.operatorLabel || cloudUser.displayName || 'Owner'
        }
        activeRole={activeRole}
        members={cloudMembers}
        sentInvites={sentInvites}
        incomingInvites={incomingInvites}
        canProvisionLalaLock={Boolean(isLalaLockOwner && !hasLalaLockBusiness)}
        onProvisionLalaLock={handleProvisionLalaLock}
        onClose={() => setBusinessTeamModalOpen(false)}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSelectBusiness={handleSelectBusiness}
        onCreateBusiness={handleCreateBusiness}
        onUpdateBusinessInfo={handleUpdateBusinessInfo}
        onInviteMember={async (email, role) => {
          if (!cloudUser || !activeCloudBusinessId) return;
          await inviteBusinessMember({
            businessId: activeCloudBusinessId,
            businessName: currentBusinessSummary?.name || 'Business Workspace',
            toEmail: email,
            role,
            invitedByUser: cloudUser,
          });
        }}
        onAcceptInvite={async (invite) => {
          if (!cloudUser) return;
          await acceptBusinessInvite(invite, cloudUser);
          setActiveCloudBizState(invite.businessId);
        }}
        onDeclineInvite={declineBusinessInvite}
        onCancelSentInvite={cancelBusinessInvite}
        onChangeMemberRole={async (memberUid, role) => {
          if (!activeCloudBusinessId) return;
          await updateMemberRole({
            businessId: activeCloudBusinessId,
            memberUid,
            role,
          });
        }}
        onRemoveMember={async (memberUid) => {
          if (!activeCloudBusinessId) return;
          await removeBusinessMember({
            businessId: activeCloudBusinessId,
            memberUid,
          });
        }}
      />

      <ShareQrModal
        isOpen={qrModalOpen}
        ledger={ledger}
        onClose={() => setQrModalOpen(false)}
        onImportLedger={handleImportQrLedger}
      />

      <SavedStatementsModal
        isOpen={statementsModalOpen}
        ledger={ledger}
        currentRowCount={computed.rows.length}
        currentTotalDebit={computed.totalDebit}
        currentTotalCredit={computed.totalCredit}
        currentClosingBalance={computed.closingBalance}
        savedStatements={savedStatements}
        onClose={() => setStatementsModalOpen(false)}
        onSaveStatement={handleSaveStatement}
        onOpenAsLedger={handleOpenSavedAsLedger}
        onLoadIntoCurrent={handleLoadSavedIntoCurrent}
        onExportCsv={handleExportSavedStatementCsv}
        onDeleteStatement={handleDeleteSavedStatement}
      />

      <CsvImportModal
        isOpen={csvModalOpen}
        fileName={csvFileName}
        parsed={csvParsedResult}
        parseError={csvParseError}
        existingEntriesCount={ledger.entries.length}
        dayFirst={csvDayFirst}
        onToggleDayFirst={handleToggleCsvDayFirst}
        onClose={() => setCsvModalOpen(false)}
        onConfirmImport={handleConfirmCsvImport}
      />

      <PrintStatementModal
        isOpen={printModalOpen}
        company={ledger.company}
        businessName={businessName}
        fromDate={ledger.fromDate}
        toDate={ledger.toDate}
        openingBalance={ledger.openingBalance}
        openingRemark={ledger.openingRemark}
        showOpeningRow={ledger.showOpeningRow}
        numberFormat={ledger.numberFormat}
        baseCurrency={baseCurrency}
        rows={computed.rows}
        totalDebit={computed.totalDebit}
        totalCredit={computed.totalCredit}
        closingBalance={computed.closingBalance}
        onExportCsv={handleExportCsv}
        onClose={() => setPrintModalOpen(false)}
      />
    </div>
  );
}

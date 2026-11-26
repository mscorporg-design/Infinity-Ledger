import type {
  LocalBusinessWorkspace,
  MultiBusinessLocalStore,
} from '../types/ledger';
import { createBlankLedgerDocument, loadMultiLedgerStore } from './defaultLedger';
import { loadSavedStatements } from '../utils/savedStatements';

export const MULTI_BUSINESS_STORAGE_KEY = 'lalaLockBusinesses.v1';

export function createLocalBusinessWorkspace(
  name: string,
  operatorLabel = 'Admin'
): LocalBusinessWorkspace {
  const cleanName = name.trim() || 'My Business';
  const id = `biz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name: cleanName,
    operatorLabel: operatorLabel.trim() || 'Admin',
    store: {
      activeLedgerId: '',
      ledgers: [createBlankLedgerDocument(cleanName)],
    },
    savedStatements: [],
    updatedAt: Date.now(),
  };
}

function normalizeBusinessName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || /^lala\s*lock(\s*business|\s*\(smc-private\)\s*ltd)?$/i.test(trimmed)) {
    return 'My Business';
  }
  return name;
}

export function loadMultiBusinessLocalStore(): MultiBusinessLocalStore {
  try {
    const raw = localStorage.getItem(MULTI_BUSINESS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MultiBusinessLocalStore>;
      if (parsed && Array.isArray(parsed.businesses) && parsed.businesses.length > 0) {
        const sanitized = parsed.businesses.map((biz, idx) => {
          const fallbackStore = loadMultiLedgerStore();
          const store =
            biz.store && Array.isArray(biz.store.ledgers) && biz.store.ledgers.length > 0
              ? {
                  activeLedgerId: biz.store.ledgers.some(
                    (l) => l.id === biz.store?.activeLedgerId
                  )
                    ? (biz.store.activeLedgerId as string)
                    : biz.store.ledgers[0].id,
                  ledgers: biz.store.ledgers.map((l) => ({
                    ...l,
                    company: /^lala\s*lock\s*(\(smc-private\)\s*ltd)?$/i.test(l.company?.trim() || '')
                      ? 'MY TRADING CO. (PVT) LTD'
                      : l.company,
                  })),
                }
              : fallbackStore;
          return {
            id: typeof biz.id === 'string' && biz.id ? biz.id : `biz-${idx + 1}`,
            name:
              typeof biz.name === 'string' && biz.name.trim()
                ? normalizeBusinessName(biz.name)
                : store.ledgers[0]?.company || 'My Business',
            operatorLabel:
              typeof biz.operatorLabel === 'string' && biz.operatorLabel.trim()
                ? biz.operatorLabel
                : 'Owner',
            store,
            savedStatements: Array.isArray(biz.savedStatements) ? biz.savedStatements : [],
            updatedAt:
              typeof biz.updatedAt === 'number' && Number.isFinite(biz.updatedAt)
                ? biz.updatedAt
                : Date.now(),
          };
        });
        const activeExists = sanitized.some((b) => b.id === parsed.activeBusinessId);
        return {
          activeBusinessId: activeExists
            ? (parsed.activeBusinessId as string)
            : sanitized[0].id,
          businesses: sanitized,
        };
      }
    }
  } catch {
    // Fall through to migration from single-business store
  }

  const initialStore = loadMultiLedgerStore();
  const initialStatements = loadSavedStatements();
  const firstLedgerCompany = initialStore.ledgers[0]?.company || 'My Business';
  const defaultBiz: LocalBusinessWorkspace = {
    id: 'biz-default',
    name: normalizeBusinessName(firstLedgerCompany),
    operatorLabel: 'Owner',
    store: initialStore,
    savedStatements: initialStatements,
    updatedAt: Date.now(),
  };
  return {
    activeBusinessId: defaultBiz.id,
    businesses: [defaultBiz],
  };
}

export function persistMultiBusinessLocalStore(store: MultiBusinessLocalStore): void {
  try {
    localStorage.setItem(MULTI_BUSINESS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

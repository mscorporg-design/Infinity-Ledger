import type {
  LedgerDocument,
  LedgerEntry,
  LedgerState,
  MultiLedgerStore,
} from '../types/ledger';
import { sortEntriesChronologically } from './ledgerFormat';

export interface LedgerHistoryState {
  store: MultiLedgerStore;
  undoStack: LedgerDocument[];
  redoStack: LedgerDocument[];
  lastHistoryAt: number;
}

export type LedgerStoreAction =
  | {
      type: 'COMMIT_ACTIVE';
      updater: (prev: LedgerDocument) => LedgerState;
      coalesce?: boolean;
      now: number;
    }
  | {
      type: 'ADD_ENTRY';
      id: string;
      fallbackDate: string;
      autoSortByDate?: boolean;
      now: number;
    }
  | {
      type: 'ADD_FILLED_ENTRY';
      entry: Omit<LedgerEntry, 'order'>;
      autoSortByDate?: boolean;
      now: number;
    }
  | {
      type: 'INSERT_BELOW';
      afterId: string;
      id: string;
      fallbackDate: string;
      autoSortByDate?: boolean;
      now: number;
    }
  | {
      type: 'UPDATE_ENTRY';
      id: string;
      key: keyof LedgerEntry;
      value: string;
      autoSortByDate?: boolean;
      now: number;
    }
  | {
      type: 'SORT_ACTIVE_BY_DATE';
      now: number;
    }
  | {
      type: 'DELETE_ENTRY';
      id: string;
      now: number;
    }
  | {
      type: 'AUTO_APPLY_AI_NARRATION';
      rowId: string;
      narration: string;
      wasAutoFilled: boolean;
      now: number;
    }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'SELECT_LEDGER'; id: string }
  | { type: 'CREATE_LEDGER'; doc: LedgerDocument }
  | { type: 'IMPORT_QR_LEDGER'; doc: LedgerDocument }
  | { type: 'DELETE_LEDGER'; id: string }
  | { type: 'REPLACE_STORE'; store: MultiLedgerStore }
  | {
      type: 'APPLY_RECURRING_ENTRIES';
      items: Array<{ ledgerId: string; entry: Omit<LedgerEntry, 'order'> }>;
      now: number;
    };

export function getActiveLedgerDocument(store: MultiLedgerStore): LedgerDocument {
  return store.ledgers.find((l) => l.id === store.activeLedgerId) ?? store.ledgers[0];
}

function ensureDateRangeIncludes(
  fromDate: string,
  toDate: string,
  isoDate: string
): { fromDate: string; toDate: string } {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { fromDate, toDate };
  }
  let nextFrom = fromDate;
  let nextTo = toDate;
  if (nextFrom && isoDate < nextFrom) {
    nextFrom = isoDate;
  }
  if (nextTo && isoDate > nextTo) {
    nextTo = isoDate;
  }
  return { fromDate: nextFrom, toDate: nextTo };
}

function applyActiveUpdate(
  state: LedgerHistoryState,
  nextDoc: LedgerDocument,
  currentDoc: LedgerDocument,
  coalesce: boolean,
  now: number
): LedgerHistoryState {
  const shouldPush = !coalesce || now - state.lastHistoryAt > 800;
  return {
    store: {
      ...state.store,
      ledgers: state.store.ledgers.map((l) => (l.id === currentDoc.id ? nextDoc : l)),
    },
    undoStack: shouldPush
      ? [...state.undoStack.slice(-39), currentDoc]
      : state.undoStack,
    redoStack: shouldPush ? [] : state.redoStack,
    lastHistoryAt: shouldPush ? now : state.lastHistoryAt,
  };
}

export function createInitialHistoryState(
  store: MultiLedgerStore
): LedgerHistoryState {
  return {
    store,
    undoStack: [],
    redoStack: [],
    lastHistoryAt: 0,
  };
}

export function ledgerHistoryReducer(
  state: LedgerHistoryState,
  action: LedgerStoreAction
): LedgerHistoryState {
  switch (action.type) {
    case 'COMMIT_ACTIVE': {
      const currentDoc = getActiveLedgerDocument(state.store);
      const nextFields = action.updater(currentDoc);
      const nextDoc: LedgerDocument = {
        ...nextFields,
        id: currentDoc.id,
        updatedAt: action.now,
        entries: Array.isArray(nextFields.entries)
          ? nextFields.entries
          : currentDoc.entries,
      };
      return applyActiveUpdate(
        state,
        nextDoc,
        currentDoc,
        Boolean(action.coalesce),
        action.now
      );
    }

    case 'ADD_ENTRY': {
      const currentDoc = getActiveLedgerDocument(state.store);
      const entries = Array.isArray(currentDoc.entries) ? currentDoc.entries : [];
      const defaultDate =
        currentDoc.toDate && (!currentDoc.fromDate || currentDoc.toDate >= currentDoc.fromDate)
          ? currentDoc.toDate
          : currentDoc.fromDate || action.fallbackDate;
      const maxOrder = entries.reduce((max, e) => Math.max(max, e.order ?? 0), 0);

      const newEntry: LedgerEntry = {
        id: action.id,
        date: defaultDate,
        invNo: '',
        narration: '',
        debit: '',
        credit: '',
        remark: '',
        order: maxOrder + 1,
      };

      const { fromDate, toDate } = ensureDateRangeIncludes(
        currentDoc.fromDate,
        currentDoc.toDate,
        defaultDate
      );

      const nextEntries = [...entries, newEntry];
      const finalEntries =
        action.autoSortByDate !== false
          ? sortEntriesChronologically(nextEntries).map((item, i) => ({
              ...item,
              order: i + 1,
            }))
          : nextEntries;

      const nextDoc: LedgerDocument = {
        ...currentDoc,
        fromDate,
        toDate,
        updatedAt: action.now,
        entries: finalEntries,
      };

      return applyActiveUpdate(state, nextDoc, currentDoc, false, action.now);
    }

    case 'ADD_FILLED_ENTRY': {
      const currentDoc = getActiveLedgerDocument(state.store);
      const entries = Array.isArray(currentDoc.entries) ? currentDoc.entries : [];
      const maxOrder = entries.reduce((max, e) => Math.max(max, e.order ?? 0), 0);
      const newEntry: LedgerEntry = {
        ...action.entry,
        order: maxOrder + 1,
      };

      const { fromDate, toDate } = ensureDateRangeIncludes(
        currentDoc.fromDate,
        currentDoc.toDate,
        newEntry.date
      );

      const combined = [...entries, newEntry];
      const finalEntries =
        action.autoSortByDate !== false
          ? sortEntriesChronologically(combined).map((item, i) => ({
              ...item,
              order: i + 1,
            }))
          : combined;

      const nextDoc: LedgerDocument = {
        ...currentDoc,
        fromDate,
        toDate,
        updatedAt: action.now,
        entries: finalEntries,
      };

      return applyActiveUpdate(state, nextDoc, currentDoc, false, action.now);
    }

    case 'INSERT_BELOW': {
      const currentDoc = getActiveLedgerDocument(state.store);
      const existing = Array.isArray(currentDoc.entries) ? currentDoc.entries : [];
      const baseList =
        action.autoSortByDate !== false
          ? sortEntriesChronologically(existing).map((item, i) => ({
              ...item,
              order: i + 1,
            }))
          : existing.map((item, i) => ({ ...item, order: i + 1 }));
      const idx = baseList.findIndex((e) => e.id === action.afterId);
      const anchor = idx >= 0 ? baseList[idx] : undefined;
      const targetDate =
        anchor?.date || currentDoc.toDate || currentDoc.fromDate || action.fallbackDate;

      const newEntry: LedgerEntry = {
        id: action.id,
        date: targetDate,
        invNo: '',
        narration: '',
        debit: '',
        credit: '',
        remark: '',
        order: anchor ? anchor.order + 0.5 : baseList.length + 1,
      };

      let updatedEntries: LedgerEntry[];
      if (action.autoSortByDate !== false) {
        updatedEntries = sortEntriesChronologically([...baseList, newEntry]).map(
          (item, i) => ({ ...item, order: i + 1 })
        );
      } else {
        const insertAt = idx >= 0 ? idx + 1 : baseList.length;
        const copy: LedgerEntry[] = [...baseList];
        copy.splice(insertAt, 0, newEntry);
        updatedEntries = copy.map((item, i) => ({ ...item, order: i + 1 }));
      }

      const { fromDate, toDate } = ensureDateRangeIncludes(
        currentDoc.fromDate,
        currentDoc.toDate,
        targetDate
      );

      const nextDoc: LedgerDocument = {
        ...currentDoc,
        fromDate,
        toDate,
        updatedAt: action.now,
        entries: updatedEntries,
      };

      return applyActiveUpdate(state, nextDoc, currentDoc, false, action.now);
    }

    case 'UPDATE_ENTRY': {
      const currentDoc = getActiveLedgerDocument(state.store);
      const existing = Array.isArray(currentDoc.entries) ? currentDoc.entries : [];
      const isIsoDate =
        action.key === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(action.value);
      const range = isIsoDate
        ? ensureDateRangeIncludes(currentDoc.fromDate, currentDoc.toDate, action.value)
        : { fromDate: currentDoc.fromDate, toDate: currentDoc.toDate };

      const mappedEntries = existing.map((item) =>
        item.id === action.id ? { ...item, [action.key]: action.value } : item
      );
      const finalEntries =
        action.key === 'date' && action.autoSortByDate !== false
          ? sortEntriesChronologically(mappedEntries).map((item, i) => ({
              ...item,
              order: i + 1,
            }))
          : mappedEntries;

      const nextDoc: LedgerDocument = {
        ...currentDoc,
        fromDate: range.fromDate,
        toDate: range.toDate,
        updatedAt: action.now,
        entries: finalEntries,
      };

      return applyActiveUpdate(state, nextDoc, currentDoc, true, action.now);
    }

    case 'SORT_ACTIVE_BY_DATE': {
      const currentDoc = getActiveLedgerDocument(state.store);
      const existing = Array.isArray(currentDoc.entries) ? currentDoc.entries : [];
      const sorted = sortEntriesChronologically(existing).map((item, i) => ({
        ...item,
        order: i + 1,
      }));
      const nextDoc: LedgerDocument = {
        ...currentDoc,
        updatedAt: action.now,
        entries: sorted,
      };
      return applyActiveUpdate(state, nextDoc, currentDoc, false, action.now);
    }

    case 'DELETE_ENTRY': {
      const currentDoc = getActiveLedgerDocument(state.store);
      const existing = Array.isArray(currentDoc.entries) ? currentDoc.entries : [];
      const nextDoc: LedgerDocument = {
        ...currentDoc,
        updatedAt: action.now,
        entries: existing.filter((item) => item.id !== action.id),
      };
      return applyActiveUpdate(state, nextDoc, currentDoc, false, action.now);
    }

    case 'AUTO_APPLY_AI_NARRATION': {
      const currentDoc = getActiveLedgerDocument(state.store);
      const targetRow = currentDoc.entries.find((e) => e.id === action.rowId);
      const canOverwrite =
        targetRow &&
        (targetRow.narration.trim() === '' || action.wasAutoFilled);
      if (!canOverwrite) return state;

      const nextDoc: LedgerDocument = {
        ...currentDoc,
        updatedAt: action.now,
        entries: currentDoc.entries.map((item) =>
          item.id === action.rowId
            ? { ...item, narration: action.narration }
            : item
        ),
      };
      return {
        ...state,
        store: {
          ...state.store,
          ledgers: state.store.ledgers.map((l) =>
            l.id === currentDoc.id ? nextDoc : l
          ),
        },
      };
    }

    case 'UNDO': {
      if (state.undoStack.length === 0) return state;
      const previous = state.undoStack[state.undoStack.length - 1];
      const currentDoc = getActiveLedgerDocument(state.store);
      return {
        ...state,
        store: {
          ...state.store,
          ledgers: state.store.ledgers.map((l) =>
            l.id === currentDoc.id ? previous : l
          ),
        },
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, currentDoc],
      };
    }

    case 'REDO': {
      if (state.redoStack.length === 0) return state;
      const next = state.redoStack[state.redoStack.length - 1];
      const currentDoc = getActiveLedgerDocument(state.store);
      return {
        ...state,
        store: {
          ...state.store,
          ledgers: state.store.ledgers.map((l) => (l.id === currentDoc.id ? next : l)),
        },
        undoStack: [...state.undoStack, currentDoc],
        redoStack: state.redoStack.slice(0, -1),
      };
    }

    case 'SELECT_LEDGER': {
      if (action.id === state.store.activeLedgerId) return state;
      if (!state.store.ledgers.some((l) => l.id === action.id)) return state;
      return {
        store: { ...state.store, activeLedgerId: action.id },
        undoStack: [],
        redoStack: [],
        lastHistoryAt: 0,
      };
    }

    case 'CREATE_LEDGER':
    case 'IMPORT_QR_LEDGER': {
      return {
        store: {
          activeLedgerId: action.doc.id,
          ledgers: [...state.store.ledgers, action.doc],
        },
        undoStack: [],
        redoStack: [],
        lastHistoryAt: 0,
      };
    }

    case 'DELETE_LEDGER': {
      if (state.store.ledgers.length <= 1) return state;
      const remaining = state.store.ledgers.filter((l) => l.id !== action.id);
      if (remaining.length === 0) return state;
      const nextActiveId =
        state.store.activeLedgerId === action.id
          ? remaining[0].id
          : state.store.activeLedgerId;
      return {
        store: {
          activeLedgerId: nextActiveId,
          ledgers: remaining,
        },
        undoStack: [],
        redoStack: [],
        lastHistoryAt: 0,
      };
    }

    case 'REPLACE_STORE': {
      return {
        store: action.store,
        undoStack: [],
        redoStack: [],
        lastHistoryAt: 0,
      };
    }

    case 'APPLY_RECURRING_ENTRIES': {
      if (action.items.length === 0) return state;
      let anyChanged = false;
      const byLedger = new Map<string, Array<Omit<LedgerEntry, 'order'>>>();
      for (const item of action.items) {
        const arr = byLedger.get(item.ledgerId) ?? [];
        arr.push(item.entry);
        byLedger.set(item.ledgerId, arr);
      }

      const nextLedgers = state.store.ledgers.map((l) => {
        const additions = byLedger.get(l.id);
        if (!additions || additions.length === 0) return l;

        const existingIds = new Set(l.entries.map((e) => e.id));
        const maxOrder = l.entries.reduce((max, e) => Math.max(max, e.order ?? 0), 0);
        const freshAdditions: LedgerEntry[] = [];
        let offset = 1;
        for (const add of additions) {
          if (!existingIds.has(add.id)) {
            existingIds.add(add.id);
            freshAdditions.push({ ...add, order: maxOrder + offset });
            offset += 1;
          }
        }
        if (freshAdditions.length === 0) return l;

        anyChanged = true;
        let nextFrom = l.fromDate;
        let nextTo = l.toDate;
        for (const item of freshAdditions) {
          const r = ensureDateRangeIncludes(nextFrom, nextTo, item.date);
          nextFrom = r.fromDate;
          nextTo = r.toDate;
        }
        const sortedEntries = sortEntriesChronologically([
          ...l.entries,
          ...freshAdditions,
        ]).map((e, i) => ({ ...e, order: i + 1 }));

        return {
          ...l,
          fromDate: nextFrom,
          toDate: nextTo,
          updatedAt: action.now,
          entries: sortedEntries,
        };
      });

      if (!anyChanged) return state;
      return {
        ...state,
        store: {
          ...state.store,
          ledgers: nextLedgers,
        },
      };
    }

    default:
      return state;
  }
}

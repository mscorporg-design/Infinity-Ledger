import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';
import { DEFAULT_EXCHANGE_RATES } from '../data/currenciesAndTaxes';
import { LALA_LOCK_OWNER_EMAIL } from '../data/defaultLedger';
import { db, OperationType, buildFirestoreErrorInfo, handleFirestoreError } from '../firebase';
import type {
  BusinessInvite,
  BusinessMember,
  BusinessRole,
  BusinessWorkspaceSummary,
  ExpenseDoc,
  FinanceSettings,
  InventoryItem,
  InvoiceDoc,
  LedgerDocument,
  LedgerEntry,
  MasterAdminConfig,
  MasterAdminUser,
  MultiLedgerStore,
  PlatformBusinessRecord,
  PlatformUserRecord,
  PurchaseOrderDoc,
  QuotationDoc,
  RecurringRule,
  SavedStatement,
} from '../types/ledger';
import { sortEntriesChronologically } from '../utils/ledgerFormat';

export function toSafeFirestoreId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 110);
  return cleaned.length > 0
    ? cleaned
    : `${fallbackPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

async function commitOperationsInBatches(
  operations: Array<(batch: WriteBatch) => void>
): Promise<void> {
  if (operations.length === 0) return;
  const CHUNK_SIZE = 380;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const chunk = operations.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      op(batch);
    }
    await batch.commit();
  }
}

function buildEntryPayload(
  entry: LedgerEntry,
  entryId: string,
  order: number,
  isCreate: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: entryId,
    date: (entry.date || '').slice(0, 20),
    invNo: (entry.invNo || '').slice(0, 80),
    narration: (entry.narration || '').slice(0, 400),
    debit: (entry.debit || '').slice(0, 40),
    credit: (entry.credit || '').slice(0, 40),
    remark: (entry.remark || '').slice(0, 600),
    order,
    bankCode: (entry.bankCode || '').slice(0, 40),
    branchDetail: (entry.branchDetail || '').slice(0, 160),
    currency: (entry.currency || '').slice(0, 12),
    exchangeRate:
      typeof entry.exchangeRate === 'number' && Number.isFinite(entry.exchangeRate) && entry.exchangeRate >= 0
        ? entry.exchangeRate
        : 0,
    taxRate:
      typeof entry.taxRate === 'number' && Number.isFinite(entry.taxRate) && entry.taxRate >= 0 && entry.taxRate <= 100
        ? entry.taxRate
        : 0,
    expenseCategory: (entry.expenseCategory || '').slice(0, 80),
    receiptImage:
      typeof entry.receiptImage === 'string' && entry.receiptImage.length <= 180000
        ? entry.receiptImage
        : '',
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function mapDocToLedgerEntry(edId: string, eData: Partial<LedgerEntry>): LedgerEntry {
  return {
    id: edId,
    date: eData.date ?? '',
    invNo: eData.invNo ?? '',
    narration: eData.narration ?? '',
    debit: eData.debit ?? '',
    credit: eData.credit ?? '',
    remark: eData.remark ?? '',
    order: typeof eData.order === 'number' ? eData.order : 0,
    bankCode: eData.bankCode || undefined,
    branchDetail: eData.branchDetail || undefined,
    currency: eData.currency || undefined,
    exchangeRate: typeof eData.exchangeRate === 'number' && eData.exchangeRate > 0 ? eData.exchangeRate : undefined,
    taxRate: typeof eData.taxRate === 'number' && eData.taxRate > 0 ? eData.taxRate : undefined,
    expenseCategory: eData.expenseCategory || undefined,
    receiptImage: eData.receiptImage || undefined,
  };
}

export async function ensureUserProfile(
  user: User,
  defaultBusinessId = ''
): Promise<string> {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      email: (user.email ?? '').toLowerCase(),
      displayName: (user.displayName ?? user.email ?? 'User').slice(0, 100),
      photoURL: (user.photoURL ?? '').slice(0, 500),
      activeBusinessId: defaultBusinessId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return defaultBusinessId;
  }

  const data = snap.data() as { activeBusinessId?: string };
  await updateDoc(userRef, {
    email: (user.email ?? '').toLowerCase(),
    displayName: (user.displayName ?? user.email ?? 'User').slice(0, 100),
    photoURL: (user.photoURL ?? '').slice(0, 500),
    updatedAt: serverTimestamp(),
  });
  return data.activeBusinessId ?? defaultBusinessId;
}

export async function setActiveCloudBusinessId(
  uid: string,
  businessId: string
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, {
    activeBusinessId: businessId,
    updatedAt: serverTimestamp(),
  });
}

export async function createCloudBusiness(params: {
  user: User;
  name: string;
  operatorLabel: string;
  seedLedgers?: LedgerDocument[];
  seedStatements?: SavedStatement[];
}): Promise<string> {
  const { user, name, operatorLabel, seedLedgers, seedStatements } = params;
  const businessId = toSafeFirestoreId(
    `biz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    'biz'
  );
  const cleanName = name.trim().slice(0, 120) || 'My Business';
  const cleanOp = operatorLabel.trim().slice(0, 80) || (user.displayName ?? 'Owner').slice(0, 80);
  const displayName = (user.displayName ?? user.email ?? 'Owner').slice(0, 100);
  const email = (user.email ?? '').toLowerCase().slice(0, 160);

  // Step 1: Commit business + owner member + user membership FIRST so exists(memberPath) passes in Step 2!
  const coreBatch = writeBatch(db);
  coreBatch.set(doc(db, 'businesses', businessId), {
    id: businessId,
    name: cleanName,
    ownerId: user.uid,
    operatorLabel: cleanOp,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  coreBatch.set(doc(db, 'businesses', businessId, 'members', user.uid), {
    uid: user.uid,
    email,
    displayName,
    role: 'owner',
    addedBy: user.uid,
    inviteId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  coreBatch.set(doc(db, 'users', user.uid, 'memberships', businessId), {
    businessId,
    uid: user.uid,
    businessName: cleanName,
    role: 'owner',
    inviteId: '',
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await coreBatch.commit();

  // Step 2: Seed initial ledgers, entries, saved statements, and default finance settings
  const seedOps: Array<(batch: WriteBatch) => void> = [];

  seedOps.push((batch) => {
    batch.set(doc(db, 'businesses', businessId, 'financeSettings', 'default'), {
      id: 'default',
      baseCurrency: 'PKR',
      exchangeRates: { ...DEFAULT_EXCHANGE_RATES },
      taxPresetId: 'PK_GST',
      taxName: 'GST',
      taxRate: 18,
      taxRegNo: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  if (seedLedgers && seedLedgers.length > 0) {
    for (const ledger of seedLedgers) {
      const ledgerId = toSafeFirestoreId(ledger.id, 'ledger');
      seedOps.push((batch) => {
        batch.set(doc(db, 'businesses', businessId, 'ledgers', ledgerId), {
          id: ledgerId,
          company: (ledger.company || cleanName).slice(0, 160),
          fromDate: (ledger.fromDate || '').slice(0, 20),
          toDate: (ledger.toDate || '').slice(0, 20),
          openingBalance: Number.isFinite(ledger.openingBalance)
            ? ledger.openingBalance
            : 0,
          openingRemark: (ledger.openingRemark || '').slice(0, 500),
          showOpeningRow: Boolean(ledger.showOpeningRow),
          showSpacerRow: Boolean(ledger.showSpacerRow),
          numberFormat: ledger.numberFormat || 'auto',
          updatedBy: user.uid,
          updatedByName: displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const entries = Array.isArray(ledger.entries) ? ledger.entries : [];
      entries.forEach((entry, idx) => {
        const entryId = toSafeFirestoreId(entry.id, 'row');
        const order = typeof entry.order === 'number' && entry.order >= 0 ? entry.order : idx + 1;
        seedOps.push((batch) => {
          batch.set(
            doc(db, 'businesses', businessId, 'ledgers', ledgerId, 'entries', entryId),
            buildEntryPayload(entry, entryId, order, true)
          );
        });
      });
    }
  }

  if (seedStatements && seedStatements.length > 0) {
    for (const stmt of seedStatements) {
      const stmtId = toSafeFirestoreId(stmt.id, 'stmt');
      seedOps.push((batch) => {
        batch.set(doc(db, 'businesses', businessId, 'savedStatements', stmtId), {
          id: stmtId,
          title: (stmt.title || stmt.company || 'Saved Statement').slice(0, 160),
          savedAt: typeof stmt.savedAt === 'number' ? stmt.savedAt : Date.now(),
          sourceLedgerId: toSafeFirestoreId(stmt.sourceLedgerId || 'ledger', 'ledger'),
          company: (stmt.company || '').slice(0, 160),
          fromDate: (stmt.fromDate || '').slice(0, 20),
          toDate: (stmt.toDate || '').slice(0, 20),
          openingBalance: Number.isFinite(stmt.openingBalance) ? stmt.openingBalance : 0,
          openingRemark: (stmt.openingRemark || '').slice(0, 500),
          showOpeningRow: Boolean(stmt.showOpeningRow),
          showSpacerRow: Boolean(stmt.showSpacerRow),
          numberFormat: stmt.numberFormat || 'auto',
          totalDebit: Number.isFinite(stmt.totalDebit) ? stmt.totalDebit : 0,
          totalCredit: Number.isFinite(stmt.totalCredit) ? stmt.totalCredit : 0,
          closingBalance: Number.isFinite(stmt.closingBalance) ? stmt.closingBalance : 0,
          entryCount: Array.isArray(stmt.entries) ? stmt.entries.length : 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      for (let i = 0; i < (stmt.entries?.length ?? 0); i++) {
        const entry = stmt.entries[i];
        const entryId = toSafeFirestoreId(entry.id || `row-${i + 1}`, 'row');
        const order = typeof entry.order === 'number' && entry.order >= 0 ? entry.order : i + 1;
        seedOps.push((batch) => {
          batch.set(
            doc(
              db,
              'businesses',
              businessId,
              'savedStatements',
              stmtId,
              'entries',
              entryId
            ),
            buildEntryPayload(entry, entryId, order, true)
          );
        });
      }
    }
  }

  await commitOperationsInBatches(seedOps);
  await setActiveCloudBusinessId(user.uid, businessId);
  return businessId;
}

export async function updateCloudBusinessInfo(params: {
  uid: string;
  businessId: string;
  name: string;
  operatorLabel: string;
}): Promise<void> {
  const { uid, businessId, name, operatorLabel } = params;
  const cleanName = name.trim().slice(0, 120) || 'My Business';
  const batch = writeBatch(db);
  batch.update(doc(db, 'businesses', businessId), {
    name: cleanName,
    operatorLabel: operatorLabel.trim().slice(0, 80),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', uid, 'memberships', businessId), {
    businessName: cleanName,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export function subscribeUserMemberships(
  uid: string,
  onData: (items: BusinessWorkspaceSummary[]) => void,
  onError: (msg: string) => void
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'memberships'));
  return onSnapshot(
    q,
    (snap) => {
      const list: BusinessWorkspaceSummary[] = snap.docs.map((d) => {
        const data = d.data() as {
          businessId?: string;
          businessName?: string;
          role?: BusinessRole;
          updatedAt?: { toMillis?: () => number };
        };
        return {
          id: data.businessId ?? d.id,
          name: data.businessName ?? 'Business Workspace',
          operatorLabel: 'Cloud User',
          role: data.role ?? 'owner',
          isCloud: true,
          updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
        };
      });
      list.sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(
        err,
        OperationType.LIST,
        `users/${uid}/memberships`
      );
      console.error('Membership subscription error:', JSON.stringify(info));
      onError(err.message || 'Unable to load business workspaces.');
    }
  );
}

export function subscribeIncomingInvites(
  email: string,
  onData: (invites: BusinessInvite[]) => void,
  onError: (msg: string) => void
): Unsubscribe {
  const cleanEmail = email.trim().toLowerCase();
  const q = query(
    collection(db, 'invites'),
    where('toEmail', '==', cleanEmail)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: BusinessInvite[] = snap.docs
        .map((d) => {
          const data = d.data() as BusinessInvite;
          return { ...data, id: d.id };
        })
        .filter((inv) => inv.status === 'pending');
      onData(items);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'invites');
      console.error('Invite subscription error:', JSON.stringify(info));
      onError(err.message || 'Unable to load pending invites.');
    }
  );
}

export function subscribeSentInvites(
  uid: string,
  businessId: string,
  onData: (invites: BusinessInvite[]) => void
): Unsubscribe {
  const q = query(collection(db, 'invites'), where('invitedBy', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items: BusinessInvite[] = snap.docs
        .map((d) => ({ ...(d.data() as BusinessInvite), id: d.id }))
        .filter((inv) => inv.businessId === businessId && inv.status === 'pending');
      onData(items);
    },
    () => {
      onData([]);
    }
  );
}

export function subscribeBusinessMembers(
  businessId: string,
  onData: (members: BusinessMember[]) => void
): Unsubscribe {
  const q = query(collection(db, 'businesses', businessId, 'members'));
  return onSnapshot(
    q,
    (snap) => {
      const list: BusinessMember[] = snap.docs.map((d) => {
        const data = d.data() as BusinessMember;
        return {
          uid: data.uid ?? d.id,
          email: data.email ?? '',
          displayName: data.displayName ?? data.email ?? 'Member',
          role: data.role ?? 'viewer',
          addedBy: data.addedBy ?? '',
          inviteId: data.inviteId ?? '',
        };
      });
      onData(list);
    },
    () => {
      onData([]);
    }
  );
}

export async function inviteBusinessMember(params: {
  businessId: string;
  businessName: string;
  toEmail: string;
  role: 'editor' | 'viewer';
  invitedByUser: User;
}): Promise<void> {
  const { businessId, businessName, toEmail, role, invitedByUser } = params;
  const cleanEmail = toEmail.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  const inviteId = toSafeFirestoreId(
    `inv-${businessId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    'inv'
  );
  await setDoc(doc(db, 'invites', inviteId), {
    id: inviteId,
    businessId,
    businessName: businessName.trim().slice(0, 120) || 'Business Workspace',
    toEmail: cleanEmail.slice(0, 160),
    role,
    status: 'pending',
    invitedBy: invitedByUser.uid,
    invitedByName: (
      invitedByUser.displayName ??
      invitedByUser.email ??
      'Business Owner'
    ).slice(0, 100),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function acceptBusinessInvite(
  invite: BusinessInvite,
  user: User
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'invites', invite.id), {
    status: 'accepted',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'businesses', invite.businessId, 'members', user.uid), {
    uid: user.uid,
    email: (user.email ?? '').toLowerCase(),
    displayName: (user.displayName ?? user.email ?? 'Team Member').slice(0, 100),
    role: invite.role,
    addedBy: user.uid,
    inviteId: invite.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', user.uid, 'memberships', invite.businessId), {
    businessId: invite.businessId,
    uid: user.uid,
    businessName: invite.businessName.slice(0, 140),
    role: invite.role,
    inviteId: invite.id,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  await setActiveCloudBusinessId(user.uid, invite.businessId);
}

export async function declineBusinessInvite(inviteId: string): Promise<void> {
  await updateDoc(doc(db, 'invites', inviteId), {
    status: 'declined',
    updatedAt: serverTimestamp(),
  });
}

export async function cancelBusinessInvite(inviteId: string): Promise<void> {
  await deleteDoc(doc(db, 'invites', inviteId));
}

export async function updateMemberRole(params: {
  businessId: string;
  memberUid: string;
  role: 'editor' | 'viewer';
}): Promise<void> {
  const { businessId, memberUid, role } = params;
  const batch = writeBatch(db);
  batch.update(doc(db, 'businesses', businessId, 'members', memberUid), {
    role,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', memberUid, 'memberships', businessId), {
    role,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function removeBusinessMember(params: {
  businessId: string;
  memberUid: string;
}): Promise<void> {
  const { businessId, memberUid } = params;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'businesses', businessId, 'members', memberUid));
  batch.delete(doc(db, 'users', memberUid, 'memberships', businessId));
  await batch.commit();
}

export function subscribeBusinessLedgers(
  businessId: string,
  activeLedgerIdRef: { current: string },
  onStoreUpdate: (store: MultiLedgerStore, syncedIds: Map<string, Set<string>>) => void,
  onError: (msg: string) => void
): Unsubscribe {
  const entryUnsubs = new Map<string, Unsubscribe>();
  const ledgerDocsMap = new Map<string, Omit<LedgerDocument, 'entries'>>();
  const entriesByLedger = new Map<string, LedgerEntry[]>();
  const syncedIds = new Map<string, Set<string>>();

  const emit = () => {
    const ledgers: LedgerDocument[] = Array.from(ledgerDocsMap.values())
      .map((meta) => ({
        ...meta,
        entries: sortEntriesChronologically(entriesByLedger.get(meta.id) ?? []),
      }))
      .sort((a, b) => a.id.localeCompare(b.id));

    if (ledgers.length === 0) return;

    const currentActive = activeLedgerIdRef.current;
    const activeLedgerId = ledgers.some((l) => l.id === currentActive)
      ? currentActive
      : ledgers[0].id;

    onStoreUpdate({ activeLedgerId, ledgers }, syncedIds);
  };

  const ledgersQ = query(collection(db, 'businesses', businessId, 'ledgers'));
  const unsubLedgers = onSnapshot(
    ledgersQ,
    (snap) => {
      const presentLedgerIds = new Set<string>();
      for (const d of snap.docs) {
        const data = d.data() as {
          id?: string;
          company?: string;
          fromDate?: string;
          toDate?: string;
          openingBalance?: number;
          openingRemark?: string;
          showOpeningRow?: boolean;
          showSpacerRow?: boolean;
          numberFormat?: LedgerDocument['numberFormat'];
          updatedAt?: { toMillis?: () => number };
        };
        const lid = d.id;
        presentLedgerIds.add(lid);
        ledgerDocsMap.set(lid, {
          id: lid,
          company: data.company ?? 'Untitled Ledger',
          fromDate: data.fromDate ?? '',
          toDate: data.toDate ?? '',
          openingBalance:
            typeof data.openingBalance === 'number' ? data.openingBalance : 0,
          openingRemark: data.openingRemark ?? '',
          showOpeningRow: data.showOpeningRow ?? true,
          showSpacerRow: data.showSpacerRow ?? true,
          numberFormat: data.numberFormat ?? 'auto',
          updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
        });

        if (!entryUnsubs.has(lid)) {
          const entriesQ = query(
            collection(db, 'businesses', businessId, 'ledgers', lid, 'entries'),
            orderBy('order', 'asc')
          );
          const unsubEntries = onSnapshot(
            entriesQ,
            (entrySnap) => {
              const idSet = new Set<string>();
              const list: LedgerEntry[] = entrySnap.docs.map((ed) => {
                idSet.add(ed.id);
                return mapDocToLedgerEntry(ed.id, ed.data() as Partial<LedgerEntry>);
              });
              syncedIds.set(lid, idSet);
              entriesByLedger.set(lid, list);
              emit();
            },
            (err) => {
              const info = buildFirestoreErrorInfo(
                err,
                OperationType.LIST,
                `businesses/${businessId}/ledgers/${lid}/entries`
              );
              console.error('Entries subscription error:', JSON.stringify(info));
              onError(err.message || 'Unable to sync ledger entries.');
            }
          );
          entryUnsubs.set(lid, unsubEntries);
        }
      }

      for (const [lid, unsub] of entryUnsubs.entries()) {
        if (!presentLedgerIds.has(lid)) {
          unsub();
          entryUnsubs.delete(lid);
          ledgerDocsMap.delete(lid);
          entriesByLedger.delete(lid);
          syncedIds.delete(lid);
        }
      }

      emit();
    },
    (err) => {
      const info = buildFirestoreErrorInfo(
        err,
        OperationType.LIST,
        `businesses/${businessId}/ledgers`
      );
      console.error('Ledgers subscription error:', JSON.stringify(info));
      onError(err.message || 'Unable to sync ledgers from cloud.');
    }
  );

  return () => {
    unsubLedgers();
    for (const unsub of entryUnsubs.values()) {
      unsub();
    }
    entryUnsubs.clear();
  };
}

export function subscribeBusinessSavedStatements(
  businessId: string,
  onData: (statements: SavedStatement[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'businesses', businessId, 'savedStatements'),
    orderBy('savedAt', 'desc')
  );
  return onSnapshot(
    q,
    async (snap) => {
      const results: SavedStatement[] = await Promise.all(
        snap.docs.map(async (d) => {
          const data = d.data() as Omit<SavedStatement, 'entries'>;
          const entriesSnap = await getDocs(
            query(
              collection(
                db,
                'businesses',
                businessId,
                'savedStatements',
                d.id,
                'entries'
              ),
              orderBy('order', 'asc')
            )
          );
          const entries: LedgerEntry[] = entriesSnap.docs.map((ed) =>
            mapDocToLedgerEntry(ed.id, ed.data() as Partial<LedgerEntry>)
          );
          return {
            ...data,
            id: d.id,
            entries,
          };
        })
      );
      onData(results);
    },
    () => {
      // Ignore transient errors on secondary saved statements
    }
  );
}

export async function syncLedgerDiffToCloud(params: {
  businessId: string;
  user: User;
  prevStore: MultiLedgerStore;
  nextStore: MultiLedgerStore;
  syncedLedgerEntryIds: Map<string, Set<string>>;
}): Promise<void> {
  const { businessId, user, prevStore, nextStore, syncedLedgerEntryIds } = params;
  const displayName = (user.displayName ?? user.email ?? 'User').slice(0, 100);
  const ops: Array<(batch: WriteBatch) => void> = [];

  const prevLedgersMap = new Map(prevStore.ledgers.map((l) => [l.id, l]));
  const nextLedgersMap = new Map(nextStore.ledgers.map((l) => [l.id, l]));

  // Deleted ledgers
  for (const prevL of prevStore.ledgers) {
    if (!nextLedgersMap.has(prevL.id)) {
      const ledgerId = toSafeFirestoreId(prevL.id, 'ledger');
      for (const e of prevL.entries) {
        const entryId = toSafeFirestoreId(e.id, 'row');
        ops.push((batch) => {
          batch.delete(
            doc(db, 'businesses', businessId, 'ledgers', ledgerId, 'entries', entryId)
          );
        });
      }
      ops.push((batch) => {
        batch.delete(doc(db, 'businesses', businessId, 'ledgers', ledgerId));
      });
    }
  }

  // Created or updated ledgers
  for (const nextL of nextStore.ledgers) {
    const ledgerId = toSafeFirestoreId(nextL.id, 'ledger');
    const prevL = prevLedgersMap.get(nextL.id);
    const knownEntries = syncedLedgerEntryIds.get(ledgerId);
    const isNewLedger = !prevL || !knownEntries;

    if (isNewLedger) {
      ops.push((batch) => {
        batch.set(doc(db, 'businesses', businessId, 'ledgers', ledgerId), {
          id: ledgerId,
          company: (nextL.company || '').slice(0, 160),
          fromDate: (nextL.fromDate || '').slice(0, 20),
          toDate: (nextL.toDate || '').slice(0, 20),
          openingBalance: Number.isFinite(nextL.openingBalance)
            ? nextL.openingBalance
            : 0,
          openingRemark: (nextL.openingRemark || '').slice(0, 500),
          showOpeningRow: Boolean(nextL.showOpeningRow),
          showSpacerRow: Boolean(nextL.showSpacerRow),
          numberFormat: nextL.numberFormat || 'auto',
          updatedBy: user.uid,
          updatedByName: displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      nextL.entries.forEach((entry, idx) => {
        const entryId = toSafeFirestoreId(entry.id, 'row');
        const order = typeof entry.order === 'number' && entry.order >= 0 ? entry.order : idx + 1;
        ops.push((batch) => {
          batch.set(
            doc(db, 'businesses', businessId, 'ledgers', ledgerId, 'entries', entryId),
            buildEntryPayload(entry, entryId, order, true)
          );
        });
      });
      continue;
    }

    const metaChanged =
      prevL.company !== nextL.company ||
      prevL.fromDate !== nextL.fromDate ||
      prevL.toDate !== nextL.toDate ||
      prevL.openingBalance !== nextL.openingBalance ||
      prevL.openingRemark !== nextL.openingRemark ||
      prevL.showOpeningRow !== nextL.showOpeningRow ||
      prevL.showSpacerRow !== nextL.showSpacerRow ||
      prevL.numberFormat !== nextL.numberFormat;

    if (metaChanged) {
      ops.push((batch) => {
        batch.update(doc(db, 'businesses', businessId, 'ledgers', ledgerId), {
          company: (nextL.company || '').slice(0, 160),
          fromDate: (nextL.fromDate || '').slice(0, 20),
          toDate: (nextL.toDate || '').slice(0, 20),
          openingBalance: Number.isFinite(nextL.openingBalance)
            ? nextL.openingBalance
            : 0,
          openingRemark: (nextL.openingRemark || '').slice(0, 500),
          showOpeningRow: Boolean(nextL.showOpeningRow),
          showSpacerRow: Boolean(nextL.showSpacerRow),
          numberFormat: nextL.numberFormat || 'auto',
          updatedBy: user.uid,
          updatedByName: displayName,
          updatedAt: serverTimestamp(),
        });
      });
    }

    const prevEntriesMap = new Map(prevL.entries.map((e) => [e.id, e]));
    const nextEntriesMap = new Map(nextL.entries.map((e) => [e.id, e]));

    for (const prevE of prevL.entries) {
      if (!nextEntriesMap.has(prevE.id)) {
        const entryId = toSafeFirestoreId(prevE.id, 'row');
        ops.push((batch) => {
          batch.delete(
            doc(db, 'businesses', businessId, 'ledgers', ledgerId, 'entries', entryId)
          );
        });
      }
    }

    nextL.entries.forEach((nextE, idx) => {
      const entryId = toSafeFirestoreId(nextE.id, 'row');
      const prevE = prevEntriesMap.get(nextE.id);
      const existsInCloud = knownEntries.has(entryId);
      const safeOrder =
        typeof nextE.order === 'number' && nextE.order >= 0 ? nextE.order : idx + 1;

      if (!prevE || !existsInCloud) {
        ops.push((batch) => {
          batch.set(
            doc(db, 'businesses', businessId, 'ledgers', ledgerId, 'entries', entryId),
            buildEntryPayload(nextE, entryId, safeOrder, true)
          );
        });
      } else if (
        prevE.date !== nextE.date ||
        prevE.invNo !== nextE.invNo ||
        prevE.narration !== nextE.narration ||
        prevE.debit !== nextE.debit ||
        prevE.credit !== nextE.credit ||
        prevE.remark !== nextE.remark ||
        prevE.bankCode !== nextE.bankCode ||
        prevE.branchDetail !== nextE.branchDetail ||
        prevE.currency !== nextE.currency ||
        prevE.exchangeRate !== nextE.exchangeRate ||
        prevE.taxRate !== nextE.taxRate ||
        prevE.expenseCategory !== nextE.expenseCategory ||
        prevE.receiptImage !== nextE.receiptImage ||
        (prevE.order ?? 0) !== safeOrder
      ) {
        const updatePayload = buildEntryPayload(nextE, entryId, safeOrder, false);
        delete updatePayload.id;
        ops.push((batch) => {
          batch.update(
            doc(db, 'businesses', businessId, 'ledgers', ledgerId, 'entries', entryId),
            updatePayload
          );
        });
      }
    });
  }

  if (ops.length > 0) {
    await commitOperationsInBatches(ops);
  }
}

export async function saveStatementToCloud(
  businessId: string,
  stmt: SavedStatement
): Promise<void> {
  const stmtId = toSafeFirestoreId(stmt.id, 'stmt');
  const ops: Array<(batch: WriteBatch) => void> = [];
  ops.push((batch) => {
    batch.set(doc(db, 'businesses', businessId, 'savedStatements', stmtId), {
      id: stmtId,
      title: (stmt.title || stmt.company || 'Saved Statement').slice(0, 160),
      savedAt: stmt.savedAt,
      sourceLedgerId: toSafeFirestoreId(stmt.sourceLedgerId || 'ledger', 'ledger'),
      company: (stmt.company || '').slice(0, 160),
      fromDate: (stmt.fromDate || '').slice(0, 20),
      toDate: (stmt.toDate || '').slice(0, 20),
      openingBalance: Number.isFinite(stmt.openingBalance) ? stmt.openingBalance : 0,
      openingRemark: (stmt.openingRemark || '').slice(0, 500),
      showOpeningRow: Boolean(stmt.showOpeningRow),
      showSpacerRow: Boolean(stmt.showSpacerRow),
      numberFormat: stmt.numberFormat || 'auto',
      totalDebit: Number.isFinite(stmt.totalDebit) ? stmt.totalDebit : 0,
      totalCredit: Number.isFinite(stmt.totalCredit) ? stmt.totalCredit : 0,
      closingBalance: Number.isFinite(stmt.closingBalance) ? stmt.closingBalance : 0,
      entryCount: stmt.entries.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  stmt.entries.forEach((entry, i) => {
    const entryId = toSafeFirestoreId(entry.id || `row-${i + 1}`, 'row');
    const order = typeof entry.order === 'number' && entry.order >= 0 ? entry.order : i + 1;
    ops.push((batch) => {
      batch.set(
        doc(db, 'businesses', businessId, 'savedStatements', stmtId, 'entries', entryId),
        buildEntryPayload(entry, entryId, order, true)
      );
    });
  });

  await commitOperationsInBatches(ops);
}

export async function deleteStatementFromCloud(
  businessId: string,
  stmtId: string
): Promise<void> {
  const safeId = toSafeFirestoreId(stmtId, 'stmt');
  const entriesSnap = await getDocs(
    collection(db, 'businesses', businessId, 'savedStatements', safeId, 'entries')
  );
  const ops: Array<(batch: WriteBatch) => void> = entriesSnap.docs.map(
    (d) => (batch) => batch.delete(d.ref)
  );
  ops.push((batch) =>
    batch.delete(doc(db, 'businesses', businessId, 'savedStatements', safeId))
  );
  await commitOperationsInBatches(ops);
}

// ---------- Business Accounting Modules Subscriptions & CRUD ----------

export function subscribeBusinessInvoices(
  businessId: string,
  onData: (items: InvoiceDoc[]) => void
): Unsubscribe {
  const q = query(collection(db, 'businesses', businessId, 'invoices'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const raw = d.data() as Omit<InvoiceDoc, 'updatedAt'> & { updatedAt?: { toMillis?: () => number } };
        return {
          ...raw,
          id: d.id,
          updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
        } as InvoiceDoc;
      });
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onData(list);
    },
    () => onData([])
  );
}

export async function upsertCloudInvoice(businessId: string, inv: InvoiceDoc, isNew: boolean): Promise<void> {
  const safeId = toSafeFirestoreId(inv.id, 'inv');
  const ref = doc(db, 'businesses', businessId, 'invoices', safeId);
  const payload = {
    id: safeId,
    invoiceNo: inv.invoiceNo.slice(0, 60) || `INV-${Date.now().toString().slice(-4)}`,
    kind: inv.kind,
    partyName: inv.partyName.slice(0, 160) || 'Customer',
    date: inv.date.slice(0, 20),
    dueDate: inv.dueDate.slice(0, 20),
    currency: inv.currency.slice(0, 12) || 'PKR',
    taxName: inv.taxName.slice(0, 40) || 'GST',
    taxRate: Math.max(0, Math.min(100, Number(inv.taxRate) || 0)),
    status: inv.status,
    notes: inv.notes.slice(0, 600),
    lineItems: inv.lineItems.slice(0, 50),
    subtotal: Number(inv.subtotal) || 0,
    discountAmount: Math.max(0, Number(inv.discountAmount) || 0),
    taxAmount: Number(inv.taxAmount) || 0,
    total: Number(inv.total) || 0,
    paidAmount: Math.max(0, Number(inv.paidAmount) || 0),
    poNumber: (inv.poNumber || '').slice(0, 80),
    deliveryTerms: (inv.deliveryTerms || '').slice(0, 160),
    paymentTerms: (inv.paymentTerms || '').slice(0, 160),
    postedLedgerId: (inv.postedLedgerId || '').slice(0, 120),
    updatedAt: serverTimestamp(),
  };
  if (isNew) {
    await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
  } else {
    const updateMap: Record<string, unknown> = { ...payload };
    delete updateMap.id;
    await updateDoc(ref, updateMap);
  }
}

export async function deleteCloudInvoice(businessId: string, invoiceId: string): Promise<void> {
  await deleteDoc(doc(db, 'businesses', businessId, 'invoices', toSafeFirestoreId(invoiceId, 'inv')));
}

export function subscribeBusinessQuotations(
  businessId: string,
  onData: (items: QuotationDoc[]) => void
): Unsubscribe {
  const q = query(collection(db, 'businesses', businessId, 'quotations'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const raw = d.data() as Omit<QuotationDoc, 'updatedAt'> & { updatedAt?: { toMillis?: () => number } };
        return {
          ...raw,
          id: d.id,
          updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
        } as QuotationDoc;
      });
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onData(list);
    },
    () => onData([])
  );
}

export async function upsertCloudQuotation(businessId: string, quote: QuotationDoc, isNew: boolean): Promise<void> {
  const safeId = toSafeFirestoreId(quote.id, 'qt');
  const ref = doc(db, 'businesses', businessId, 'quotations', safeId);
  const payload = {
    id: safeId,
    quoteNo: quote.quoteNo.slice(0, 60) || `QT-${Date.now().toString().slice(-4)}`,
    quoteKind: quote.quoteKind || 'quotation',
    partyName: quote.partyName.slice(0, 160) || 'Customer',
    date: quote.date.slice(0, 20),
    validUntil: quote.validUntil.slice(0, 20),
    currency: quote.currency.slice(0, 12) || 'PKR',
    taxName: quote.taxName.slice(0, 40) || 'GST',
    taxRate: Math.max(0, Math.min(100, Number(quote.taxRate) || 0)),
    status: quote.status,
    convertedInvoiceId: (quote.convertedInvoiceId || '').slice(0, 120),
    notes: quote.notes.slice(0, 600),
    lineItems: quote.lineItems.slice(0, 50),
    subtotal: Number(quote.subtotal) || 0,
    discountAmount: Math.max(0, Number(quote.discountAmount) || 0),
    taxAmount: Number(quote.taxAmount) || 0,
    total: Number(quote.total) || 0,
    deliveryTerms: (quote.deliveryTerms || '').slice(0, 160),
    paymentTerms: (quote.paymentTerms || '').slice(0, 160),
    updatedAt: serverTimestamp(),
  };
  if (isNew) {
    await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
  } else {
    const updateMap: Record<string, unknown> = { ...payload };
    delete updateMap.id;
    await updateDoc(ref, updateMap);
  }
}

export async function deleteCloudQuotation(businessId: string, quotationId: string): Promise<void> {
  await deleteDoc(doc(db, 'businesses', businessId, 'quotations', toSafeFirestoreId(quotationId, 'qt')));
}

export function subscribeBusinessPurchaseOrders(
  businessId: string,
  onData: (items: PurchaseOrderDoc[]) => void
): Unsubscribe {
  const path = `businesses/${businessId}/purchaseOrders`;
  const q = query(collection(db, 'businesses', businessId, 'purchaseOrders'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const raw = d.data() as Omit<PurchaseOrderDoc, 'updatedAt'> & {
          updatedAt?: { toMillis?: () => number };
        };
        return {
          ...raw,
          id: d.id,
          updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
        } as PurchaseOrderDoc;
      });
      list.sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || ''));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Non-fatal fallback
      }
      onData([]);
    }
  );
}

export async function upsertCloudPurchaseOrder(
  businessId: string,
  po: PurchaseOrderDoc,
  isNew: boolean
): Promise<void> {
  const safeId = toSafeFirestoreId(po.id, 'po');
  const path = `businesses/${businessId}/purchaseOrders/${safeId}`;
  const ref = doc(db, 'businesses', businessId, 'purchaseOrders', safeId);
  const sanitizedLines = po.lineItems.slice(0, 50).map((li, idx) => ({
    id: (li.id || `poli-${idx + 1}`).slice(0, 60),
    description: (li.description || '').slice(0, 200),
    qty: Math.max(0, Number(li.qty) || 0),
    rate: Math.max(0, Number(li.rate) || 0),
    inventoryItemId: (li.inventoryItemId || '').slice(0, 120),
    sku: (li.sku || '').slice(0, 60),
    unit: (li.unit || '').slice(0, 30),
  }));
  const payload = {
    id: safeId,
    poNo: po.poNo.slice(0, 60) || `PO-${Date.now().toString().slice(-4)}`,
    supplierName: po.supplierName.slice(0, 160) || 'Supplier',
    supplierContact: (po.supplierContact || '').slice(0, 120),
    orderDate: po.orderDate.slice(0, 20),
    expectedDeliveryDate: po.expectedDeliveryDate.slice(0, 20),
    receivedDate: (po.receivedDate || '').slice(0, 20),
    warehouse: (po.warehouse || '').slice(0, 120),
    currency: po.currency.slice(0, 12) || 'PKR',
    taxName: po.taxName.slice(0, 40) || 'GST',
    taxRate: Math.max(0, Math.min(100, Number(po.taxRate) || 0)),
    status: po.status,
    convertedBillId: (po.convertedBillId || '').slice(0, 120),
    notes: po.notes.slice(0, 600),
    lineItems: sanitizedLines,
    subtotal: Number(po.subtotal) || 0,
    discountAmount: Math.max(0, Number(po.discountAmount) || 0),
    taxAmount: Number(po.taxAmount) || 0,
    total: Number(po.total) || 0,
    deliveryTerms: (po.deliveryTerms || '').slice(0, 160),
    paymentTerms: (po.paymentTerms || '').slice(0, 160),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      const updateMap: Record<string, unknown> = { ...payload };
      delete updateMap.id;
      await updateDoc(ref, updateMap);
    }
  } catch (err: unknown) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudPurchaseOrder(
  businessId: string,
  poId: string
): Promise<void> {
  const safeId = toSafeFirestoreId(poId, 'po');
  const path = `businesses/${businessId}/purchaseOrders/${safeId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'purchaseOrders', safeId));
  } catch (err: unknown) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeBusinessExpenses(
  businessId: string,
  onData: (items: ExpenseDoc[]) => void
): Unsubscribe {
  const q = query(collection(db, 'businesses', businessId, 'expenses'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const raw = d.data() as Omit<ExpenseDoc, 'updatedAt'> & { updatedAt?: { toMillis?: () => number } };
        return {
          ...raw,
          id: d.id,
          receiptImage: raw.receiptImage || undefined,
          updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
        } as ExpenseDoc;
      });
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onData(list);
    },
    () => onData([])
  );
}

export async function upsertCloudExpense(businessId: string, exp: ExpenseDoc, isNew: boolean): Promise<void> {
  const safeId = toSafeFirestoreId(exp.id, 'exp');
  const ref = doc(db, 'businesses', businessId, 'expenses', safeId);
  const payload = {
    id: safeId,
    date: exp.date.slice(0, 20),
    category: exp.category.slice(0, 80) || 'Other Expense',
    vendor: exp.vendor.slice(0, 160),
    amount: Math.max(0, Number(exp.amount) || 0),
    currency: exp.currency.slice(0, 12) || 'PKR',
    taxRate: Math.max(0, Math.min(100, Number(exp.taxRate) || 0)),
    paymentMethod: exp.paymentMethod.slice(0, 80),
    notes: exp.notes.slice(0, 600),
    receiptImage: typeof exp.receiptImage === 'string' && exp.receiptImage.length <= 180000 ? exp.receiptImage : '',
    updatedAt: serverTimestamp(),
  };
  if (isNew) {
    await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
  } else {
    const updateMap: Record<string, unknown> = { ...payload };
    delete updateMap.id;
    await updateDoc(ref, updateMap);
  }
}

export async function deleteCloudExpense(businessId: string, expenseId: string): Promise<void> {
  await deleteDoc(doc(db, 'businesses', businessId, 'expenses', toSafeFirestoreId(expenseId, 'exp')));
}

export function subscribeBusinessInventory(
  businessId: string,
  onData: (items: InventoryItem[]) => void
): Unsubscribe {
  const q = query(collection(db, 'businesses', businessId, 'inventory'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const raw = d.data() as Omit<InventoryItem, 'updatedAt'> & { updatedAt?: { toMillis?: () => number } };
        return {
          ...raw,
          id: d.id,
          updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
        } as InventoryItem;
      });
      list.sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    () => onData([])
  );
}

export async function upsertCloudInventoryItem(businessId: string, item: InventoryItem, isNew: boolean): Promise<void> {
  const safeId = toSafeFirestoreId(item.id, 'sku');
  const ref = doc(db, 'businesses', businessId, 'inventory', safeId);
  const payload = {
    id: safeId,
    sku: item.sku.slice(0, 60),
    name: item.name.slice(0, 160) || 'Product',
    category: item.category.slice(0, 80),
    stock: Math.max(0, Number(item.stock) || 0),
    minStock: Math.max(0, Number(item.minStock) || 0),
    unit: item.unit.slice(0, 30) || 'pcs',
    unitPrice: Math.max(0, Number(item.unitPrice) || 0),
    currency: item.currency.slice(0, 12) || 'PKR',
    updatedAt: serverTimestamp(),
  };
  if (isNew) {
    await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
  } else {
    const updateMap: Record<string, unknown> = { ...payload };
    delete updateMap.id;
    await updateDoc(ref, updateMap);
  }
}

export async function deleteCloudInventoryItem(businessId: string, itemId: string): Promise<void> {
  await deleteDoc(doc(db, 'businesses', businessId, 'inventory', toSafeFirestoreId(itemId, 'sku')));
}

function sanitizeCategoryBudgets(raw?: Record<string, unknown>): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (Object.keys(result).length >= 30) break;
    const cleanKey = key.trim().slice(0, 80);
    const num = Number(val);
    if (cleanKey && Number.isFinite(num) && num > 0) {
      result[cleanKey] = Math.round(num * 100) / 100;
    }
  }
  return result;
}

export function subscribeFinanceSettings(
  businessId: string,
  onData: (settings: FinanceSettings) => void
): Unsubscribe {
  const path = `businesses/${businessId}/financeSettings/default`;
  const ref = doc(db, 'businesses', businessId, 'financeSettings', 'default');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData({
          baseCurrency: 'PKR',
          exchangeRates: { ...DEFAULT_EXCHANGE_RATES },
          taxPresetId: 'PK_GST',
          taxName: 'GST',
          taxRate: 18,
          taxRegNo: '',
          categoryBudgets: {},
          updatedAt: Date.now(),
        });
        return;
      }
      const data = snap.data() as Partial<FinanceSettings> & { updatedAt?: { toMillis?: () => number } };
      onData({
        baseCurrency: data.baseCurrency || 'PKR',
        exchangeRates: { ...DEFAULT_EXCHANGE_RATES, ...(data.exchangeRates ?? {}) },
        taxPresetId: data.taxPresetId || 'PK_GST',
        taxName: data.taxName || 'GST',
        taxRate: typeof data.taxRate === 'number' ? data.taxRate : 18,
        taxRegNo: data.taxRegNo || '',
        categoryBudgets: sanitizeCategoryBudgets(data.categoryBudgets as Record<string, unknown> | undefined),
        updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // Keep existing local defaults on transient listener failure
      }
    }
  );
}

export async function saveCloudFinanceSettings(
  businessId: string,
  settings: FinanceSettings
): Promise<void> {
  const path = `businesses/${businessId}/financeSettings/default`;
  const ref = doc(db, 'businesses', businessId, 'financeSettings', 'default');
  const payload = {
    baseCurrency: settings.baseCurrency.slice(0, 12) || 'PKR',
    exchangeRates: settings.exchangeRates,
    taxPresetId: settings.taxPresetId.slice(0, 40) || 'CUSTOM',
    taxName: settings.taxName.slice(0, 40) || 'VAT',
    taxRate: Math.max(0, Math.min(100, Number(settings.taxRate) || 0)),
    taxRegNo: settings.taxRegNo.slice(0, 80),
    categoryBudgets: sanitizeCategoryBudgets(settings.categoryBudgets as Record<string, unknown> | undefined),
    updatedAt: serverTimestamp(),
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { id: 'default', ...payload, createdAt: serverTimestamp() });
    }
  } catch (err: unknown) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeBusinessRecurringRules(
  businessId: string,
  onData: (items: RecurringRule[]) => void,
  onError?: (errMessage: string) => void
): Unsubscribe {
  const path = `businesses/${businessId}/recurringRules`;
  const q = query(collection(db, 'businesses', businessId, 'recurringRules'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const raw = d.data() as Omit<RecurringRule, 'updatedAt'> & {
          updatedAt?: { toMillis?: () => number };
        };
        return {
          ...raw,
          id: d.id,
          invPrefix: raw.invPrefix || undefined,
          remark: raw.remark || undefined,
          bankCode: raw.bankCode || undefined,
          branchDetail: raw.branchDetail || undefined,
          expenseCategory: raw.expenseCategory || undefined,
          endDate: raw.endDate || undefined,
          lastGeneratedDate: raw.lastGeneratedDate || undefined,
          generatedCount: Number(raw.generatedCount) || 0,
          active: Boolean(raw.active),
          updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
        } as RecurringRule;
      });
      list.sort((a, b) => (a.nextRunDate || '').localeCompare(b.nextRunDate || ''));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrappedErr: unknown) {
        onError?.(wrappedErr instanceof Error ? wrappedErr.message : 'Unable to load recurring rules.');
      }
      onData([]);
    }
  );
}

export async function upsertCloudRecurringRule(
  businessId: string,
  rule: RecurringRule,
  isNew: boolean
): Promise<void> {
  const safeId = toSafeFirestoreId(rule.id, 'rec');
  const safeLedgerId = toSafeFirestoreId(rule.ledgerId, 'ledger');
  const path = `businesses/${businessId}/recurringRules/${safeId}`;
  const ref = doc(db, 'businesses', businessId, 'recurringRules', safeId);

  const payload = {
    id: safeId,
    ledgerId: safeLedgerId,
    ledgerName: (rule.ledgerName || 'Party Ledger').slice(0, 160),
    kind: rule.kind === 'credit' ? 'credit' : 'debit',
    amount: (rule.amount || '0').trim().slice(0, 40) || '0',
    narration: (rule.narration || 'RECURRING ENTRY').trim().slice(0, 400) || 'RECURRING ENTRY',
    invPrefix: (rule.invPrefix || '').trim().slice(0, 40),
    remark: (rule.remark || '').trim().slice(0, 600),
    bankCode: (rule.bankCode || '').trim().slice(0, 40),
    branchDetail: (rule.branchDetail || '').trim().slice(0, 160),
    expenseCategory: (rule.expenseCategory || '').trim().slice(0, 80),
    frequency: rule.frequency,
    startDate: (rule.startDate || '').slice(0, 20),
    nextRunDate: (rule.nextRunDate || rule.startDate || '').slice(0, 20),
    endDate: (rule.endDate || '').slice(0, 20),
    lastGeneratedDate: (rule.lastGeneratedDate || '').slice(0, 20),
    generatedCount: Math.max(0, Math.floor(Number(rule.generatedCount) || 0)),
    active: Boolean(rule.active),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      const updateMap: Record<string, unknown> = { ...payload };
      delete updateMap.id;
      await updateDoc(ref, updateMap);
    }
  } catch (err: unknown) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudRecurringRule(
  businessId: string,
  ruleId: string
): Promise<void> {
  const safeId = toSafeFirestoreId(ruleId, 'rec');
  const path = `businesses/${businessId}/recurringRules/${safeId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'recurringRules', safeId));
  } catch (err: unknown) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Master Admin Platform Oversight ----------

export function subscribeMasterAdminStatus(
  user: User,
  onData: (state: { isMasterAdmin: boolean; config: MasterAdminConfig | null }) => void
): Unsubscribe {
  const emailLower = (user.email ?? '').trim().toLowerCase();
  const isOwnerEmail = emailLower === LALA_LOCK_OWNER_EMAIL;

  if (!isOwnerEmail) {
    onData({ isMasterAdmin: false, config: null });
    return () => {};
  }

  let currentConfig: MasterAdminConfig | null = null;

  const emit = () => {
    onData({
      isMasterAdmin: true,
      config: currentConfig,
    });
  };

  emit();

  const unsubConfig = onSnapshot(
    doc(db, 'systemConfig', 'masterAdmin'),
    (snap) => {
      if (!snap.exists()) {
        currentConfig = null;
      } else {
        const d = snap.data() as {
          ownerUid?: string;
          ownerEmail?: string;
          displayName?: string;
          claimedAt?: { toMillis?: () => number };
        };
        currentConfig = {
          ownerUid: d.ownerUid ?? '',
          ownerEmail: d.ownerEmail ?? '',
          displayName: d.displayName ?? 'Master Admin',
          claimedAt: d.claimedAt?.toMillis?.() ?? Date.now(),
        };
      }
      emit();
    },
    () => {
      currentConfig = null;
      emit();
    }
  );

  return () => {
    unsubConfig();
  };
}

export async function claimMasterAdminAccess(user: User): Promise<void> {
  const emailLower = (user.email ?? '').trim().toLowerCase();
  if (emailLower !== LALA_LOCK_OWNER_EMAIL) {
    throw new Error(
      `Master Admin access is reserved exclusively for ${LALA_LOCK_OWNER_EMAIL}.`
    );
  }

  const displayName = (user.displayName ?? user.email ?? 'Master Admin').slice(0, 100);
  const configRef = doc(db, 'systemConfig', 'masterAdmin');
  const adminRef = doc(db, 'masterAdmins', user.uid);

  const [configSnap, adminSnap] = await Promise.all([
    getDoc(configRef),
    getDoc(adminRef),
  ]);

  const batch = writeBatch(db);
  let hasWrites = false;

  if (!configSnap.exists()) {
    batch.set(configRef, {
      ownerUid: user.uid,
      ownerEmail: LALA_LOCK_OWNER_EMAIL,
      displayName,
      claimedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    hasWrites = true;
  }

  if (!adminSnap.exists()) {
    batch.set(adminRef, {
      uid: user.uid,
      email: LALA_LOCK_OWNER_EMAIL,
      displayName,
      role: 'master_admin',
      grantedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    hasWrites = true;
  }

  if (hasWrites) {
    await batch.commit();
  }
}

export async function grantMasterAdminAccess(params: {
  grantedByUser: User;
  targetUid: string;
  targetEmail: string;
  targetDisplayName: string;
}): Promise<void> {
  const callerEmail = (params.grantedByUser.email ?? '').trim().toLowerCase();
  const targetEmail = params.targetEmail.trim().toLowerCase();
  if (callerEmail !== LALA_LOCK_OWNER_EMAIL || targetEmail !== LALA_LOCK_OWNER_EMAIL) {
    throw new Error(
      `Only ${LALA_LOCK_OWNER_EMAIL} can be Master Admin. Additional Master Admins are disabled.`
    );
  }
  const safeUid = toSafeFirestoreId(params.targetUid, 'uid');
  await setDoc(doc(db, 'masterAdmins', safeUid), {
    uid: safeUid,
    email: LALA_LOCK_OWNER_EMAIL,
    displayName: (params.targetDisplayName || LALA_LOCK_OWNER_EMAIL).slice(0, 100),
    role: 'master_admin',
    grantedBy: params.grantedByUser.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function revokeMasterAdminAccess(targetUid: string): Promise<void> {
  const safeUid = toSafeFirestoreId(targetUid, 'uid');
  await deleteDoc(doc(db, 'masterAdmins', safeUid));
}

export async function fetchMasterAdminPlatformSnapshot(): Promise<{
  users: PlatformUserRecord[];
  businesses: PlatformBusinessRecord[];
  masterAdmins: MasterAdminUser[];
}> {
  try {
    const [usersSnap, businessesSnap, adminsSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'businesses')),
      getDocs(collection(db, 'masterAdmins')),
    ]);

    const masterAdmins: MasterAdminUser[] = adminsSnap.docs.map((d) => {
      const data = d.data() as {
        uid?: string;
        email?: string;
        displayName?: string;
        grantedBy?: string;
        createdAt?: { toMillis?: () => number };
      };
      return {
        uid: data.uid ?? d.id,
        email: data.email ?? '',
        displayName: data.displayName ?? data.email ?? 'Master Admin',
        role: 'master_admin',
        grantedBy: data.grantedBy ?? '',
        createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
      };
    });

    const users: PlatformUserRecord[] = await Promise.all(
      usersSnap.docs.map(async (uDoc) => {
        const uData = uDoc.data() as {
          uid?: string;
          email?: string;
          displayName?: string;
          photoURL?: string;
          activeBusinessId?: string;
          createdAt?: { toMillis?: () => number };
          updatedAt?: { toMillis?: () => number };
        };
        let memberships: PlatformUserRecord['memberships'] = [];
        try {
          const memSnap = await getDocs(collection(db, 'users', uDoc.id, 'memberships'));
          memberships = memSnap.docs.map((m) => {
            const md = m.data() as {
              businessId?: string;
              businessName?: string;
              role?: BusinessRole;
            };
            return {
              businessId: md.businessId ?? m.id,
              businessName: md.businessName ?? 'Business Workspace',
              role: md.role ?? 'viewer',
            };
          });
        } catch {
          memberships = [];
        }
        return {
          uid: uData.uid ?? uDoc.id,
          email: uData.email ?? '',
          displayName: uData.displayName ?? uData.email ?? 'User',
          photoURL: uData.photoURL ?? '',
          activeBusinessId: uData.activeBusinessId ?? '',
          createdAt: uData.createdAt?.toMillis?.() ?? Date.now(),
          updatedAt: uData.updatedAt?.toMillis?.() ?? Date.now(),
          memberships,
        };
      })
    );

    users.sort((a, b) => a.displayName.localeCompare(b.displayName));

    const businesses: PlatformBusinessRecord[] = await Promise.all(
      businessesSnap.docs.map(async (bDoc) => {
        const bData = bDoc.data() as {
          id?: string;
          name?: string;
          ownerId?: string;
          operatorLabel?: string;
          createdAt?: { toMillis?: () => number };
          updatedAt?: { toMillis?: () => number };
        };
        const bizId = bDoc.id;

        const [
          membersSnap,
          ledgersSnap,
          invoicesSnap,
          quotationsSnap,
          purchaseOrdersSnap,
          expensesSnap,
          inventorySnap,
          recurringSnap,
          settingsSnap,
        ] = await Promise.all([
          getDocs(collection(db, 'businesses', bizId, 'members')),
          getDocs(collection(db, 'businesses', bizId, 'ledgers')),
          getDocs(collection(db, 'businesses', bizId, 'invoices')),
          getDocs(collection(db, 'businesses', bizId, 'quotations')),
          getDocs(collection(db, 'businesses', bizId, 'purchaseOrders')),
          getDocs(collection(db, 'businesses', bizId, 'expenses')),
          getDocs(collection(db, 'businesses', bizId, 'inventory')),
          getDocs(collection(db, 'businesses', bizId, 'recurringRules')),
          getDoc(doc(db, 'businesses', bizId, 'financeSettings', 'default')),
        ]);

        const members: BusinessMember[] = membersSnap.docs.map((m) => {
          const md = m.data() as BusinessMember;
          return {
            uid: md.uid ?? m.id,
            email: md.email ?? '',
            displayName: md.displayName ?? md.email ?? 'Member',
            role: md.role ?? 'viewer',
            addedBy: md.addedBy ?? '',
            inviteId: md.inviteId ?? '',
          };
        });

        const ledgers: LedgerDocument[] = await Promise.all(
          ledgersSnap.docs.map(async (lDoc) => {
            const ld = lDoc.data() as Partial<LedgerDocument> & {
              updatedAt?: { toMillis?: () => number };
            };
            const eSnap = await getDocs(
              query(
                collection(db, 'businesses', bizId, 'ledgers', lDoc.id, 'entries'),
                orderBy('order', 'asc')
              )
            );
            const entries = sortEntriesChronologically(
              eSnap.docs.map((ed) =>
                mapDocToLedgerEntry(ed.id, ed.data() as Partial<LedgerEntry>)
              )
            );
            return {
              id: lDoc.id,
              company: ld.company ?? 'Untitled Party',
              fromDate: ld.fromDate ?? '',
              toDate: ld.toDate ?? '',
              openingBalance:
                typeof ld.openingBalance === 'number' ? ld.openingBalance : 0,
              openingRemark: ld.openingRemark ?? '',
              showOpeningRow: ld.showOpeningRow ?? true,
              showSpacerRow: ld.showSpacerRow ?? true,
              numberFormat: ld.numberFormat ?? 'auto',
              entries,
              updatedAt: ld.updatedAt?.toMillis?.() ?? Date.now(),
            };
          })
        );
        ledgers.sort((a, b) => a.company.localeCompare(b.company));

        const invoices: InvoiceDoc[] = invoicesSnap.docs
          .map((d) => {
            const raw = d.data() as Omit<InvoiceDoc, 'updatedAt'> & {
              updatedAt?: { toMillis?: () => number };
            };
            return {
              ...raw,
              id: d.id,
              updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
            } as InvoiceDoc;
          })
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

        const quotations: QuotationDoc[] = quotationsSnap.docs
          .map((d) => {
            const raw = d.data() as Omit<QuotationDoc, 'updatedAt'> & {
              updatedAt?: { toMillis?: () => number };
            };
            return {
              ...raw,
              id: d.id,
              updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
            } as QuotationDoc;
          })
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

        const purchaseOrders: PurchaseOrderDoc[] = purchaseOrdersSnap.docs
          .map((d) => {
            const raw = d.data() as Omit<PurchaseOrderDoc, 'updatedAt'> & {
              updatedAt?: { toMillis?: () => number };
            };
            return {
              ...raw,
              id: d.id,
              updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
            } as PurchaseOrderDoc;
          })
          .sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || ''));

        const expenses: ExpenseDoc[] = expensesSnap.docs
          .map((d) => {
            const raw = d.data() as Omit<ExpenseDoc, 'updatedAt'> & {
              updatedAt?: { toMillis?: () => number };
            };
            return {
              ...raw,
              id: d.id,
              updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
            } as ExpenseDoc;
          })
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

        const inventory: InventoryItem[] = inventorySnap.docs.map((d) => {
          const raw = d.data() as Omit<InventoryItem, 'updatedAt'> & {
            updatedAt?: { toMillis?: () => number };
          };
          return {
            ...raw,
            id: d.id,
            updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
          } as InventoryItem;
        });

        const recurringRules: RecurringRule[] = recurringSnap.docs.map((d) => {
          const raw = d.data() as Omit<RecurringRule, 'updatedAt'> & {
            updatedAt?: { toMillis?: () => number };
          };
          return {
            ...raw,
            id: d.id,
            generatedCount: Number(raw.generatedCount) || 0,
            active: Boolean(raw.active),
            updatedAt: raw.updatedAt?.toMillis?.() ?? Date.now(),
          } as RecurringRule;
        });

        let financeSettings: FinanceSettings | null = null;
        if (settingsSnap.exists()) {
          const sd = settingsSnap.data() as Partial<FinanceSettings> & {
            updatedAt?: { toMillis?: () => number };
          };
          financeSettings = {
            baseCurrency: sd.baseCurrency || 'PKR',
            exchangeRates: {
              ...DEFAULT_EXCHANGE_RATES,
              ...(sd.exchangeRates ?? {}),
            },
            taxPresetId: sd.taxPresetId || 'PK_GST',
            taxName: sd.taxName || 'GST',
            taxRate: typeof sd.taxRate === 'number' ? sd.taxRate : 18,
            taxRegNo: sd.taxRegNo || '',
            categoryBudgets: sanitizeCategoryBudgets(
              sd.categoryBudgets as Record<string, unknown> | undefined
            ),
            updatedAt: sd.updatedAt?.toMillis?.() ?? Date.now(),
          };
        }

        return {
          id: bizId,
          name: bData.name ?? 'Untitled Business',
          ownerId: bData.ownerId ?? '',
          operatorLabel: bData.operatorLabel ?? '',
          createdAt: bData.createdAt?.toMillis?.() ?? Date.now(),
          updatedAt: bData.updatedAt?.toMillis?.() ?? Date.now(),
          members,
          ledgers,
          invoices,
          quotations,
          purchaseOrders,
          expenses,
          inventory,
          recurringRules,
          financeSettings,
        };
      })
    );

    businesses.sort((a, b) => b.updatedAt - a.updatedAt);

    return { users, businesses, masterAdmins };
  } catch (err: unknown) {
    handleFirestoreError(err, OperationType.LIST, 'platform/masterAdmin');
  }
}

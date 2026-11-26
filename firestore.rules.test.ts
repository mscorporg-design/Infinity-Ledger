/**
 * Security Rules Specification Verification Matrix (Dirty Dozen Test Cases)
 * Documents the expected allow/deny behavior enforced by firestore.rules.
 */
export const SECURITY_RULES_TEST_MATRIX = [
  {
    name: 'Denies unauthenticated read on business ledger',
    auth: null,
    op: 'get',
    path: '/businesses/biz-1/ledgers/ledger-1',
    expected: 'DENY',
  },
  {
    name: 'Denies unverified email user from creating profile',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: false } },
    op: 'create',
    path: '/users/u1',
    expected: 'DENY',
  },
  {
    name: 'Denies listing top-level businesses collection directly',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    op: 'list',
    path: '/businesses',
    expected: 'DENY',
  },
  {
    name: 'Allows user to list only their own memberships',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    op: 'list',
    path: '/users/u1/memberships',
    expected: 'ALLOW',
  },
  {
    name: 'Denies user listing another user memberships',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    op: 'list',
    path: '/users/u2/memberships',
    expected: 'DENY',
  },
  {
    name: 'Allows business owner to create business + owner member + membership in batch',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    op: 'batch_create',
    path: '/businesses/biz-1',
    expected: 'ALLOW',
  },
  {
    name: 'Denies viewer from creating or editing ledger entries',
    auth: { uid: 'viewer-1', token: { email: 'v@example.com', email_verified: true } },
    op: 'create',
    path: '/businesses/biz-1/ledgers/ledger-1/entries/row-99',
    expected: 'DENY',
  },
  {
    name: 'Allows editor to add and update ledger entries with server timestamps',
    auth: { uid: 'editor-1', token: { email: 'e@example.com', email_verified: true } },
    op: 'create',
    path: '/businesses/biz-1/ledgers/ledger-1/entries/row-99',
    expected: 'ALLOW',
  },
  {
    name: 'Denies editor from promoting self to owner or inviting users',
    auth: { uid: 'editor-1', token: { email: 'e@example.com', email_verified: true } },
    op: 'update',
    path: '/businesses/biz-1/members/editor-1',
    expected: 'DENY',
  },
  {
    name: 'Denies non-recipient from accepting an invite',
    auth: { uid: 'attacker', token: { email: 'attacker@example.com', email_verified: true } },
    op: 'update',
    path: '/invites/inv-for-bob',
    expected: 'DENY',
  },
  {
    name: 'Denies forged membership role escalation during invite acceptance',
    auth: { uid: 'bob', token: { email: 'bob@example.com', email_verified: true } },
    op: 'create',
    path: '/businesses/biz-1/members/bob',
    expected: 'DENY',
  },
  {
    name: 'Denies extra unlisted keys or oversized string payload on entry',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    op: 'create',
    path: '/businesses/biz-1/ledgers/ledger-1/entries/row-bad',
    expected: 'DENY',
  },
] as const;

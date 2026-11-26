# Security Specification — Lala Lock Date Wise Ledger

## 1. Authentication & Authorization Model
- **Authentication**: Firebase Auth (Google Sign-In via `signInWithPopup`) with verified email (`request.auth.token.email_verified == true`) required for all reads/writes.
- **Default Deny**: Unmatched collections/documents are explicitly denied via `match /{document=**} { allow read, write: if false; }`.
- **RBAC Hierarchy inside Business Workspaces (`/businesses/{businessId}`)**:
  - `owner`: Full control over the business workspace, team members, invites, ledgers, entries, and saved statements.
  - `editor`: Can read and write party ledgers, transaction entries, and saved statements; cannot alter business ownership, rename/delete the business, or manage members/invites.
  - `viewer`: Read-only access to business metadata, ledgers, entries, and saved statements.

## 2. Structural & Data Invariants
1. **Unbounded Arrays Banned**: Ledger entries and saved statement rows are stored exclusively in subcollections (`/entries/{entryId}`), never as arrays inside parent documents.
2. **Ownership & Creation Immutability**:
   - `createdAt` (or `joinedAt`) must equal `request.time` on creation and remain strictly immutable on update.
   - `updatedAt` must equal `request.time` on every create and update.
   - `ownerId` on `/businesses/{businessId}`, `uid` on memberships/members, and `invitedBy`/`toEmail`/`businessId` on `/invites/{inviteId}` are immutable after creation.
   - No user may self-promote to `owner` on an existing business or join an uninvited business; joining requires either creating the business as `owner` (verified via `getAfter` on `/businesses/{businessId}`) or referencing a `pending` invite for the caller's verified lowercase email that transitions to `accepted` in the same batch (`getAfter`).
3. **Strict Schema Allowlists & String Bounds**:
   - Every document enforces exact `hasAll` and `hasOnly` key allowlists on create and `affectedKeys().hasOnly(...)` on update.
   - Every string validates `.size() <= MAX` and every path ID validates `^[a-zA-Z0-9._-]+$` (length 1..120).
4. **Query-Safe List Rules**:
   - All `allow list` rules check `resource.data` directly without calling `get()`/`exists()` inside per-row authorization logic.

## 3. Dirty Dozen Attack Vectors (Must Be Rejected)
1. **Unauthenticated read/write** on `/businesses/{bid}/ledgers/{lid}` -> Rejected (`isSignedIn()` false).
2. **Unverified email token** writing to `/users/{uid}` -> Rejected (`email_verified == true` required).
3. **Privilege escalation**: Viewer or external user setting `role: 'owner'` in `/businesses/{bid}/members/{uid}` -> Rejected (`getAfter` ownerId check + invite role match).
4. **Forged invite acceptance**: User creating membership with mismatched `toEmail` or `role: 'owner'` -> Rejected (`invite.data.toEmail == callerEmail && invite.data.role == request.resource.data.role`).
5. **Cross-user membership enumeration**: `list` on `/users/{otherUid}/memberships` -> Rejected (`isOwner(userId)`).
6. **Direct collection dump**: `list` on `/businesses` -> Rejected (`allow list: if false`).
7. **Unauthorized role mutation**: Editor updating `/businesses/{bid}/members/{uid}` to promote self -> Rejected (`isBusinessOwner(businessId)` required).
8. **Viewer tampering**: Viewer creating/deleting `/businesses/{bid}/ledgers/{lid}/entries/{eid}` -> Rejected (`isBusinessEditor(businessId)` required).
9. **Extra/unlisted fields (parameter pollution)**: Adding `isAdmin: true` to `UserProfile` or `LedgerEntryDoc` -> Rejected (`hasOnly` check).
10. **Oversized string DoS**: Submitting 100KB string in `narration`, `remark`, or `company` -> Rejected (`.size() <= MAX`).
11. **Timestamp spoofing / createdAt rewrite**: Backdating `createdAt` or `updatedAt` != `request.time` -> Rejected.
12. **Path traversal / invalid ID**: Document ID containing spaces, `/` or >120 chars on single-doc access -> Rejected (`isValidId`).

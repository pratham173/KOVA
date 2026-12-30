# Firestore Security Specification — KOVA Studio

## Phase 0: Data Invariants & Access Matrix

### 1. `/users/{userId}` (`UserProfile`)
- **Contains PII**: `email`, `displayName`, `photoURL`, `uid`.
- **Ownership**: Document ID `{userId}` MUST equal `request.auth.uid` for non-admin access.
- **Read**:
  - `get`: Only the document owner (`isOwner(userId)`) or a verified admin (`isAdmin()`).
  - `list`: Only a verified admin (`isAdmin()`). Never allow general collection listing of user PII.
- **Create**:
  - Must be signed in with a verified email (`isVerified()`), `isValidId(userId)`, and `isOwner(userId)`.
  - Strict field whitelist (`hasOnly`) matching `UserProfile` schema.
  - `uid == request.auth.uid`, `email == request.auth.token.email`, `emailVerified == true`.
  - Non-admin callers MUST initialize `role == 'customer'` (cannot self-assign `'admin'`).
  - `createdAt == request.time`, `updatedAt == request.time`, `lastLoginAt == request.time`.
  - All strings strictly bounded (`displayName` 1..120, `email` 3..254, `photoURL` 0..2048 with `''` or `https://` prefix, `provider` in `['google.com', 'password']`).
- **Update**:
  - Action-based updates only:
    - Owner profile/login sync: `affectedKeys().hasOnly(['displayName', 'photoURL', 'provider', 'emailVerified', 'updatedAt', 'lastLoginAt'])`.
    - Immutable fields: `uid`, `email`, `role`, `createdAt` CANNOT be altered by a non-admin owner.
    - Admin role update: only `isAdmin()` may update `role` + `updatedAt`.
    - Every update MUST validate the full `isValidUserProfile(incoming())` schema and require `incoming().updatedAt == request.time`.
- **Delete**:
  - Only `isOwner(userId)` or `isAdmin()`.

### 2. `/users/{userId}/savedItems/{productId}` (`SavedItem`)
- **Ownership**: Nested strictly beneath `/users/{userId}`; `{productId}` must match `^[0-9]{1,10}$`.
- **Read (`get`, `list`)**: Only `isOwner(userId)` or `isAdmin()`.
- **Create**:
  - `isVerified()` and `isOwner(userId)` and `isValidSavedItemId(productId)`.
  - Strict `hasOnly` whitelist: `productId`, `productSlug`, `productName`, `productImage`, `priceMinor`, `currency`, `savedAt`.
  - `productId is int && productId >= 1 && string(productId) == productIdDoc`.
  - `productSlug` matches `^[a-z0-9-]+$` (1..160 chars), `productName` 1..160 chars, `productImage` 0..2048 chars.
  - `priceMinor is int && priceMinor >= 0`, `currency in ['INR', 'USD']`.
  - `savedAt == request.time`.
- **Update**: Disallowed (saved items are idempotently created or deleted; prevents timestamp/price tampering).
- **Delete**: Only `isOwner(userId)` or `isAdmin()`.

### 3. `/admins/{userId}` (`AdminRole`)
- **Read**: `get` allowed for `isOwner(userId)` or `isAdmin()`; `list` allowed only for `isAdmin()`.
- **Create / Update / Delete**: Strictly `isAdmin()` only. Regular users can NEVER grant themselves admin privileges.
- **Bootstrap Admin**: Verified runtime admin email (`pratham28may2007@gmail.com` with `request.auth.token.email_verified == true`) OR existing `/admins/{request.auth.uid}` document.

### 4. Global Catch-All
- `match /{document=**} { allow read, write: if false; }` denies every unspecified path (including `/test/connection` health probe which intentionally returns `permission-denied` to confirm online reachability without exposing data).

---

## Phase 1: The Dirty Dozen Attack Payloads

1. **Unauthenticated User Profile Read**: Anonymous client calls `getDoc('/users/uid-alice')` -> **DENY**.
2. **Unauthenticated Profile Enumeration**: Anonymous or non-admin authenticated user calls `getDocs('/users')` -> **DENY** (protects PII).
3. **Cross-User PII Snooping**: Authenticated user `uid-bob` calls `getDoc('/users/uid-alice')` -> **DENY**.
4. **Privilege Escalation on Create**: Authenticated user `uid-bob` creates `/users/uid-bob` with `{ role: 'admin' }` -> **DENY**.
5. **Privilege Escalation on Update (Shadow Update)**: Authenticated user `uid-bob` updates `/users/uid-bob` with `{ role: 'admin', updatedAt: request.time }` -> **DENY**.
6. **Admin Directory Self-Insertion**: Authenticated non-admin `uid-bob` creates `/admins/uid-bob` -> **DENY**.
7. **Unverified Email Admin Spoofing**: Attacker with `email: 'pratham28may2007@gmail.com'` and `email_verified: false` tries to list `/users` or write `/admins/attacker` -> **DENY**.
8. **Immutable Field Tampering**: Authenticated owner `uid-alice` tries to mutate `uid`, `email`, or `createdAt` on `/users/uid-alice` -> **DENY**.
9. **Spoofed / Backdated Timestamp**: Authenticated owner `uid-alice` creates `/users/uid-alice` with a client-fabricated `createdAt` != `request.time` -> **DENY**.
10. **Storage Exhaustion / Oversized Payload**: Authenticated owner writes a 500-character `displayName` or injects extra undeclared field `evilBlob: '...'` -> **DENY**.
11. **Malformed Photo URL Injection**: Authenticated owner writes `photoURL: 'javascript:alert(1)'` -> **DENY** (only empty string or `https://` permitted).
12. **Cross-User Saved Item Tampering & Negative Price**: User `uid-bob` tries to create/delete `/users/uid-alice/savedItems/1` OR owner writes `priceMinor: -500` -> **DENY**.

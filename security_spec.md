# VerdeChain Firestore Security Specification (TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}`, `/users/{userId}/preferences/{prefId}`, and `/users/{userId}/saves/{saveId}` belongs solely to `request.auth.uid == userId`. No cross-user reads, list queries, creates, updates, or deletes are permitted.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **PII Isolation**: Email and profile fields reside exclusively in `/users/{userId}` with owner-only `get` access (no public listing).
4. **Immutable Ownership & Creation Timestamps**: `uid` / `userId`, `id`, and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Native Map Enforcement**: `gameState` is stored as a native Firestore `map`, never a raw JSON string blob.

## 2. Adversarial Payloads Blocked (Dirty Dozen)
1. Unauthenticated `get` on `/users/uid1/saves/save_1` -> `PERMISSION_DENIED`.
2. Cross-user `get` or `list` on `/users/otherUid/saves` -> `PERMISSION_DENIED`.
3. Unverified email (`email_verified: false`) writing `/users/uid1` -> `PERMISSION_DENIED`.
4. Shadow field injection (`{ isAdmin: true }` or `{ role: 'admin' }`) on `/users/uid1` or `/saves/{saveId}` -> `PERMISSION_DENIED` (`hasOnly`).
5. Spoofed `userId` (`userId: 'otherUid'`) inside `/users/uid1/saves/save_1` -> `PERMISSION_DENIED`.
6. Oversized `id` or `saveId` (>128 chars or invalid characters) -> `PERMISSION_DENIED` (`isValidId`).
7. Oversized `name` (>80 chars) or empty `name` on save slot -> `PERMISSION_DENIED`.
8. Client-spoofed `createdAt` or `updatedAt` not matching `request.time` -> `PERMISSION_DENIED`.
9. Mutating `createdAt` or `userId` during save overwrite -> `PERMISSION_DENIED`.
10. Invalid `facilityTier` enum value (`'mansion'`) on save slot -> `PERMISSION_DENIED`.
11. Passing stringified JSON instead of a `map` for `gameState` -> `PERMISSION_DENIED`.
12. Out-of-range `sfxVolume` (>1 or <0) or `heat` (>100 or <0) -> `PERMISSION_DENIED`.

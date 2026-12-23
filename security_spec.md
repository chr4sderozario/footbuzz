# FootBuzz 2.0 Security Specification (Phase 0 TDD)

## 1. Data Invariants
- Every document in `/users/{userId}` MUST belong strictly to `request.auth.uid == userId`.
- Email addresses and profile preferences are PII and MUST NEVER be readable or listable by any other user.
- `uid` and `createdAt` are immutable once created. `createdAt` and `updatedAt` MUST match `request.time`.
- All array fields (`favoriteTeamIds`, `favoriteNationalTeamIds`, `favoritePlayerIds`, `favoriteCompetitionIds`, `favoriteMatchIds`) MUST have strict maximum size caps to prevent resource exhaustion.
- Every document in `/subscriptions/{userId}` is strictly system-managed: authenticated users can read ONLY their own record (`get`), and NO client SDK may `create`, `update`, `delete`, or `list` subscription records.
- Default-deny catch-all closes every other Firestore path.

## 2. Dirty Dozen Test Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/alice`.
2. Authenticated user `bob` reading `/users/alice` (PII isolation).
3. Authenticated user `bob` listing `/users` collection (no blanket list).
4. User `alice` creating `/users/alice` with `uid: "bob"` (identity spoofing).
5. User `alice` creating `/users/alice` with extra shadow field `isAdmin: true`.
6. User `alice` creating `/users/alice` with forged `createdAt` timestamp != `request.time`.
7. User `alice` creating `/users/alice` with `favoriteTeamIds` exceeding 50 items.
8. User `alice` updating `/users/alice` to alter immutable `uid` or `createdAt`.
9. User `alice` updating `/users/alice` with `displayName` exceeding 80 characters.
10. User `alice` writing `/subscriptions/alice` with `plan: "FOOTBUZZ_PLUS", status: "ACTIVE"` from client SDK.
11. User `bob` reading `/subscriptions/alice`.
12. Any user reading or writing `/admin/config` or any unmapped path (default deny).

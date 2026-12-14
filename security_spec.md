# Security Specification — Indopanet Cloud Storage

## 1. Data Invariants
1. **PII Isolation**: User profiles (`/users/{userId}/private/profile`) contain email and display metadata and are readable/writable strictly by `request.auth.uid == userId`.
2. **Project Ownership**: Every `HydraulicProject` in `/projects/{projectId}` has an immutable `ownerId` matching the authenticated, email-verified creator's `request.auth.uid`.
3. **Scenario Master Gate**: Every `ProjectScenario` under `/projects/{projectId}/scenarios/{scenarioId}` belongs to an existing parent `HydraulicProject` owned by `request.auth.uid`.
4. **Payload Boundaries**: `inpContent` is strictly bounded (`<= 800000` bytes), `gisOverlayGeoJson` (`<= 150000` bytes), IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and all timestamps must equal `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/list on `/projects`**: `auth == null` -> Denied.
2. **Spoofed `ownerId` on project create**: `ownerId: "victim_uid"` while `auth.uid == "attacker_uid"` -> Denied.
3. **Unverified email write**: `auth.token.email_verified == false` -> Denied.
4. **Shadow/ghost field injection**: Creating a project with `{ ..., isAdmin: true }` -> Denied by `keys().hasOnly(...)`.
5. **Client-forged timestamps**: Creating a project with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> Denied by `incoming().createdAt == request.time`.
6. **Immutable `ownerId` mutation on update**: Changing `ownerId` during `update` -> Denied.
7. **Immutable `createdAt` mutation on update**: Changing `createdAt` during `update` -> Denied.
8. **ID Poisoning**: Creating `/projects/invalid$id..` or 500-char ID -> Denied by `isValidId()`.
9. **Denial-of-Wallet oversized payload**: `inpContent` > 800,000 chars or `name` > 120 chars -> Denied.
10. **Cross-user PII read**: `attacker_uid` reading `/users/victim_uid/private/profile` -> Denied.
11. **Orphaned Scenario write**: Creating `/projects/nonexistent/scenarios/s1` -> Denied by parent `exists()` + `get()`.
12. **Blanket list query by non-owner**: Listing `/projects` without `where('ownerId', '==', uid)` -> Denied by `resource.data.ownerId == request.auth.uid`.

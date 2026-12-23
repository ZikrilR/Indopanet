# Security Specification — Indopanet Cloud Sync & Collaboration

## 1. Data Invariants
1. **PII Isolation**: User profiles (`/users/{userId}/private/profile`) contain email and display metadata and are readable/writable strictly by `request.auth.uid == userId`. Collaboration invites use opaque UIDs and shareable Project IDs — never public email lookup.
2. **Project Ownership**: Every `HydraulicProject` in `/projects/{projectId}` has an immutable `ownerId` matching the authenticated, email-verified creator's `request.auth.uid`.
3. **Member Subcollection Gate (Master Gate)**: Collaboration membership lives in `/projects/{projectId}/members/{memberUid}` (never unbounded arrays). Every subcollection (`scenarios`, `patches`, `presence`, `comments`, `revisions`) verifies parent project ownership or active membership with instant synchronous revocation upon member deletion.
4. **Role Partitioning (Tiered Identity)**:
   - `owner`: Full read/write/delete on project, member management, revisions, sharing toggle.
   - `editor`: Can read project, push granular patches, update project snapshot fields (`inpContent`, `nodeCount`, `linkCount`, `updatedAt`), post/resolve comments, publish own presence, save revisions. Cannot mutate `ownerId`, `isPublic`, `createdAt`, or member list.
   - `viewer`: Read-only on project/patches/comments/revisions, can publish own presence cursor and post/edit own comments.
5. **Payload Boundaries & Temporal Integrity**: `inpContent <= 800000`, `gisOverlayGeoJson <= 150000`, `payloadJson <= 120000`, comment `text <= 1000`, IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), `lat` in `[-90, 90]`, `lng` in `[-180, 180]`, timestamps strictly equal `request.time`.
6. **Joined Project Pointer**: `/users/{userId}/joinedProjects/{projectId}` stores lightweight references strictly scoped to `userId` so collaborators can list shared projects without blanket `/projects` list rules.

## 2. Adversarial "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/list on `/projects`**: `auth == null` -> Denied.
2. **Spoofed `ownerId` on project create**: `ownerId: "victim_uid"` while `auth.uid == "attacker_uid"` -> Denied.
3. **Unverified email write**: `auth.token.email_verified == false` -> Denied.
4. **Shadow/ghost field injection**: Creating a project/patch/comment with `{ ..., isAdmin: true }` -> Denied by `keys().hasOnly(...)`.
5. **Client-forged timestamps**: Creating a patch/comment/revision with `createdAt: Timestamp(2020-01-01)` -> Denied by `== request.time`.
6. **Immutable `ownerId` / `createdAt` mutation on update**: Changing `ownerId` or `createdAt` during `update` -> Denied.
7. **Self-promotion in `/members`**: An `editor` or stranger writing `/projects/{p}/members/{uid}` with `role: "owner"` -> Denied (only project owner can write members, and role must be `'editor' | 'viewer'`).
8. **ID Poisoning**: Creating `/projects/invalid$id..` or 500-char doc ID -> Denied by `isValidId()`.
9. **Denial-of-Wallet oversized payload**: `inpContent > 800000`, `payloadJson > 120000`, or comment `text > 1000` -> Denied.
10. **Cross-user presence spoofing**: User A writing `/projects/{p}/presence/userB` -> Denied by `request.auth.uid == presenceUserId`.
11. **Out-of-bounds cursor/comment coordinates**: Writing `lat: 999` or `lng: -500` -> Denied by numeric bounds guard.
12. **Blanket list query by non-owner**: Listing `/projects` without `where('ownerId', '==', uid)` -> Denied by `existing().ownerId == request.auth.uid`.
13. **Unauthenticated read on non-existent `/projects/{id}`**: `auth == null` -> Denied (`resource == null` requires `isSignedIn()`), preventing anonymous probing while allowing signed-in existence checks without NullPointer errors.
14. **Spoofed or unauthorized `connectedUsers` write**: Writing another user's UID or registering onto a private non-member project in `/projects/{p}/connectedUsers/{uid}` -> Denied by `isOwner(memberUid)` and `canReadProjectSubcollection(projectId)`. Emails are excluded from both `members` and `connectedUsers`.

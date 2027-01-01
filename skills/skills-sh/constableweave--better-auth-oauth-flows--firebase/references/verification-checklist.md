# Firebase — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `firestore.rules` pins `rules_version = '2';` and closes with a root `match /{document=**} { allow read, write: if false; }` default-deny block.
- [ ] Every tenant collection checks `request.auth != null`, `email_verified == true`, and signed custom claims (`org_id`, `role`).
- [ ] Create and update rules validate exact key allowlists (`hasOnly`), field types, string lengths, and `request.time` server timestamps.
- [ ] Immutable fields (`orgId`, `createdBy`, `createdAt`) are protected via `resource.data.diff(request.resource.data).affectedKeys()`.
- [ ] Server-owned collections such as `auditLogs` and billing ledgers enforce `allow create, update, delete: if false;`.

## 2. Runtime & Reliability Verification

- [ ] `@firebase/rules-unit-testing` passes positive assertions for authorized org members and admins in the Emulator Suite.
- [ ] Negative emulator tests confirm cross-org reads, unverified accounts, and attempts to mutate `createdBy` or `orgId` fail with `PERMISSION_DENIED`.
- [ ] Composite indexes in `firestore.indexes.json` match all multi-field `where` + `orderBy` queries without index-missing runtime errors.

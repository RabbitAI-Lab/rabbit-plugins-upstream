# Firebase — Detailed Architecture Guide (Firestore Rules v2 / Custom Claims, Field-Diff Guards & Default-Deny Authorization)

## 1. Default-Deny Firestore Security Rules & Custom Claim Isolation

- Pin `rules_version = '2';` at the top of `firestore.rules` and terminate the root scope with an explicit `match /{document=**} { allow read, write: if false; }` fallback so no new collection ships open by accident.
- Authenticate every rule via `request.auth != null` and bind multi-tenant reads/writes to cryptographically signed custom claims (`request.auth.token.org_id == orgId`) rather than client-writable profile fields.
- Validate every `create` and `update` against an explicit key allowlist (`request.resource.data.keys().hasOnly(...)`), strict field types (`is string`, `is int`, `is timestamp`), and bounded string lengths.
- Enforce immutability on `orgId`, `createdBy`, and `createdAt` during updates using `resource.data.diff(request.resource.data).affectedKeys().hasOnly([...])` so clients cannot rewrite ownership or audit history.
- Keep cross-document `get()` / `exists()` calls inside rules minimal (strictly below the 10-call per-request ceiling) and remember each `get()` incurs a billable Firestore read.
- Remember that Firestore rules are not filters: every client `query()` must include the exact `where('orgId', '==', ...)` constraint enforced by the `allow list:` predicate or the query fails closed.
- Restrict server-controlled state transitions (subscription status, role grants, ledger postings) to `allow write: if false;` so mutations occur solely through Firebase Admin SDK Cloud Functions.

## 2. Emulator-Driven Rules Testing, App Check & Trigger Idempotency

- Run `@firebase/rules-unit-testing` suites against the local Firestore Emulator in CI, asserting both allowed positive paths and denied cross-tenant, unauthenticated, and field-tampering attempts.
- Enable Firebase App Check enforcement on Firestore, Storage, and Callable Cloud Functions v2 (`enforceAppCheck: true`) to block automated abuse from unattested clients.
- Make Cloud Functions v2 Firestore triggers idempotent by recording `event.id` in a processed-events collection inside `db.runTransaction(...)` because triggers deliver at-least-once.
- Check `firestore.indexes.json` into version control and deploy rules and indexes atomically via `firebase deploy --only firestore:rules,firestore:indexes` from CI.
- Avoid unbounded fan-out writes inside Firestore triggers and never update the exact document fields that re-trigger the same `onDocumentUpdated` listener without an explicit state guard.
- Require `request.resource.data.updatedAt == request.time` on client writes so clients must pass `serverTimestamp()` instead of forging arbitrary past or future timestamps.
- Keep individual Firestore documents well under 1 MiB and below 1 write/sec sustained hot-document contention by sharding high-frequency counters into subcollections.

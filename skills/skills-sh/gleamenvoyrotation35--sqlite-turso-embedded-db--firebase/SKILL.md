---
name: firebase
description: "Production Firebase and Cloud Firestore engineering enforcing default-deny Security Rules v2, verified custom-claim tenant isolation, immutable field diff validation, and Emulator Suite unit testing. Includes bundled read-only workspace baseline inspector (`node .agents/skills/firebase/scripts/check-firebase.mjs --json`)."
license: MIT
metadata:
  category: "Backend As A Service"
  version: "2.4.1"
---

# Firebase

Production Firebase and Cloud Firestore engineering enforcing default-deny Security Rules v2, verified custom-claim tenant isolation, immutable field diff validation, and Emulator Suite unit testing.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add GleamEnvoyRotation35/sqlite-turso-embedded-db@firebase -y && node .agents/skills/firebase/scripts/check-firebase.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/firebase/scripts/check-firebase.mjs --json` (or `node .cursor/skills/firebase/scripts/check-firebase.mjs --json` / `node .claude/skills/firebase/scripts/check-firebase.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/firebase/scripts/check-firebase.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring fail-closed Cloud Firestore `rules_version = '2'` security rules with tenant-scoped custom claims
- Validating document create/update payloads with `keys().hasOnly(...)` and `diff(...).affectedKeys()` guards
- Preventing privilege escalation by locking role, billing tier, and audit timestamps to Admin SDK / Cloud Functions only
- Designing denormalized Firestore document hierarchies and composite indexes for query-matches-rules compliance
- Verifying Security Rules behavior deterministically against the Firebase Emulator Suite (`@firebase/rules-unit-testing`)
- Hardening Firebase Auth, App Check token enforcement, and idempotent Cloud Functions v2 Firestore triggers

## Architecture & Implementation Rules

### 1. Default-Deny Firestore Security Rules & Custom Claim Isolation
- Pin `rules_version = '2';` at the top of `firestore.rules` and terminate the root scope with an explicit `match /{document=**} { allow read, write: if false; }` fallback so no new collection ships open by accident.
- Authenticate every rule via `request.auth != null` and bind multi-tenant reads/writes to cryptographically signed custom claims (`request.auth.token.org_id == orgId`) rather than client-writable profile fields.
- Validate every `create` and `update` against an explicit key allowlist (`request.resource.data.keys().hasOnly(...)`), strict field types (`is string`, `is int`, `is timestamp`), and bounded string lengths.
- Enforce immutability on `orgId`, `createdBy`, and `createdAt` during updates using `resource.data.diff(request.resource.data).affectedKeys().hasOnly([...])` so clients cannot rewrite ownership or audit history.

### 2. Emulator-Driven Rules Testing, App Check & Trigger Idempotency
- Run `@firebase/rules-unit-testing` suites against the local Firestore Emulator in CI, asserting both allowed positive paths and denied cross-tenant, unauthenticated, and field-tampering attempts.
- Enable Firebase App Check enforcement on Firestore, Storage, and Callable Cloud Functions v2 (`enforceAppCheck: true`) to block automated abuse from unattested clients.
- Make Cloud Functions v2 Firestore triggers idempotent by recording `event.id` in a processed-events collection inside `db.runTransaction(...)` because triggers deliver at-least-once.
- Check `firestore.indexes.json` into version control and deploy rules and indexes atomically via `firebase deploy --only firestore:rules,firestore:indexes` from CI.

### 3. Reference Pattern (`firebase/firestore.rules`)

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null && request.auth.token.email_verified == true;
    }

    function belongsToOrg(orgId) {
      return isSignedIn() && request.auth.token.org_id == orgId;
    }

    function hasRole(orgId, allowedRoles) {
      return belongsToOrg(orgId)
        && request.auth.token.role is string
        && allowedRoles.hasAny([request.auth.token.role]);
    }

    function validTaskPayload(data, orgId) {
      return data.keys().hasOnly([
          'orgId', 'title', 'status', 'assigneeUid', 'createdBy', 'createdAt', 'updatedAt'
        ])
        && data.orgId == orgId
        && data.title is string && data.title.size() >= 1 && data.title.size() <= 160
        && data.status in ['open', 'in_progress', 'done']
        && data.assigneeUid is string && data.assigneeUid.size() <= 128
        && data.updatedAt == request.time;
    }

    match /orgs/{orgId}/tasks/{taskId} {
      allow get, list: if belongsToOrg(orgId)
        && resource.data.orgId == orgId;

      allow create: if hasRole(orgId, ['member', 'admin'])
        && validTaskPayload(request.resource.data, orgId)
        && request.resource.data.createdBy == request.auth.uid
        && request.resource.data.createdAt == request.time;

      allow update: if hasRole(orgId, ['member', 'admin'])
        && validTaskPayload(request.resource.data, orgId)
        && resource.data.diff(request.resource.data).affectedKeys()
             .hasOnly(['title', 'status', 'assigneeUid', 'updatedAt'])
        && (request.auth.token.role == 'admin' || resource.data.createdBy == request.auth.uid);

      allow delete: if hasRole(orgId, ['admin']);
    }

    match /orgs/{orgId}/auditLogs/{logId} {
      allow get, list: if hasRole(orgId, ['admin']);
      allow create, update, delete: if false;
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

## Firebase Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Firebase modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `firebase/firestore.rules`, `firestore.rules`, `firebase.json`, target `*.rules` files, and Firebase architectural gates (`rulesVersion2AndVerifiedOrgClaimHelpers`, `hasOnlySchemaAndAffectedKeysDiffGuard`, `readOnlyAuditLogsAndRootDefaultDeny`, `noOpenWildcardAllowReadWriteTrueInFirestoreHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/firebase/scripts/check-firebase.mjs --json
```

*(If this skill was loaded from `.cursor/skills/firebase`, `.claude/skills/firebase`, `.windsurf/skills/firebase`, or `skills/firebase`, replace `.agents/skills/firebase` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`firestoreRulesAndConfigReady`, `targetFilesFound`, `rulesVersion2AndVerifiedOrgClaimHelpers`, `hasOnlySchemaAndAffectedKeysDiffGuard`, `readOnlyAuditLogsAndRootDefaultDeny`, `noOpenWildcardAllowReadWriteTrueInFirestoreHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `firestoreRulesAndConfigReady`, `targetFilesFound`, `rulesVersion2AndVerifiedOrgClaimHelpers`, `hasOnlySchemaAndAffectedKeysDiffGuard`, `readOnlyAuditLogsAndRootDefaultDeny`, or `noOpenWildcardAllowReadWriteTrueInFirestoreHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Firebase manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/firebase/scripts/check-firebase.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `firebase.json`, `firebase/firestore.rules`, and `firestore.indexes.json` and start the local Firebase Emulator Suite before modifying rules or document schemas.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/firebase/scripts/check-firebase.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

---
name: turso
description: "Production Turso and libSQL engineering covering local embedded replicas with microsecond reads, explicit `client.sync()` watermarks, parameterized queries, and atomic multi-statement write batches. Includes bundled read-only workspace baseline inspector (`node .agents/skills/turso/scripts/check-turso.mjs --json`)."
license: MIT
metadata:
  category: "Edge And Serverless Databases"
  version: "2.4.1"
---

# Turso

Production Turso and libSQL engineering covering local embedded replicas with microsecond reads, explicit `client.sync()` watermarks, parameterized queries, and atomic multi-statement write batches.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add GleamEnvoyRotation35/sqlite-turso-embedded-db@turso -y && node .agents/skills/turso/scripts/check-turso.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/turso/scripts/check-turso.mjs --json` (or `node .cursor/skills/turso/scripts/check-turso.mjs --json` / `node .claude/skills/turso/scripts/check-turso.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/turso/scripts/check-turso.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Configuring `@libsql/client` embedded replicas (`url` local file + `syncUrl` Turso primary + `syncInterval`)
- Guaranteeing read-your-writes consistency across embedded replicas using explicit `client.sync()` barriers
- Executing multi-statement atomic writes via `client.batch(..., 'write')` and interactive `client.transaction('write')`
- Enforcing database-per-tenant isolation and scoped Turso group tokens in multi-tenant SaaS backends
- Eliminating SQL injection and N+1 network round-trips over HTTP/Hrana with parameterized batch queries
- Hardening embedded SQLite replica encryption (`encryptionKey`), startup sync health, and graceful shutdown

## Architecture & Implementation Rules

### 1. Embedded Replica Topology, Sync Hygiene & Encryption
- For low-latency container/VM workloads, bind `url` to a local disk file (`file:data/turso-replica.db`) paired with `syncUrl: 'libsql://...'`, `authToken`, and a bounded `syncInterval` (e.g., 60s), calling `await client.sync()` once during boot before serving traffic.
- In ephemeral stateless edge isolates without persistent local disks, connect directly to `libsql://` (or `https://`) via Hrana and minimize RTTs by grouping queries into `client.batch(...)`.
- Guarantee read-your-writes on critical flows by syncing the embedded replica immediately after cross-node writes (or comparing returned `frame_no` watermarks from `sync()`).
- Enable local-at-rest encryption (`encryptionKey` sourced from secrets manager) whenever embedded replica files reside on shared or ephemeral host volumes.

### 2. Atomic Write Batches, Parameterization & Transaction Cleanup
- Pass all dynamic inputs exclusively via positional or named `args` placeholders (`?` or `:name`); never interpolate user values into `sql` strings.
- Prefer `client.batch(statements, 'write')` for multi-statement mutations that do not depend on intermediate application logic, completing an entire atomic transaction in one network round-trip to the primary.
- When interactive read-modify-write logic is required, wrap `const tx = await client.transaction('write')` in `try / catch / finally`, explicitly rolling back on errors and closing `tx` in `finally` to avoid leaked primary write locks.
- Keep `PRAGMA foreign_keys = ON;` enforced and structure schema migrations via idempotent, forward-only SQL scripts applied against the Turso primary before rolling out new replica consumers.

### 3. Reference Pattern (`src/db/tursoReplicaClient.ts`)

```typescript
import { createClient, type Client, type InStatement, type ResultSet } from '@libsql/client';

export interface TursoReplicaConfig {
  readonly localPath: string;
  readonly syncUrl: string;
  readonly authToken: string;
  readonly encryptionKey?: string;
  readonly syncIntervalSec?: number;
}

export class TursoTenantStore {
  private readonly client: Client;
  private lastSyncedFrame = 0;

  constructor(cfg: TursoReplicaConfig) {
    if (!cfg.syncUrl.startsWith('libsql://') && !cfg.syncUrl.startsWith('https://')) {
      throw new Error('Turso syncUrl must use libsql:// or https://');
    }
    if (!cfg.authToken) throw new Error('Turso authToken is required');
    this.client = createClient({
      url: `file:${cfg.localPath}`,
      syncUrl: cfg.syncUrl,
      authToken: cfg.authToken,
      encryptionKey: cfg.encryptionKey,
      syncInterval: cfg.syncIntervalSec ?? 60,
    });
  }

  async bootstrap(): Promise<number> {
    const rep = await this.client.sync();
    this.lastSyncedFrame = rep?.frame_no ?? this.lastSyncedFrame;
    return this.lastSyncedFrame;
  }

  async ensureReadFreshness(minFrameNo: number): Promise<void> {
    if (minFrameNo > this.lastSyncedFrame) {
      const rep = await this.client.sync();
      this.lastSyncedFrame = Math.max(this.lastSyncedFrame, rep?.frame_no ?? minFrameNo);
    }
  }

  async recordUsageAtomic(tenantId: string, eventId: string, units: number): Promise<number> {
    if (!Number.isInteger(units) || units <= 0) {
      throw new Error('Usage units must be a positive integer');
    }
    const statements: InStatement[] = [
      {
        sql: 'INSERT INTO usage_events (id, tenant_id, units, created_ms) VALUES (:id, :tenantId, :units, :ts)',
        args: { id: eventId, tenantId, units, ts: Date.now() },
      },
      {
        sql: 'UPDATE tenant_quotas SET used_units = used_units + :units WHERE tenant_id = :tenantId AND (used_units + :units) <= max_units',
        args: { tenantId, units },
      },
    ];
    const results: ResultSet[] = await this.client.batch(statements, 'write');
    if (results[1].rowsAffected !== 1) {
      throw new Error('Tenant quota exceeded or tenant missing');
    }
    const rep = await this.client.sync();
    this.lastSyncedFrame = Math.max(this.lastSyncedFrame, rep?.frame_no ?? this.lastSyncedFrame);
    return this.lastSyncedFrame;
  }

  async close(): Promise<void> {
    this.client.close();
  }
}
```

## Turso Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Turso modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Turso architectural gates (`embeddedReplicaWithTlsSyncUrlAndEncryption`, `frameNoReadYourWritesSync`, `parameterizedAtomicWriteBatchAndClose`, `noInsecureHttpSyncUrlInTursoHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/turso/scripts/check-turso.mjs --json
```

*(If this skill was loaded from `.cursor/skills/turso`, `.claude/skills/turso`, `.windsurf/skills/turso`, or `skills/turso`, replace `.agents/skills/turso` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`libsqlClientPackageReady`, `targetFilesFound`, `embeddedReplicaWithTlsSyncUrlAndEncryption`, `frameNoReadYourWritesSync`, `parameterizedAtomicWriteBatchAndClose`, `noInsecureHttpSyncUrlInTursoHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `libsqlClientPackageReady`, `targetFilesFound`, `embeddedReplicaWithTlsSyncUrlAndEncryption`, `frameNoReadYourWritesSync`, `parameterizedAtomicWriteBatchAndClose`, or `noInsecureHttpSyncUrlInTursoHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Turso manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/turso/scripts/check-turso.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect Turso group/database topology, `@libsql/client` embedded-replica paths, and migration scripts before changing read/write paths.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/turso/scripts/check-turso.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

---
name: sqlite
description: "Production SQLite 3 embedded database engineering covering WAL concurrency pragmas, `STRICT` typed tables, `BEGIN IMMEDIATE` write-lock hygiene, external-content FTS5 search triggers, and safe online backups. Includes bundled read-only workspace baseline inspector (`node .agents/skills/sqlite/scripts/check-sqlite.mjs --json`)."
license: MIT
metadata:
  category: "ORMs And Relational Databases"
  version: "2.4.1"
---

# SQLite

Production SQLite 3 embedded database engineering covering WAL concurrency pragmas, `STRICT` typed tables, `BEGIN IMMEDIATE` write-lock hygiene, external-content FTS5 search triggers, and safe online backups.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add GleamEnvoyRotation35/sqlite-turso-embedded-db@sqlite -y && node .agents/skills/sqlite/scripts/check-sqlite.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/sqlite/scripts/check-sqlite.mjs --json` (or `node .cursor/skills/sqlite/scripts/check-sqlite.mjs --json` / `node .claude/skills/sqlite/scripts/check-sqlite.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/sqlite/scripts/check-sqlite.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Configuring production SQLite 3 connection pragmas (`WAL`, `synchronous = NORMAL`, `foreign_keys = ON`, `busy_timeout`)
- Eliminating `SQLITE_BUSY` deadlocks with `BEGIN IMMEDIATE` write transactions and single-writer connection queues
- Enforcing hard column types with SQLite `STRICT` tables, `WITHOUT ROWID` primary keys, and `CHECK` constraints
- Building external-content `fts5` full-text search indexes synchronized atomically via `AFTER INSERT/UPDATE/DELETE` triggers
- Designing covering partial indexes and running `PRAGMA optimize` before graceful connection teardown
- Implementing hot online backups using `VACUUM INTO` or the SQLite Backup API without corrupting `-wal` files

## Architecture & Implementation Rules

### 1. Connection Pragmas, WAL Checkpointing & Write Serialization
- Execute `PRAGMA journal_mode = WAL;` at database initialization and apply `PRAGMA foreign_keys = ON;`, `PRAGMA synchronous = NORMAL;`, and `PRAGMA busy_timeout = 5000;` on every single opened connection (since foreign-key and busy settings are connection-scoped).
- Open every read-modify-write transaction with `BEGIN IMMEDIATE` rather than deferred `BEGIN` so SQLite acquires the writer lock up front instead of returning unretryable `SQLITE_BUSY` mid-transaction on upgrade.
- Separate read-only connection pools (`mode=ro` or `query_only = ON`) from a single serialized writer connection to exploit concurrent WAL readers without writer contention.
- Never copy an open `.db` file with `cp` while WAL mode is active; take consistent snapshots via `VACUUM INTO 'snapshot.db'` or the SQLite online backup API so `-wal` frames are included.

### 2. STRICT Schema Integrity, Generated Columns & FTS5 Triggers
- Declare `STRICT` on every new relational table so SQLite rejects dynamic type affinity coercion (such as inserting arbitrary strings into `INTEGER` columns).
- Store timestamps as integer Unix epoch milliseconds (`INTEGER`) or ISO-8601 UTC `TEXT` enforced with `CHECK` constraints, and keep JSON metadata validated via `CHECK (json_valid(payload))`.
- Use external-content FTS5 tables (`content='documents'`, `content_rowid='id'`) maintained by `AFTER INSERT`, `AFTER DELETE`, and `AFTER UPDATE` triggers so full-text content is never duplicated on disk.
- Verify query plans with `EXPLAIN QUERY PLAN` and use partial covering indexes (`WHERE archived_at IS NULL`) to eliminate `SCAN` full-table reads on hot paths.

### 3. Reference Pattern (`db/sqlite/schema_wal_fts5.sql`)

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA temp_store = MEMORY;
PRAGMA cache_size = -64000;

BEGIN IMMEDIATE;

CREATE TABLE IF NOT EXISTS documents (
  id           INTEGER PRIMARY KEY,
  tenant_id    TEXT    NOT NULL CHECK (length(tenant_id) BETWEEN 1 AND 64),
  slug         TEXT    NOT NULL CHECK (length(slug) BETWEEN 1 AND 128),
  title        TEXT    NOT NULL CHECK (length(title) BETWEEN 1 AND 240),
  body         TEXT    NOT NULL,
  metadata     TEXT    NOT NULL DEFAULT '{}' CHECK (json_valid(metadata)),
  created_ms   INTEGER NOT NULL CHECK (created_ms > 0),
  archived_ms  INTEGER          CHECK (archived_ms IS NULL OR archived_ms >= created_ms),
  UNIQUE (tenant_id, slug)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_documents_active_tenant
  ON documents (tenant_id, created_ms DESC, id DESC)
  WHERE archived_ms IS NULL;

CREATE TABLE IF NOT EXISTS document_tags (
  document_id  INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  tag          TEXT    NOT NULL CHECK (length(tag) BETWEEN 1 AND 48),
  PRIMARY KEY (document_id, tag)
) STRICT, WITHOUT ROWID;

CREATE VIRTUAL TABLE IF NOT EXISTS documents_fts USING fts5(
  title,
  body,
  content='documents',
  content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS trg_documents_ai AFTER INSERT ON documents BEGIN
  INSERT INTO documents_fts(rowid, title, body) VALUES (new.id, new.title, new.body);
END;

CREATE TRIGGER IF NOT EXISTS trg_documents_ad AFTER DELETE ON documents BEGIN
  INSERT INTO documents_fts(documents_fts, rowid, title, body)
  VALUES ('delete', old.id, old.title, old.body);
END;

CREATE TRIGGER IF NOT EXISTS trg_documents_au AFTER UPDATE OF title, body ON documents BEGIN
  INSERT INTO documents_fts(documents_fts, rowid, title, body)
  VALUES ('delete', old.id, old.title, old.body);
  INSERT INTO documents_fts(rowid, title, body) VALUES (new.id, new.title, new.body);
END;

PRAGMA user_version = 1;
COMMIT;
PRAGMA optimize;
```

## SQLite Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing SQLite modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `db/sqlite/schema_wal_fts5.sql`, `schema.sql`, `package.json`, target `*.sql` files, and SQLite architectural gates (`walForeignKeysAndBusyTimeoutPragmas`, `strictTablesAndJsonValidCheck`, `externalContentFts5WithSyncTriggers`, `noPragmaSynchronousOffOrForeignKeysOffHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/sqlite/scripts/check-sqlite.mjs --json
```

*(If this skill was loaded from `.cursor/skills/sqlite`, `.claude/skills/sqlite`, `.windsurf/skills/sqlite`, or `skills/sqlite`, replace `.agents/skills/sqlite` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`sqliteSchemaSqlReady`, `targetFilesFound`, `walForeignKeysAndBusyTimeoutPragmas`, `strictTablesAndJsonValidCheck`, `externalContentFts5WithSyncTriggers`, `noPragmaSynchronousOffOrForeignKeysOffHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `sqliteSchemaSqlReady`, `targetFilesFound`, `walForeignKeysAndBusyTimeoutPragmas`, `strictTablesAndJsonValidCheck`, `externalContentFts5WithSyncTriggers`, or `noPragmaSynchronousOffOrForeignKeysOffHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved SQLite manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/sqlite/scripts/check-sqlite.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect SQLite connection bootstrap pragmas, journal mode, migration `user_version`, and `EXPLAIN QUERY PLAN` output before editing DDL or queries.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/sqlite/scripts/check-sqlite.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

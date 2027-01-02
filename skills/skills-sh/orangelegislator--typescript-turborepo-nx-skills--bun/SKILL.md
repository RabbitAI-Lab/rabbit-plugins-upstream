---
name: bun
description: "Production Bun server runtime patterns covering native `Bun.serve` request bounds, WAL-mode `bun:sqlite` prepared statements, `bunfig.toml` pinning, and graceful signal teardown. Includes bundled read-only workspace baseline inspector (`node .agents/skills/bun/scripts/check-bun.mjs --json`)."
license: MIT
metadata:
  category: "JS TS Server Runtimes"
  version: "2.4.1"
---

# Bun

Production Bun server runtime patterns covering native `Bun.serve` request bounds, WAL-mode `bun:sqlite` prepared statements, `bunfig.toml` pinning, and graceful signal teardown.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add OrangeLegislator/ts-monorepo-handbook@bun -y && node .agents/skills/bun/scripts/check-bun.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/bun/scripts/check-bun.mjs --json` (or `node .cursor/skills/bun/scripts/check-bun.mjs --json` / `node .claude/skills/bun/scripts/check-bun.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/bun/scripts/check-bun.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building high-throughput HTTP APIs and microservices directly on `Bun.serve` without heavy Node middleware shims
- Using native `bun:sqlite` with WAL mode, prepared statements, and strict transaction isolation
- Configuring `bunfig.toml`, frozen `bun.lock` installs (`bun install --frozen-lockfile`), and `bun test` suites
- Hardening Bun servers with `maxRequestBodySize`, `idleTimeout`, and deterministic `SIGTERM` drain handling

## Architecture & Implementation Rules

### 1. Native `Bun.serve` Lifecycles, Request Caps & Graceful Teardown
- Configure explicit `maxRequestBodySize`, `idleTimeout`, and a structured `error(err)` fallback handler on every `Bun.serve(...)` instance so oversized payloads or unhandled exceptions never leak stack traces.
- Prefer Bun-native primitives (`Bun.serve`, `Bun.file`, `Bun.Glob`, `Bun.CryptoHasher`, `Bun.sql` / `bun:sqlite`) over polyfilled Node adapters on hot paths.
- Register `SIGINT` and `SIGTERM` handlers calling `await server.stop(false)` (draining active connections before closing database handles) for zero-drop rolling deployments.

### 2. WAL-Mode `bun:sqlite`, Prepared Statements & Transaction Hygiene
- Initialize persistent `bun:sqlite` handles with `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`, `PRAGMA synchronous = NORMAL`, and `PRAGMA foreign_keys = ON`.
- Compile reusable parameterized queries via `db.query(...)` with named `$param` bindings; never interpolate untrusted request strings into SQL statements.
- Wrap multi-statement mutations inside `db.transaction(...)` closures so partial writes roll back atomically on constraint violations or exceptions.

### 3. Reference Pattern (`src/server/bunApi.ts`)

```typescript
import { Database } from 'bun:sqlite';

export interface TaskRow {
  readonly id: string;
  readonly title: string;
  readonly status: 'open' | 'done';
  readonly created_at: string;
}

export function openTaskDb(dbPath: string): Database {
  const db = new Database(dbPath, { create: true, strict: true });
  db.run('PRAGMA journal_mode = WAL;');
  db.run('PRAGMA synchronous = NORMAL;');
  db.run('PRAGMA busy_timeout = 5000;');
  db.run('PRAGMA foreign_keys = ON;');
  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
      status TEXT NOT NULL CHECK (status IN ('open', 'done')),
      created_at TEXT NOT NULL
    );
  `);
  return db;
}

export function createBunTaskServer(dbPath: string, port = 3000) {
  const db = openTaskDb(dbPath);
  const insertTask = db.query<TaskRow, { $id: string; $title: string; $createdAt: string }>(`
    INSERT INTO tasks (id, title, status, created_at)
    VALUES ($id, $title, 'open', $createdAt)
    RETURNING id, title, status, created_at
  `);
  const listTasks = db.query<TaskRow, { $limit: number }>(`
    SELECT id, title, status, created_at
    FROM tasks
    ORDER BY created_at DESC
    LIMIT $limit
  `);

  const server = Bun.serve({
    hostname: Bun.env.HOST ?? 'localhost',
    port,
    maxRequestBodySize: 64 * 1024,
    idleTimeout: 15,
    async fetch(req) {
      const url = new URL(req.url);

      if (req.method === 'GET' && url.pathname === '/healthz') {
        return Response.json({ status: 'ok', runtime: 'bun', version: Bun.version });
      }

      if (req.method === 'GET' && url.pathname === '/v1/tasks') {
        const rawLimit = Number(url.searchParams.get('limit') ?? '50');
        const limit = Number.isInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 50;
        return Response.json({ items: listTasks.all({ $limit: limit }) });
      }

      if (req.method === 'POST' && url.pathname === '/v1/tasks') {
        let body: unknown;
        try {
          body = await req.json();
        } catch {
          return Response.json({ error: 'Invalid JSON payload' }, { status: 400 });
        }

        const title =
          typeof body === 'object' && body !== null && 'title' in body && typeof body.title === 'string'
            ? body.title.trim()
            : '';
        if (title.length === 0 || title.length > 200) {
          return Response.json({ error: 'title must be 1..200 characters' }, { status: 422 });
        }

        const created = insertTask.get({
          $id: crypto.randomUUID(),
          $title: title,
          $createdAt: new Date().toISOString(),
        });
        return Response.json(created, { status: 201 });
      }

      return Response.json({ error: 'Not Found' }, { status: 404 });
    },
    error() {
      return Response.json({ error: 'Internal Server Error' }, { status: 500 });
    },
  });

  const shutdown = async () => {
    await server.stop(false);
    db.close(false);
  };

  return { server, db, shutdown };
}
```

## Bun Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Bun modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `bunfig.toml`, `bun.lock`, `package.json`, target `*.ts, *.js, *.mjs` files, and Bun architectural gates (`bunSqliteWalAndPragmas`, `parameterizedSqliteQueries`, `bunServeLimitsAndGracefulStop`, `noForceKillBunStopTrueHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/bun/scripts/check-bun.mjs --json
```

*(If this skill was loaded from `.cursor/skills/bun`, `.claude/skills/bun`, `.windsurf/skills/bun`, or `skills/bun`, replace `.agents/skills/bun` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`bunRuntimeConfigReady`, `targetFilesFound`, `bunSqliteWalAndPragmas`, `parameterizedSqliteQueries`, `bunServeLimitsAndGracefulStop`, `noForceKillBunStopTrueHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `bunRuntimeConfigReady`, `targetFilesFound`, `bunSqliteWalAndPragmas`, `parameterizedSqliteQueries`, `bunServeLimitsAndGracefulStop`, or `noForceKillBunStopTrueHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Bun manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/bun/scripts/check-bun.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `bunfig.toml`, `bun.lock`, `Bun.serve` request bounds, and `bun:sqlite` PRAGMA/transaction boundaries before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/bun/scripts/check-bun.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

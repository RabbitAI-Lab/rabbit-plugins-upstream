# Bun — Detailed Architecture Guide (TypeScript / Bun Runtime (`Bun.serve` & `bun:sqlite`))

## 1. Native `Bun.serve` Lifecycles, Request Caps & Graceful Teardown

- Configure explicit `maxRequestBodySize`, `idleTimeout`, and a structured `error(err)` fallback handler on every `Bun.serve(...)` instance so oversized payloads or unhandled exceptions never leak stack traces.
- Prefer Bun-native primitives (`Bun.serve`, `Bun.file`, `Bun.Glob`, `Bun.CryptoHasher`, `Bun.sql` / `bun:sqlite`) over polyfilled Node adapters on hot paths.
- Register `SIGINT` and `SIGTERM` handlers calling `await server.stop(false)` (draining active connections before closing database handles) for zero-drop rolling deployments.
- Pin Bun runtime version in `.bun-version` / CI and enforce `bun install --frozen-lockfile` with committed text `bun.lock` and audited `bunfig.toml` registry settings.
- Run `bun test` with isolated in-memory `new Database(':memory:')` instances per test case so database state never leaks across parallel specs.

## 2. WAL-Mode `bun:sqlite`, Prepared Statements & Transaction Hygiene

- Initialize persistent `bun:sqlite` handles with `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`, `PRAGMA synchronous = NORMAL`, and `PRAGMA foreign_keys = ON`.
- Compile reusable parameterized queries via `db.query(...)` with named `$param` bindings; never interpolate untrusted request strings into SQL statements.
- Wrap multi-statement mutations inside `db.transaction(...)` closures so partial writes roll back atomically on constraint violations or exceptions.
- Return explicit `Content-Type` and `X-Content-Type-Options: nosniff` headers from `Response.json(...)` handlers and validate JSON payloads inside bounded try/catch blocks.
- Monitor SQLite WAL checkpoint size (`PRAGMA wal_checkpoint(PASSIVE)`) on write-heavy services to prevent unbounded `-wal` file growth.

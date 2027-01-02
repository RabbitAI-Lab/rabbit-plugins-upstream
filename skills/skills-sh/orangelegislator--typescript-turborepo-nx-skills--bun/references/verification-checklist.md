# Bun — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `bun.lock` is committed and CI runs `bun install --frozen-lockfile` with pinned Bun runtime version.
- [ ] `Bun.serve` enforces `maxRequestBodySize`, `idleTimeout`, structured `error()` responses, and graceful `server.stop(false)` teardown.
- [ ] `bun:sqlite` enables WAL mode, `busy_timeout`, `foreign_keys = ON`, and strictly uses parameterized `db.query(...)` statements.

## 2. Runtime & Reliability Verification

- [ ] `bun test` passes using isolated `:memory:` SQLite instances covering malformed JSON, oversized body rejection, and constraint checks.
- [ ] Sending `SIGTERM` drains in-flight HTTP requests and closes the SQLite handle cleanly without `-wal` corruption.
- [ ] Concurrent read/write load tests report zero `SQLITE_BUSY` failures under the configured `busy_timeout` budget.

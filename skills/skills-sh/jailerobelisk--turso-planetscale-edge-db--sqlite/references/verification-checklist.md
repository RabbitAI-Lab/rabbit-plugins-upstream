# SQLite — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Connection bootstrap sets `PRAGMA foreign_keys = ON;`, `PRAGMA busy_timeout = 5000;`, and `PRAGMA synchronous = NORMAL;` on every handle.
- [ ] Database enables `PRAGMA journal_mode = WAL;` and serializes writes using `BEGIN IMMEDIATE` transactions.
- [ ] All relational tables use `STRICT` typing with explicit `CHECK` invariants (including `json_valid(...)` for JSON columns).
- [ ] External-content `fts5` virtual tables declare matching `AFTER INSERT`, `AFTER DELETE`, and `AFTER UPDATE` sync triggers.
- [ ] Backup scripts use `VACUUM INTO` or the SQLite Backup API rather than raw filesystem copies of an active WAL database.

## 2. Runtime & Reliability Verification

- [ ] Concurrent reader + writer stress test completes with zero unhandled `SQLITE_BUSY` or `SQLITE_LOCKED` failures.
- [ ] `EXPLAIN QUERY PLAN` verifies active tenant lookups use `idx_documents_active_tenant` without full-table scans.
- [ ] Inserting, updating, and deleting a `documents` row keeps `documents_fts` search results consistent and passes `PRAGMA integrity_check;`.

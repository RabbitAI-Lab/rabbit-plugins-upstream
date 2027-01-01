# SQLite — Detailed Architecture Guide (SQLite 3 / WAL Mode, STRICT Tables, BEGIN IMMEDIATE & External-Content FTS5)

## 1. Connection Pragmas, WAL Checkpointing & Write Serialization

- Execute `PRAGMA journal_mode = WAL;` at database initialization and apply `PRAGMA foreign_keys = ON;`, `PRAGMA synchronous = NORMAL;`, and `PRAGMA busy_timeout = 5000;` on every single opened connection (since foreign-key and busy settings are connection-scoped).
- Open every read-modify-write transaction with `BEGIN IMMEDIATE` rather than deferred `BEGIN` so SQLite acquires the writer lock up front instead of returning unretryable `SQLITE_BUSY` mid-transaction on upgrade.
- Separate read-only connection pools (`mode=ro` or `query_only = ON`) from a single serialized writer connection to exploit concurrent WAL readers without writer contention.
- Never copy an open `.db` file with `cp` while WAL mode is active; take consistent snapshots via `VACUUM INTO 'snapshot.db'` or the SQLite online backup API so `-wal` frames are included.
- Monitor WAL growth under long-running read transactions: an unclosed reader pins the checkpoint watermark and prevents `PASSIVE` checkpoints from reclaiming `-wal` disk space.
- Set `PRAGMA cache_size = -64000;` (64 MiB negative KiB notation) and `PRAGMA temp_store = MEMORY;` on memory-budgeted services to keep B-tree interior pages and sort spills resident.
- Run `PRAGMA optimize;` on connection close (and periodically on long-lived pools) so SQLite refreshes `sqlite_stat1` selectivity estimates only for tables queried during the session.

## 2. STRICT Schema Integrity, Generated Columns & FTS5 Triggers

- Declare `STRICT` on every new relational table so SQLite rejects dynamic type affinity coercion (such as inserting arbitrary strings into `INTEGER` columns).
- Store timestamps as integer Unix epoch milliseconds (`INTEGER`) or ISO-8601 UTC `TEXT` enforced with `CHECK` constraints, and keep JSON metadata validated via `CHECK (json_valid(payload))`.
- Use external-content FTS5 tables (`content='documents'`, `content_rowid='id'`) maintained by `AFTER INSERT`, `AFTER DELETE`, and `AFTER UPDATE` triggers so full-text content is never duplicated on disk.
- Verify query plans with `EXPLAIN QUERY PLAN` and use partial covering indexes (`WHERE archived_at IS NULL`) to eliminate `SCAN` full-table reads on hot paths.
- Use `WITHOUT ROWID` on narrow composite-key lookup or junction tables where every access goes through the primary key, eliminating secondary rowid B-tree indirection.
- Persist `PRAGMA user_version` monotonically inside every DDL migration transaction to track schema state deterministically without external state drift.
- Run `PRAGMA integrity_check;` on restored backups during disaster-recovery drills to detect filesystem or storage corruption early.

# BigQuery — Detailed Architecture Guide (GoogleSQL (BigQuery) / Partition Pruning, Clustering, Nested STRUCTs & Idempotent MERGE)

## 1. Partition Pruning, Clustering Order & Cost Guardrails

- Partition every append-heavy fact table on a single `DATE`/`TIMESTAMP` column (`PARTITION BY DATE(event_ts)`) and set `OPTIONS(require_partition_filter = TRUE)` so unpruned full-table scans fail at compile time.
- Define up to 4 `CLUSTER BY` columns ordered from highest-frequency equality/filter key to range key (`tenant_id, product_category, order_status`) to maximize storage-block pruning inside each partition.
- Never use `SELECT *` in production BigQuery SQL — BigQuery charges by bytes scanned per referenced column in Capacitor columnar storage, so project only exact needed fields.
- Keep partition predicates sargable (`event_ts >= TIMESTAMP_SUB(...)` rather than `FORMAT_TIMESTAMP(...)`) and attach explicit `maximum_bytes_billed` limits on automated jobs and BI service accounts.
- Prefer `NUMERIC` / `BIGNUMERIC` for currency columns rather than IEEE-754 `FLOAT64`, and wrap ratios in `SAFE_DIVIDE(num, den)` to prevent batch failures on zero denominators.
- Use `ARRAY<STRUCT<...>>` repeated records for tightly coupled child line items (like invoice lines) so reads stay colocated in a single storage stripe without cross-table shuffles.
- Run `bq query --dry_run` in CI against pull-request SQL changes to inspect `totalBytesProcessed` before deploying schedules.

## 2. Idempotent Partition-Scoped MERGE & Slot Efficiency

- Always include an explicit constant/parameterized partition filter on the target table (`AND T.event_ts >= ...`) inside the `MERGE ... ON` clause so BigQuery prunes untouched historical partitions.
- Deduplicate staging CDC inputs before `MERGE` using `QUALIFY ROW_NUMBER() OVER (PARTITION BY business_key ORDER BY updated_at DESC) = 1` so duplicate source rows cannot raise `UPDATE/MERGE must match at most one source row`.
- Place the larger table on the left side of `JOIN`s, filter early before shuffling, and use `APPROX_COUNT_DISTINCT` or `APPROX_QUANTILES` when exact cardinality is unnecessary on billion-row scans.
- Audit `INFORMATION_SCHEMA.JOBS_BY_PROJECT` weekly to catch recurring queries with high `total_bytes_billed`, `total_slot_ms`, or shuffle spill-to-disk ratios.
- Prefer Storage Write API (committed/default streams) over legacy streaming inserts for high-throughput ingestion, and batch DML statements instead of issuing per-row `UPDATE`/`DELETE` calls.
- Leverage BigQuery BI Engine reservations or incrementally refreshed `MATERIALIZED VIEW`s for sub-second repeated dashboard slices over large partitioned facts.
- Apply authorized views, row-level access policies (`CREATE ROW ACCESS POLICY`), and policy tags for column-level PII governance rather than duplicating tenant datasets manually.

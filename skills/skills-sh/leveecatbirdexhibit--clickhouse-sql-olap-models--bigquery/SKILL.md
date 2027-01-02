---
name: bigquery
description: "Production Google BigQuery warehouse engineering covering `require_partition_filter`, multi-column clustering, nested `ARRAY<STRUCT<...>>` modeling, cost-bounded `MERGE` upserts, and slot/bytes governance. Includes bundled read-only workspace baseline inspector (`node .agents/skills/bigquery/scripts/check-bigquery.mjs --json`)."
license: MIT
metadata:
  category: "Analytics And OLAP Warehouses"
  version: "2.4.1"
---

# BigQuery

Production Google BigQuery warehouse engineering covering `require_partition_filter`, multi-column clustering, nested `ARRAY<STRUCT<...>>` modeling, cost-bounded `MERGE` upserts, and slot/bytes governance.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add LeveeCatbirdExhibit/clickhouse-sql-olap-models@bigquery -y && node .agents/skills/bigquery/scripts/check-bigquery.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/bigquery/scripts/check-bigquery.mjs --json` (or `node .cursor/skills/bigquery/scripts/check-bigquery.mjs --json` / `node .claude/skills/bigquery/scripts/check-bigquery.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/bigquery/scripts/check-bigquery.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing time-partitioned and clustered BigQuery tables with `require_partition_filter = TRUE`
- Eliminating runaway on-demand scan bills by enforcing dry-run `maximum_bytes_billed` and avoiding `SELECT *`
- Writing idempotent incremental `MERGE` pipelines with `QUALIFY ROW_NUMBER()` CDC deduplication
- Modeling one-to-many line items using nested `ARRAY<STRUCT<...>>` fields to avoid shuffle-heavy joins
- Tuning BigQuery slot contention, skew in `GROUP BY`/`JOIN`, and `APPROX_QUANTILES` aggregations
- Auditing query cost and slot-ms hot spots from `INFORMATION_SCHEMA.JOBS_BY_PROJECT`

## Architecture & Implementation Rules

### 1. Partition Pruning, Clustering Order & Cost Guardrails
- Partition every append-heavy fact table on a single `DATE`/`TIMESTAMP` column (`PARTITION BY DATE(event_ts)`) and set `OPTIONS(require_partition_filter = TRUE)` so unpruned full-table scans fail at compile time.
- Define up to 4 `CLUSTER BY` columns ordered from highest-frequency equality/filter key to range key (`tenant_id, product_category, order_status`) to maximize storage-block pruning inside each partition.
- Never use `SELECT *` in production BigQuery SQL — BigQuery charges by bytes scanned per referenced column in Capacitor columnar storage, so project only exact needed fields.
- Keep partition predicates sargable (`event_ts >= TIMESTAMP_SUB(...)` rather than `FORMAT_TIMESTAMP(...)`) and attach explicit `maximum_bytes_billed` limits on automated jobs and BI service accounts.

### 2. Idempotent Partition-Scoped MERGE & Slot Efficiency
- Always include an explicit constant/parameterized partition filter on the target table (`AND T.event_ts >= ...`) inside the `MERGE ... ON` clause so BigQuery prunes untouched historical partitions.
- Deduplicate staging CDC inputs before `MERGE` using `QUALIFY ROW_NUMBER() OVER (PARTITION BY business_key ORDER BY updated_at DESC) = 1` so duplicate source rows cannot raise `UPDATE/MERGE must match at most one source row`.
- Place the larger table on the left side of `JOIN`s, filter early before shuffling, and use `APPROX_COUNT_DISTINCT` or `APPROX_QUANTILES` when exact cardinality is unnecessary on billion-row scans.
- Audit `INFORMATION_SCHEMA.JOBS_BY_PROJECT` weekly to catch recurring queries with high `total_bytes_billed`, `total_slot_ms`, or shuffle spill-to-disk ratios.

### 3. Reference Pattern (`warehouse/bigquery/fact_orders_incremental.sql`)

```sql
-- 1. Partitioned, clustered fact table with strict partition-filter enforcement
CREATE TABLE IF NOT EXISTS analytics.fact_orders (
  order_id         STRING    NOT NULL,
  tenant_id        STRING    NOT NULL,
  product_category STRING    NOT NULL,
  order_status     STRING    NOT NULL,
  event_ts         TIMESTAMP NOT NULL,
  updated_at       TIMESTAMP NOT NULL,
  net_amount       NUMERIC   NOT NULL,
  line_items       ARRAY<STRUCT<sku STRING, qty INT64, unit_price NUMERIC>>
)
PARTITION BY DATE(event_ts)
CLUSTER BY tenant_id, product_category, order_status
OPTIONS (
  require_partition_filter = TRUE,
  partition_expiration_days = 730,
  description = 'Settled and pending orders partitioned by event date'
);

-- 2. Idempotent partition-pruned MERGE with CDC deduplication via QUALIFY
MERGE analytics.fact_orders AS T
USING (
  SELECT
    order_id,
    tenant_id,
    product_category,
    order_status,
    event_ts,
    updated_at,
    net_amount,
    line_items
  FROM analytics.stg_orders_cdc
  WHERE event_ts >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 3 DAY)
  QUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY updated_at DESC) = 1
) AS S
ON T.order_id = S.order_id
  AND T.event_ts >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 3 DAY)
WHEN MATCHED AND S.updated_at > T.updated_at THEN
  UPDATE SET
    order_status = S.order_status,
    updated_at   = S.updated_at,
    net_amount   = S.net_amount,
    line_items   = S.line_items
WHEN NOT MATCHED THEN
  INSERT (order_id, tenant_id, product_category, order_status, event_ts, updated_at, net_amount, line_items)
  VALUES (S.order_id, S.tenant_id, S.product_category, S.order_status, S.event_ts, S.updated_at, S.net_amount, S.line_items);

-- 3. Column-pruned category KPI query with SAFE_DIVIDE and approximate p95
SELECT
  product_category,
  COUNT(1)                                                               AS order_count,
  SUM(net_amount)                                                        AS total_net_amount,
  SAFE_DIVIDE(COUNTIF(order_status = 'refunded'), COUNT(1))              AS refund_rate,
  APPROX_QUANTILES(CAST(net_amount AS FLOAT64), 100)[OFFSET(95)]         AS p95_order_value
FROM analytics.fact_orders
WHERE event_ts >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY)
  AND tenant_id = @tenant_id
GROUP BY product_category
ORDER BY total_net_amount DESC;
```

## BigQuery Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing BigQuery modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `warehouse/bigquery/fact_orders_incremental.sql`, `package.json`, target `*.sql` files, and BigQuery architectural gates (`partitionByDateClusterByAndRequireFilter`, `partitionPrunedMergeWithQualifyDedup`, `safeDivideApproxQuantilesAndParamQuery`, `noSelectStarOnBigQueryFactTableHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/bigquery/scripts/check-bigquery.mjs --json
```

*(If this skill was loaded from `.cursor/skills/bigquery`, `.claude/skills/bigquery`, `.windsurf/skills/bigquery`, or `skills/bigquery`, replace `.agents/skills/bigquery` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`bigquerySqlWarehouseReady`, `targetFilesFound`, `partitionByDateClusterByAndRequireFilter`, `partitionPrunedMergeWithQualifyDedup`, `safeDivideApproxQuantilesAndParamQuery`, `noSelectStarOnBigQueryFactTableHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `bigquerySqlWarehouseReady`, `targetFilesFound`, `partitionByDateClusterByAndRequireFilter`, `partitionPrunedMergeWithQualifyDedup`, `safeDivideApproxQuantilesAndParamQuery`, or `noSelectStarOnBigQueryFactTableHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved BigQuery manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/bigquery/scripts/check-bigquery.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect table partitioning/clustering DDL, `INFORMATION_SCHEMA.JOBS_BY_PROJECT` cost profiles, and `--dry_run` byte estimates before modifying BigQuery pipelines.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/bigquery/scripts/check-bigquery.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

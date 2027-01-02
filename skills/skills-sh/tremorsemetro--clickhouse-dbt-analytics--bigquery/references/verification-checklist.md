# BigQuery — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Fact tables declare `PARTITION BY DATE(...)`, ordered `CLUSTER BY` keys, and `OPTIONS(require_partition_filter = TRUE)`.
- [ ] No production SQL query or view uses `SELECT *`; every statement projects exact required columns.
- [ ] Incremental `MERGE` statements include a target partition predicate in `ON` and deduplicate staging rows with `QUALIFY ROW_NUMBER() = 1`.
- [ ] Monetary columns use `NUMERIC`/`BIGNUMERIC` and ratio expressions guard zero denominators via `SAFE_DIVIDE`.
- [ ] Scheduled jobs and BI identities enforce `maximum_bytes_billed` caps and parameterized query arguments (`@param`).

## 2. Runtime & Reliability Verification

- [ ] `bq query --dry_run` confirms partition pruning restricts `totalBytesProcessed` to the 3-day lookback window on incremental `MERGE`.
- [ ] Re-running the `MERGE` twice over identical CDC batches produces zero duplicate `order_id` rows and identical `net_amount` totals.
- [ ] Query execution plan shows zero shuffle spill-to-disk warnings and bounded slot-ms under 30-day multi-tenant slices.

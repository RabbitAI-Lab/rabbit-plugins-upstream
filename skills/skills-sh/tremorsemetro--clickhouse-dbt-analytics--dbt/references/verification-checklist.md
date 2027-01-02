# dbt — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Model references upstream datasets exclusively via `{{ ref(...) }}` (and raw tables solely via `{{ source(...) }}` in staging).
- [ ] Incremental `{{ config(...) }}` declares `incremental_strategy='merge'`, `unique_key`, `partition_by`, `cluster_by`, and `on_schema_change`.
- [ ] Mart model enforces `contract={'enforced': true}` with explicit column types and deterministic surrogate keys (`invoice_sk`).
- [ ] `{% if is_incremental() %}` applies a 3-day lookback window and `incremental_predicates` prunes the target `MERGE` scan.
- [ ] Matching `schema.yml` declares `unique`, `not_null`, `accepted_values`, and `relationships` tests on keys and enums.

## 2. Runtime & Reliability Verification

- [ ] `dbt build --select +fct_subscription_invoices` passes both initial `--full-refresh` and consecutive incremental runs cleanly.
- [ ] Row-count and gross-revenue checksums match identically between incremental runs and a fresh `--full-refresh` build.
- [ ] Slim CI (`dbt build --select state:modified+ --defer`) executes without schema-contract drift or orphan foreign-key failures.

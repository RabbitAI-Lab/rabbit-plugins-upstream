# dbt — Detailed Architecture Guide (dbt Core SQL (Jinja) / Incremental Merge Strategy, Enforced Contracts & Staging-Mart DAGs)

## 1. Layered DAG Discipline, Source/Ref Purity & Model Contracts

- Reference raw warehouse tables exclusively inside `staging/` models via `{{ source('src', 'tbl') }}` (one staging model per source table, materialized as `view`), and reference every downstream dependency strictly via `{{ ref('...') }}`.
- Never use `SELECT *` in mart models (`fct_*`, `dim_*`); explicitly cast and project every output column and enable `contract={'enforced': true}` in YAML/config so breaking column renames or type drifts fail at build time.
- Structure every SQL model with clean import CTEs at the top (`source_*`, `dim_*`), modular transformation CTEs in the middle, and a single `final` CTE selected at the bottom for readable diffs and lineage.
- Attach mandatory `unique` and `not_null` data tests to every model's primary surrogate key, plus `accepted_values` on status enums and `relationships` tests on foreign keys.
- Generate deterministic surrogate keys using hashed business keys (`sha256` / `dbt_utils.generate_surrogate_key`) rather than warehouse auto-increment sequences that shift on `--full-refresh`.
- Keep business metric definitions (net revenue, active subscriber flags, churn definitions) centralized in one canonical mart or Semantic Layer metric so BI tools cannot diverge.
- Use `dbt` unit tests (`unit_tests:` in YAML) with mocked CTE fixtures to validate edge-case calendar boundaries, currency conversions, and null handling without scanning production partitions.

## 2. Idempotent Incremental Models, Lookback Windows & Slim CI

- Always include a bounded lookback window (`INTERVAL 3 DAY`) inside `{% if is_incremental() %}` predicates rather than strict `>` watermark comparisons so late-arriving records and retries backfill cleanly.
- Set explicit `unique_key`, `partition_by`, `cluster_by`, and `on_schema_change='append_new_columns'` (or `'sync_all_columns'`) in `{{ config(...) }}` so schema evolution and partition pruning stay deterministic.
- Guarantee `--full-refresh` parity: running an incremental model from scratch and running it incrementally over consecutive days must yield bit-for-bit identical rows.
- Execute `dbt build --select state:modified+ --defer --state ./artifacts` in pull-request CI so every modified model and its downstream consumers build and pass tests in an isolated PR schema before merge.
- Avoid invoking raw `run_query(...)` macros inside model SQL without guarding `{% if execute %}` so `dbt parse` and manifest generation remain fast and side-effect-free.
- Configure `source freshness` thresholds (`warn_after`, `error_after`) on every critical upstream source so stale Fivetran/Airbyte loads alert before downstream marts publish misleading numbers.
- Use `incremental_predicates` on large merge targets to restrict the warehouse `MERGE` target scan strictly to active recent partitions.

---
name: dbt
description: "Production dbt analytics engineering covering staging/intermediate/mart DAG layering, idempotent `incremental_strategy='merge'` lookback watermarks, enforced model contracts, and Slim CI testing. Includes bundled read-only workspace baseline inspector (`node .agents/skills/dbt/scripts/check-dbt.mjs --json`)."
license: MIT
metadata:
  category: "Analytics And OLAP Warehouses"
  version: "2.4.1"
---

# dbt

Production dbt analytics engineering covering staging/intermediate/mart DAG layering, idempotent `incremental_strategy='merge'` lookback watermarks, enforced model contracts, and Slim CI testing.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add LeveeCatbirdExhibit/clickhouse-sql-olap-models@dbt -y && node .agents/skills/dbt/scripts/check-dbt.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/dbt/scripts/check-dbt.mjs --json` (or `node .cursor/skills/dbt/scripts/check-dbt.mjs --json` / `node .claude/skills/dbt/scripts/check-dbt.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/dbt/scripts/check-dbt.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Structuring dbt projects cleanly across `staging` (`stg_`), `intermediate` (`int_`), and `marts` (`fct_`/`dim_`) layers
- Authoring idempotent incremental models (`materialized='incremental'`, `incremental_strategy='merge'`) with late-arriving lookback windows
- Enforcing strict schema types and column constraints via dbt model `contract: { enforced: true }` and `on_schema_change`
- Preventing fan-out join bugs with `unique`, `not_null`, `relationships`, and `dbt_utils` unit/data tests
- Running Slim CI builds (`dbt build --select state:modified+ --defer --state ./prod-manifest`) for fast PR validation
- Eliminating hardcoded physical table names by referencing all upstream models strictly via `{{ source(...) }}` and `{{ ref(...) }}`

## Architecture & Implementation Rules

### 1. Layered DAG Discipline, Source/Ref Purity & Model Contracts
- Reference raw warehouse tables exclusively inside `staging/` models via `{{ source('src', 'tbl') }}` (one staging model per source table, materialized as `view`), and reference every downstream dependency strictly via `{{ ref('...') }}`.
- Never use `SELECT *` in mart models (`fct_*`, `dim_*`); explicitly cast and project every output column and enable `contract={'enforced': true}` in YAML/config so breaking column renames or type drifts fail at build time.
- Structure every SQL model with clean import CTEs at the top (`source_*`, `dim_*`), modular transformation CTEs in the middle, and a single `final` CTE selected at the bottom for readable diffs and lineage.
- Attach mandatory `unique` and `not_null` data tests to every model's primary surrogate key, plus `accepted_values` on status enums and `relationships` tests on foreign keys.

### 2. Idempotent Incremental Models, Lookback Windows & Slim CI
- Always include a bounded lookback window (`INTERVAL 3 DAY`) inside `{% if is_incremental() %}` predicates rather than strict `>` watermark comparisons so late-arriving records and retries backfill cleanly.
- Set explicit `unique_key`, `partition_by`, `cluster_by`, and `on_schema_change='append_new_columns'` (or `'sync_all_columns'`) in `{{ config(...) }}` so schema evolution and partition pruning stay deterministic.
- Guarantee `--full-refresh` parity: running an incremental model from scratch and running it incrementally over consecutive days must yield bit-for-bit identical rows.
- Execute `dbt build --select state:modified+ --defer --state ./artifacts` in pull-request CI so every modified model and its downstream consumers build and pass tests in an isolated PR schema before merge.

### 3. Reference Pattern (`models/marts/finance/fct_subscription_invoices.sql`)

```sql
{{
  config(
    materialized='incremental',
    incremental_strategy='merge',
    unique_key='invoice_sk',
    partition_by={'field': 'invoice_date', 'data_type': 'date'},
    cluster_by=['tenant_id', 'invoice_status'],
    on_schema_change='append_new_columns',
    contract={'enforced': true},
    incremental_predicates=["DBT_INTERNAL_DEST.invoice_date >= date_sub(current_date(), interval 7 day)"]
  )
}}

with source_invoices as (
  select
    invoice_id,
    tenant_id,
    subscription_id,
    lower(trim(invoice_status))                      as invoice_status,
    upper(trim(currency_code))                       as currency_code,
    cast(subtotal_minor_units as numeric) / 100      as subtotal_amount,
    cast(tax_minor_units as numeric) / 100           as tax_amount,
    cast(invoice_issued_at as date)                  as invoice_date,
    invoice_issued_at,
    updated_at
  from {{ ref('stg_billing__invoices') }}
  where invoice_issued_at is not null
  {% if is_incremental() %}
    and cast(invoice_issued_at as date) >= (
      select date_sub(coalesce(max(invoice_date), date('2020-01-01')), interval 3 day)
      from {{ this }}
    )
  {% endif %}
),

dim_tenants as (
  select tenant_id, tenant_segment, billing_region
  from {{ ref('dim_tenants') }}
),

final as (
  select
    to_hex(sha256(concat(i.tenant_id, '|', i.invoice_id))) as invoice_sk,
    i.invoice_id,
    i.tenant_id,
    i.subscription_id,
    t.tenant_segment,
    t.billing_region,
    i.invoice_status,
    i.currency_code,
    i.subtotal_amount,
    i.tax_amount,
    i.subtotal_amount + i.tax_amount                       as gross_amount,
    i.invoice_date,
    i.invoice_issued_at,
    i.updated_at
  from source_invoices as i
  inner join dim_tenants as t
    on i.tenant_id = t.tenant_id
)

select
  invoice_sk, invoice_id, tenant_id, subscription_id,
  tenant_segment, billing_region, invoice_status, currency_code,
  subtotal_amount, tax_amount, gross_amount,
  invoice_date, invoice_issued_at, updated_at
from final
```

## dbt Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing dbt modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `dbt_project.yml`, `packages.yml`, `models/marts/finance/fct_subscription_invoices.sql`, target `*.sql` files, and dbt architectural gates (`incrementalMergeAndEnforcedContractConfig`, `refMacroAndIsIncrementalLookbackWindow`, `deterministicSha256SurrogateKey`, `noHardcodedDatabaseSchemaTableInDbtModelHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/dbt/scripts/check-dbt.mjs --json
```

*(If this skill was loaded from `.cursor/skills/dbt`, `.claude/skills/dbt`, `.windsurf/skills/dbt`, or `skills/dbt`, replace `.agents/skills/dbt` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`dbtProjectAndModelReady`, `targetFilesFound`, `incrementalMergeAndEnforcedContractConfig`, `refMacroAndIsIncrementalLookbackWindow`, `deterministicSha256SurrogateKey`, `noHardcodedDatabaseSchemaTableInDbtModelHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `dbtProjectAndModelReady`, `targetFilesFound`, `incrementalMergeAndEnforcedContractConfig`, `refMacroAndIsIncrementalLookbackWindow`, `deterministicSha256SurrogateKey`, or `noHardcodedDatabaseSchemaTableInDbtModelHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved dbt manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/dbt/scripts/check-dbt.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `dbt_project.yml`, upstream `sources.yml`/`schema.yml` contracts, and the model lineage graph (`dbt ls --select +<model>+`) before authoring transformations.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/dbt/scripts/check-dbt.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

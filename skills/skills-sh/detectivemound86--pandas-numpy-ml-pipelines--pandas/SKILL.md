---
name: pandas
description: "Production Pandas 2.x data engineering patterns covering Copy-on-Write hygiene, explicit PyArrow/nullable dtypes, pure vectorized transforms, categorical bounds, and Parquet I/O. Includes bundled read-only workspace baseline inspector (`node .agents/skills/pandas/scripts/check-pandas.mjs --json`)."
license: MIT
metadata:
  category: "Vector & ML Data"
  version: "2.4.1"
---

# Pandas

Production Pandas 2.x data engineering patterns covering Copy-on-Write hygiene, explicit PyArrow/nullable dtypes, pure vectorized transforms, categorical bounds, and Parquet I/O.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add DetectiveMound86/pandas-numpy-ml-pipelines@pandas -y && node .agents/skills/pandas/scripts/check-pandas.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/pandas/scripts/check-pandas.mjs --json` (or `node .cursor/skills/pandas/scripts/check-pandas.mjs --json` / `node .claude/skills/pandas/scripts/check-pandas.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/pandas/scripts/check-pandas.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Writing memory-safe, vectorized Pandas 2.x ETL and feature-engineering pipelines without `.iterrows()` or `.apply(axis=1)`
- Eliminating `SettingWithCopyWarning` / chained-assignment mutations via Copy-on-Write and functional `.assign()` chaining
- Enforcing explicit PyArrow/nullable dtypes (`string[pyarrow]`, `Int64`, UTC timestamps) and schema contracts at CSV/Parquet ingress
- Optimizing high-cardinality joins, `groupby(..., observed=True)`, and zero-copy Arrow/Polars handoff

## Architecture & Implementation Rules

### 1. Copy-on-Write Hygiene, Explicit Arrow Dtypes & Schema Validation
- Enable `pd.options.mode.copy_on_write = True` and mutate strictly through functional transformations (`.assign(...)`, `.pipe(...)`, or single-step `.loc[mask, col] = ...`); never perform chained indexing (`df[mask][col] = val`).
- Declare explicit dtypes at ingestion (`dtype_backend='pyarrow'` or explicit `Int64` / `string[pyarrow]` / `datetime64[ns, UTC]`) instead of letting `read_csv` infer mixed `object` columns that silently cast ints to floats on nulls.
- Validate required column presence, non-empty frames, and primary-key uniqueness (`validate='many_to_one'` on every `merge`) so unexpected duplicate join keys fail loudly instead of causing Cartesian memory blowups.

### 2. Pure Vectorization, Categorical Memory Caps & Polars/Arrow Interop
- Replace Python row loops (`.iterrows()`, `.itertuples()`, `.apply(axis=1)`) with vectorized column ops, `np.select`, `.str` Arrow kernels, and named `groupby(..., observed=True, sort=False).agg(...)`.
- Downcast low-cardinality repeating dimension strings to `category` with explicit cardinality guards, and pass `observed=True` on every categorical `groupby` to prevent empty-combination blowups.
- Stream multi-gigabyte tables in bounded chunks or hand off Arrow tables zero-copy to Polars/DuckDB when single-process DataFrame working sets exceed 30% of host RAM.

### 3. Reference Pattern (`src/transforms/cohort_metrics.py`)

```python3
from __future__ import annotations

import pandas as pd

pd.options.mode.copy_on_write = True

REQUIRED_EVENT_COLUMNS: frozenset[str] = frozenset(
    {"account_id", "plan_tier", "event_ts", "revenue_cents"}
)


def validate_event_schema(df: pd.DataFrame) -> None:
    missing = REQUIRED_EVENT_COLUMNS.difference(df.columns)
    if missing:
        raise ValueError(f"Missing required event columns: {sorted(missing)}")


def compute_monthly_plan_revenue(raw_events: pd.DataFrame) -> pd.DataFrame:
    """Vectorized, Copy-on-Write safe monthly revenue aggregation by plan tier."""
    validate_event_schema(raw_events)
    if raw_events.empty:
        return pd.DataFrame(
            {
                "billing_month": pd.Series(dtype="string[pyarrow]"),
                "plan_tier": pd.Series(dtype="category"),
                "active_accounts": pd.Series(dtype="Int64"),
                "gross_revenue_cents": pd.Series(dtype="Int64"),
                "arpu_cents": pd.Series(dtype="float64"),
            }
        )

    typed = raw_events.loc[:, ["account_id", "plan_tier", "event_ts", "revenue_cents"]].assign(
        account_id=lambda d: d["account_id"].astype("string[pyarrow]"),
        plan_tier=lambda d: d["plan_tier"].astype("string[pyarrow]").fillna("unknown").astype("category"),
        event_ts=lambda d: pd.to_datetime(d["event_ts"], utc=True, errors="raise"),
        revenue_cents=lambda d: pd.to_numeric(d["revenue_cents"], errors="raise").astype("Int64"),
    )

    valid = typed.loc[typed["revenue_cents"].ge(0).fillna(False)].assign(
        billing_month=lambda d: d["event_ts"].dt.strftime("%Y-%m").astype("string[pyarrow]")
    )

    summary = (
        valid.groupby(["billing_month", "plan_tier"], observed=True, sort=False, as_index=False)
        .agg(
            active_accounts=("account_id", "nunique"),
            gross_revenue_cents=("revenue_cents", "sum"),
        )
        .assign(
            active_accounts=lambda d: d["active_accounts"].astype("Int64"),
            gross_revenue_cents=lambda d: d["gross_revenue_cents"].astype("Int64"),
            arpu_cents=lambda d: (
                d["gross_revenue_cents"].astype("float64")
                / d["active_accounts"].clip(lower=1).astype("float64")
            ).round(2),
        )
        .sort_values(["billing_month", "plan_tier"], kind="mergesort")
        .reset_index(drop=True)
    )
    return summary
```

## Pandas Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Pandas modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, `uv.lock`, target `*.py` files, and Pandas architectural gates (`copyOnWriteAndSchemaValidation`, `pyarrowDtypesAndUtcTimestamps`, `observedGroupbyAndDeterministicSort`, `noInplaceMutationOrIterrowsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/pandas/scripts/check-pandas.mjs --json
```

*(If this skill was loaded from `.cursor/skills/pandas`, `.claude/skills/pandas`, `.windsurf/skills/pandas`, or `skills/pandas`, replace `.agents/skills/pandas` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`pandasPyarrowConfigReady`, `targetFilesFound`, `copyOnWriteAndSchemaValidation`, `pyarrowDtypesAndUtcTimestamps`, `observedGroupbyAndDeterministicSort`, `noInplaceMutationOrIterrowsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `pandasPyarrowConfigReady`, `targetFilesFound`, `copyOnWriteAndSchemaValidation`, `pyarrowDtypesAndUtcTimestamps`, `observedGroupbyAndDeterministicSort`, or `noInplaceMutationOrIterrowsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Pandas manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/pandas/scripts/check-pandas.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect DataFrame ingestion dtypes, `merge(..., validate=...)` cardinality assumptions, and Copy-on-Write settings before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/pandas/scripts/check-pandas.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

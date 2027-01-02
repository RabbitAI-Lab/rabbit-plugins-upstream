# Pandas — Detailed Architecture Guide (Python / Pandas 2.x Copy-on-Write & Arrow-Backed DataFrames)

## 1. Copy-on-Write Hygiene, Explicit Arrow Dtypes & Schema Validation

- Enable `pd.options.mode.copy_on_write = True` and mutate strictly through functional transformations (`.assign(...)`, `.pipe(...)`, or single-step `.loc[mask, col] = ...`); never perform chained indexing (`df[mask][col] = val`).
- Declare explicit dtypes at ingestion (`dtype_backend='pyarrow'` or explicit `Int64` / `string[pyarrow]` / `datetime64[ns, UTC]`) instead of letting `read_csv` infer mixed `object` columns that silently cast ints to floats on nulls.
- Validate required column presence, non-empty frames, and primary-key uniqueness (`validate='many_to_one'` on every `merge`) so unexpected duplicate join keys fail loudly instead of causing Cartesian memory blowups.
- Read and persist intermediate analytical datasets as column-pruned Parquet (`columns=[...]`, Snappy/Zstd) rather than reparsing CSV or unsafe `pickle` blobs.
- Normalize every timestamp column explicitly to timezone-aware UTC (`pd.to_datetime(..., utc=True)`) at pipeline ingress so cross-region cohorts never misalign on DST boundaries.

## 2. Pure Vectorization, Categorical Memory Caps & Polars/Arrow Interop

- Replace Python row loops (`.iterrows()`, `.itertuples()`, `.apply(axis=1)`) with vectorized column ops, `np.select`, `.str` Arrow kernels, and named `groupby(..., observed=True, sort=False).agg(...)`.
- Downcast low-cardinality repeating dimension strings to `category` with explicit cardinality guards, and pass `observed=True` on every categorical `groupby` to prevent empty-combination blowups.
- Stream multi-gigabyte tables in bounded chunks or hand off Arrow tables zero-copy to Polars/DuckDB when single-process DataFrame working sets exceed 30% of host RAM.
- Audit peak DataFrame memory via `df.memory_usage(deep=True).sum()` in regression tests so accidental `object`-dtype regressions fail CI immediately.
- Keep transformation steps pure functions (`DataFrame -> DataFrame`) with zero hidden mutation of caller-owned frames so tests stay deterministic and composable.

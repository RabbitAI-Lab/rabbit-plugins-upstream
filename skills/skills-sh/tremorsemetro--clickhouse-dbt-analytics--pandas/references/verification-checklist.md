# Pandas — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `pyproject.toml` pins Pandas 2.x + PyArrow versions and passes `node .agents/skills/pandas/scripts/check-pandas.mjs --strict`.
- [ ] Copy-on-Write (`pd.options.mode.copy_on_write = True`) is enabled and zero chained assignments or `inplace=True` mutations exist.
- [ ] All `merge` calls pass explicit `validate=` contracts and all categorical `groupby` calls pass `observed=True`.

## 2. Runtime & Reliability Verification

- [ ] Unit tests cover empty DataFrames, nullable NA values, negative/invalid numeric inputs, and timezone-aware UTC timestamps.
- [ ] Caller-supplied input DataFrames remain byte-for-byte unmodified after running transformation functions.
- [ ] Benchmark test on 100k synthetic rows executes purely vectorized with zero `object`-dtype string columns or `.iterrows()` calls.

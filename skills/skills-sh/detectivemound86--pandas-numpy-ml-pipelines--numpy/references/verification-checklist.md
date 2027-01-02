# NumPy — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `pyproject.toml` pins NumPy 2.x compatibility and passes `node .agents/skills/numpy/scripts/check-numpy.mjs --strict`.
- [ ] Every numerical entrypoint asserts `ndim`, matching shapes, explicit target `dtype`, and `np.isfinite` bounds.
- [ ] Random sampling uses isolated `np.random.default_rng(seed)` instances with zero legacy `np.random.seed` calls.

## 2. Runtime & Reliability Verification

- [ ] Tests verify zero-vector inputs, extreme magnitudes (`1e150`, `1e-150`), and `NaN`/`Inf` rejection paths.
- [ ] Output arrays satisfy `flags.c_contiguous`, exact expected `shape`/`dtype`, and bounds `[-1.0, 1.0]` within `1e-12`.
- [ ] Memory profiling confirms tiled matrix kernels avoid unintended `(N, N)` broadcast spikes.

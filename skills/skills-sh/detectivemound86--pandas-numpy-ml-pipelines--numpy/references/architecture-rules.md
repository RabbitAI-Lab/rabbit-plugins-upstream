# NumPy — Detailed Architecture Guide (Python / NumPy 2.x Contiguous Vectorized Arrays)

## 1. Contiguous Memory Layouts, Explicit Dtypes & Shape-Safe Broadcasting

- Enforce explicit `ndim`, shape, and dtype contracts (`np.ascontiguousarray(..., dtype=np.float64)`) at kernel boundaries so strided slices or unexpected integer arrays never silently degrade BLAS performance or overflow.
- Assert exact axis alignment before binary broadcasts (preventing accidental `(N,)` + `(N, 1)` -> `(N, N)` outer-product allocations) and use `keepdims=True` for row/column reductions.
- Prefer BLAS-backed `@` / `np.matmul` / `np.einsum(..., optimize=True)` over Python loops and explicitly distinguish zero-copy views (`reshape`, slicing) from copies (`copy=True`).
- Guard NumPy 2.x scalar promotion rules explicitly (e.g., uint8 arithmetic no longer upcasts silently on Python ints) by casting operands to the target accumulation dtype (`float64` / `int64`) before reductions.
- Check `arr.flags.c_contiguous` before passing buffers across C/Cython/FFI boundaries so native extensions never read invalid strides.

## 2. Numerical Stability, Pre-Allocated Buffers & Reproducible PRNGs

- Validate `np.all(np.isfinite(x))` at numerical boundaries, floor division norms with `np.maximum(norm, eps)`, and apply log-sum-exp shifts before `np.exp` to eliminate overflow and `NaN` cascades.
- Reuse pre-allocated output arrays via `out=` in tight iterative loops (e.g., `np.divide(..., out=...)`, `np.clip(..., out=...)`) to keep peak memory flat under large matrix batches.
- Use explicit `np.random.default_rng(seed)` `Generator` instances passed as parameters — never mutate legacy global `np.random.seed(...)` state.
- Verify floating-point invariants in tests with `np.testing.assert_allclose(..., rtol=1e-6, atol=1e-9)` rather than exact `==` comparisons.
- Bound batch matrix sizes before allocating `(N, M)` pairwise products; chunk large pairwise similarity evaluations into tiled blocks to cap RAM usage.

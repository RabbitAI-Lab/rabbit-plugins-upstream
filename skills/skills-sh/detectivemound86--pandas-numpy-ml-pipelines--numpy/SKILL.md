---
name: numpy
description: "Production NumPy 2.x numerical computing patterns enforcing C-contiguous memory layouts, shape-safe broadcasting, NaN/Inf stability guards, pre-allocated buffers, and `Generator` PRNGs. Includes bundled read-only workspace baseline inspector (`node .agents/skills/numpy/scripts/check-numpy.mjs --json`)."
license: MIT
metadata:
  category: "Vector & ML Data"
  version: "2.4.1"
---

# NumPy

Production NumPy 2.x numerical computing patterns enforcing C-contiguous memory layouts, shape-safe broadcasting, NaN/Inf stability guards, pre-allocated buffers, and `Generator` PRNGs.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add DetectiveMound86/pandas-numpy-ml-pipelines@numpy -y && node .agents/skills/numpy/scripts/check-numpy.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/numpy/scripts/check-numpy.mjs --json` (or `node .cursor/skills/numpy/scripts/check-numpy.mjs --json` / `node .claude/skills/numpy/scripts/check-numpy.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/numpy/scripts/check-numpy.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Writing high-throughput NumPy 2.x linear algebra, embedding similarity, and signal-processing kernels
- Eliminating silent `(N,)` vs `(N, 1)` broadcasting memory blowups and unintended implicit float32/int overflow casts
- Hardening numerical routines against division-by-zero, catastrophic cancellation, and `NaN`/`Inf` propagation
- Migrating legacy global `np.random.seed` calls to isolated `np.random.default_rng` `Generator` instances

## Architecture & Implementation Rules

### 1. Contiguous Memory Layouts, Explicit Dtypes & Shape-Safe Broadcasting
- Enforce explicit `ndim`, shape, and dtype contracts (`np.ascontiguousarray(..., dtype=np.float64)`) at kernel boundaries so strided slices or unexpected integer arrays never silently degrade BLAS performance or overflow.
- Assert exact axis alignment before binary broadcasts (preventing accidental `(N,)` + `(N, 1)` -> `(N, N)` outer-product allocations) and use `keepdims=True` for row/column reductions.
- Prefer BLAS-backed `@` / `np.matmul` / `np.einsum(..., optimize=True)` over Python loops and explicitly distinguish zero-copy views (`reshape`, slicing) from copies (`copy=True`).

### 2. Numerical Stability, Pre-Allocated Buffers & Reproducible PRNGs
- Validate `np.all(np.isfinite(x))` at numerical boundaries, floor division norms with `np.maximum(norm, eps)`, and apply log-sum-exp shifts before `np.exp` to eliminate overflow and `NaN` cascades.
- Reuse pre-allocated output arrays via `out=` in tight iterative loops (e.g., `np.divide(..., out=...)`, `np.clip(..., out=...)`) to keep peak memory flat under large matrix batches.
- Use explicit `np.random.default_rng(seed)` `Generator` instances passed as parameters — never mutate legacy global `np.random.seed(...)` state.

### 3. Reference Pattern (`src/numerics/pairwise_cosine.py`)

```python3
from __future__ import annotations

import numpy as np
from numpy.typing import ArrayLike, NDArray

Float64Matrix = NDArray[np.float64]


def normalize_rows_l2(matrix: ArrayLike, *, eps: float = 1e-12) -> Float64Matrix:
    """Return a C-contiguous L2-normalized 2D float64 matrix with zero-norm safety."""
    arr: Float64Matrix = np.ascontiguousarray(matrix, dtype=np.float64)
    if arr.ndim != 2:
        raise ValueError(f"Expected 2D matrix, received ndim={arr.ndim}")
    if arr.shape[0] == 0 or arr.shape[1] == 0:
        raise ValueError(f"Matrix dimensions must be non-zero, received shape={arr.shape}")
    if not np.all(np.isfinite(arr)):
        raise ValueError("Input matrix contains NaN or Inf values")

    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    safe_norms = np.maximum(norms, eps)
    out = np.empty_like(arr, dtype=np.float64)
    np.divide(arr, safe_norms, out=out)
    # Zero out rows whose original norm was strictly below eps
    zero_mask = norms[:, 0] < eps
    if np.any(zero_mask):
        out[zero_mask, :] = 0.0
    return out


def tiled_cosine_similarity(
    queries: ArrayLike,
    corpus: ArrayLike,
    *,
    tile_rows: int = 1024,
) -> Float64Matrix:
    """Compute exact bounded pairwise cosine similarity in float64 without O(N*M) intermediate bloat."""
    if tile_rows <= 0:
        raise ValueError("tile_rows must be positive")

    q_norm = normalize_rows_l2(queries)
    c_norm = normalize_rows_l2(corpus)
    if q_norm.shape[1] != c_norm.shape[1]:
        raise ValueError(
            f"Embedding dimension mismatch: queries={q_norm.shape[1]} vs corpus={c_norm.shape[1]}"
        )

    n_queries = q_norm.shape[0]
    n_corpus = c_norm.shape[0]
    result: Float64Matrix = np.empty((n_queries, n_corpus), dtype=np.float64)
    corpus_t = np.ascontiguousarray(c_norm.T)

    for start in range(0, n_queries, tile_rows):
        end = min(start + tile_rows, n_queries)
        np.matmul(q_norm[start:end], corpus_t, out=result[start:end])

    np.clip(result, -1.0, 1.0, out=result)
    return result


def sample_unit_vectors(count: int, dim: int, *, seed: int) -> Float64Matrix:
    """Generate deterministic unit-norm float64 vectors using an isolated Generator."""
    if count <= 0 or dim <= 0:
        raise ValueError("count and dim must be positive")
    rng = np.random.default_rng(seed)
    raw = rng.standard_normal(size=(count, dim), dtype=np.float64)
    return normalize_rows_l2(raw)
```

## NumPy Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing NumPy modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, `uv.lock`, target `*.py` files, and NumPy architectural gates (`contiguousFloat64AndFiniteGuards`, `preallocatedOutBuffersAndTiledMatmul`, `isolatedDefaultRngSeeding`, `noLegacyRandomSeedOrDeprecatedAliasesHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/numpy/scripts/check-numpy.mjs --json
```

*(If this skill was loaded from `.cursor/skills/numpy`, `.claude/skills/numpy`, `.windsurf/skills/numpy`, or `skills/numpy`, replace `.agents/skills/numpy` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`numpy2PyprojectReady`, `targetFilesFound`, `contiguousFloat64AndFiniteGuards`, `preallocatedOutBuffersAndTiledMatmul`, `isolatedDefaultRngSeeding`, `noLegacyRandomSeedOrDeprecatedAliasesHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `numpy2PyprojectReady`, `targetFilesFound`, `contiguousFloat64AndFiniteGuards`, `preallocatedOutBuffersAndTiledMatmul`, `isolatedDefaultRngSeeding`, or `noLegacyRandomSeedOrDeprecatedAliasesHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved NumPy manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/numpy/scripts/check-numpy.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect array shapes, dtype promotion rules, contiguity flags, and BLAS tiling budgets before editing numerical kernels.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/numpy/scripts/check-numpy.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

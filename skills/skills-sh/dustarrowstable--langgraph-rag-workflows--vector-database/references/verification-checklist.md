# Vector Database — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Write and query paths validate exact `EMBEDDING_DIM`, `math.isfinite`, and non-zero `normalize_l2` before touching the ANN index.
- [ ] Every query enforces mandatory `tenant_id` and `acl_groups` pre-filtering inside the vector and lexical backends.
- [ ] Collections/tables are strictly version-isolated by embedding model ID with zero cross-model vector mixing.
- [ ] HNSW queries pass explicit `ef_search >= max(candidate_limit * 2, 100)` tuned against exact-search Recall@10 ground truth.
- [ ] Hybrid ranking uses rank-based Reciprocal Rank Fusion (`RRF_K = 60`), document deduplication, and `min_rrf_score` gating.

## 2. Runtime & Reliability Verification

- [ ] Unit tests confirm wrong-dimension, `NaN`, and zero-norm vectors raise `ValueError` before reaching storage.
- [ ] Cross-tenant isolation test proves documents belonging to Tenant B never appear in Tenant A dense or lexical results.
- [ ] Golden evaluation benchmark meets Recall@10 and p99 latency targets on exact keyword + semantic paraphrase queries.

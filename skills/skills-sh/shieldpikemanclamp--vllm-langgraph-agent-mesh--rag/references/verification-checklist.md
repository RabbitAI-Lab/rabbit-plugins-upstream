# RAG — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Tenant (`tenant_id`) and ACL group filtering execute strictly before BM25 and dense similarity scoring.
- [ ] Hybrid ranking combines lexical BM25 and dense cosine similarity via Reciprocal Rank Fusion (`RRF_K = 60`) with deterministic tie-breaking.
- [ ] Retrieval enforces a calibrated `min_rrf_score` floor so low-relevance queries trigger abstention rather than ungrounded generation.

## 2. Runtime & Reliability Verification

- [ ] Cross-tenant isolation tests prove documents from another tenant or unauthorized ACL group never appear in `search()` output.
- [ ] Exact identifier queries (error codes, IDs) surface via BM25 even when dense similarity ranks are noisy.
- [ ] Out-of-domain queries return an empty passage list cleanly under `min_rrf_score`, triggering downstream abstention.

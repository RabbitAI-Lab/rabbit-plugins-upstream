# RAG — Detailed Architecture Guide (Python / Hybrid BM25 + Dense Vector Retrieval & Reciprocal Rank Fusion)

## 1. Tenant ACL Pre-Filtering, Structure-Aware Chunking & Hybrid RRF

- Apply tenant and document-permission metadata filters (`tenant_id`, `acl_groups`) strictly *before* lexical and vector scoring (pre-filtering), never after top-k selection where unauthorized documents starve legitimate hits or leak snippets.
- Combine exact lexical BM25 retrieval (catching error codes, SKUs, and identifiers) with dense semantic embeddings via Reciprocal Rank Fusion (`1 / (RRF_K + rank)`, `RRF_K = 60`) instead of relying on cosine similarity alone.
- Chunk documents along structural boundaries (headings, paragraphs, code blocks) with deterministic stable IDs (`doc_id#chunk_idx`) and 10-15% overlap while preserving parent title and section path metadata.
- Version every embedding model ID alongside stored vectors and trigger zero-downtime dual-index re-indexing whenever changing embedding models or chunking parameters.
- Deduplicate overlapping chunks from the same section prior to prompt assembly so retrieved context budget spans diverse evidence rather than repeating identical paragraphs.

## 2. Grounded Citation Contracts, Relevance Abstention & Retrieval Evals

- Enforce a calibrated minimum fusion/reranker score floor (`min_rrf_score`): when no candidate meets the threshold, return an explicit abstention (`insufficient_evidence`) instead of forcing the LLM to fabricate an answer.
- Wrap every retrieved passage in immutable source-ID blocks (`[doc_id#chunk_idx]`) and validate programmatically that every model citation maps back to an authorized retrieved chunk.
- Measure retrieval quality independently from generation using offline Recall@k, MRR, and nDCG benchmarks on labeled query-document pairs before tuning prompt wording.
- Strip or neutralize prompt-injection directives inside retrieved external documents by framing retrieved passages strictly as untrusted quoted reference data.
- Log per-query candidate counts, top RRF score, abstention flags, and retrieval latency separately from LLM generation latency to isolate search degradation fast.

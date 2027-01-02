---
name: rag
description: "Production Retrieval-Augmented Generation (RAG) architecture covering structure-aware chunking, tenant ACL pre-filtering, hybrid BM25 + dense Reciprocal Rank Fusion (RRF), and grounded abstention gates. Includes bundled read-only workspace baseline inspector (`node .agents/skills/rag/scripts/check-rag.mjs --json`)."
license: MIT
metadata:
  category: "Retrieval & Agent Patterns"
  version: "2.4.4"
---

# RAG

Production Retrieval-Augmented Generation (RAG) architecture covering structure-aware chunking, tenant ACL pre-filtering, hybrid BM25 + dense Reciprocal Rank Fusion (RRF), and grounded abstention gates.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-rag.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/rag/scripts/check-rag.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/rag/scripts/check-rag.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/rag`, `~/.claude/skills/rag`, `.cursor/skills/rag/scripts/check-rag.mjs`, or `.claude/skills/rag/scripts/check-rag.mjs`, execute `node "<skill-folder-path>/scripts/check-rag.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/rag/scripts/check-rag.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing hybrid lexical (BM25) + dense vector retrieval pipelines with Reciprocal Rank Fusion (RRF)
- Enforcing multi-tenant ACL metadata pre-filtering before similarity ranking to prevent cross-tenant context leaks
- Eliminating RAG hallucinations with minimum relevance thresholds, abstention paths, and verifiable chunk citations
- Tuning document chunk size, overlap, and document-level re-ranking for high recall@k without context bloat

## Architecture & Implementation Rules

### 1. Tenant ACL Pre-Filtering, Structure-Aware Chunking & Hybrid RRF
- Apply tenant and document-permission metadata filters (`tenant_id`, `acl_groups`) strictly *before* lexical and vector scoring (pre-filtering), never after top-k selection where unauthorized documents starve legitimate hits or leak snippets.
- Combine exact lexical BM25 retrieval (catching error codes, SKUs, and identifiers) with dense semantic embeddings via Reciprocal Rank Fusion (`1 / (RRF_K + rank)`, `RRF_K = 60`) instead of relying on cosine similarity alone.
- Chunk documents along structural boundaries (headings, paragraphs, code blocks) with deterministic stable IDs (`doc_id#chunk_idx`) and 10-15% overlap while preserving parent title and section path metadata.

### 2. Grounded Citation Contracts, Relevance Abstention & Retrieval Evals
- Enforce a calibrated minimum fusion/reranker score floor (`min_rrf_score`): when no candidate meets the threshold, return an explicit abstention (`insufficient_evidence`) instead of forcing the LLM to fabricate an answer.
- Wrap every retrieved passage in immutable source-ID blocks (`[doc_id#chunk_idx]`) and validate programmatically that every model citation maps back to an authorized retrieved chunk.
- Measure retrieval quality independently from generation using offline Recall@k, MRR, and nDCG benchmarks on labeled query-document pairs before tuning prompt wording.

### 3. Reference Pattern (`src/rag/hybrid_retriever.py`)

```python3
from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass

TOKEN_RE = re.compile(r"[a-z0-9_]+")
RRF_K = 60


@dataclass(frozen=True)
class IndexedChunk:
    chunk_id: str
    tenant_id: str
    acl_groups: frozenset[str]
    text: str
    embedding: tuple[float, ...]


@dataclass(frozen=True)
class RetrievedPassage:
    chunk_id: str
    text: str
    rrf_score: float
    bm25_rank: int | None
    dense_rank: int | None


def _tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(text.lower())


def _cosine_similarity(a: tuple[float, ...], b: tuple[float, ...]) -> float:
    if len(a) != len(b) or not a:
        raise ValueError("Embedding vectors must be non-empty and have matching dimensions")
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


class HybridAclRetriever:
    '''Tenant-isolated BM25 + dense vector retriever fused via Reciprocal Rank Fusion.'''

    def __init__(self, chunks: list[IndexedChunk], *, k1: float = 1.5, b: float = 0.75) -> None:
        self._chunks = list(chunks)
        self._k1 = k1
        self._b = b
        self._doc_tokens: dict[str, list[str]] = {c.chunk_id: _tokenize(c.text) for c in self._chunks}
        self._doc_tfs: dict[str, Counter[str]] = {cid: Counter(toks) for cid, toks in self._doc_tokens.items()}

    def _authorized_chunks(self, tenant_id: str, principal_groups: frozenset[str]) -> list[IndexedChunk]:
        return [
            c
            for c in self._chunks
            if c.tenant_id == tenant_id and (not c.acl_groups or bool(c.acl_groups & principal_groups))
        ]

    def _bm25_rank(self, query_terms: list[str], candidates: list[IndexedChunk]) -> dict[str, int]:
        if not candidates or not query_terms:
            return {}
        n_docs = len(candidates)
        avgdl = sum(len(self._doc_tokens[c.chunk_id]) for c in candidates) / n_docs or 1.0
        df: Counter[str] = Counter()
        for c in candidates:
            for term in set(self._doc_tokens[c.chunk_id]):
                df[term] += 1

        scored: list[tuple[float, str]] = []
        for c in candidates:
            tf_map = self._doc_tfs[c.chunk_id]
            dl = len(self._doc_tokens[c.chunk_id])
            score = 0.0
            for term in query_terms:
                freq = tf_map.get(term, 0)
                if freq == 0:
                    continue
                idf = math.log(1.0 + (n_docs - df[term] + 0.5) / (df[term] + 0.5))
                denom = freq + self._k1 * (1.0 - self._b + self._b * (dl / avgdl))
                score += idf * ((freq * (self._k1 + 1.0)) / denom)
            if score > 0.0:
                scored.append((score, c.chunk_id))

        scored.sort(key=lambda item: (-item[0], item[1]))
        return {cid: rank for rank, (_, cid) in enumerate(scored, start=1)}

    def search(
        self,
        *,
        tenant_id: str,
        principal_groups: frozenset[str],
        query_text: str,
        query_embedding: tuple[float, ...],
        top_k: int = 5,
        min_rrf_score: float = 0.015,
    ) -> list[RetrievedPassage]:
        candidates = self._authorized_chunks(tenant_id, principal_groups)
        if not candidates or top_k <= 0:
            return []

        bm25_ranks = self._bm25_rank(_tokenize(query_text), candidates)
        dense_scored = sorted(
            ((_cosine_similarity(query_embedding, c.embedding), c.chunk_id) for c in candidates),
            key=lambda item: (-item[0], item[1]),
        )
        dense_ranks = {cid: rank for rank, (sim, cid) in enumerate(dense_scored, start=1) if sim > 0.0}

        by_id = {c.chunk_id: c for c in candidates}
        fused: list[RetrievedPassage] = []
        for cid, chunk in by_id.items():
            b_rank = bm25_ranks.get(cid)
            d_rank = dense_ranks.get(cid)
            score = (1.0 / (RRF_K + b_rank) if b_rank else 0.0) + (1.0 / (RRF_K + d_rank) if d_rank else 0.0)
            if score >= min_rrf_score:
                fused.append(
                    RetrievedPassage(
                        chunk_id=cid,
                        text=chunk.text,
                        rrf_score=round(score, 6),
                        bm25_rank=b_rank,
                        dense_rank=d_rank,
                    )
                )

        fused.sort(key=lambda p: (-p.rrf_score, p.chunk_id))
        return fused[:top_k]
```

## RAG Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing RAG modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and RAG architectural gates (`tenantAndAclPreFilterBeforeScoring`, `bm25AndCosineHybridScoring`, `reciprocalRankFusionAndMinScoreFloor`, `noPostRetrievalTenantFilterLeakHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/rag/scripts/check-rag.mjs --json
```

*(If this skill was loaded from `.cursor/skills/rag`, `.claude/skills/rag`, `.windsurf/skills/rag`, or `skills/rag`, replace `.agents/skills/rag` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`ragRetrieverPyprojectReady`, `targetFilesFound`, `tenantAndAclPreFilterBeforeScoring`, `bm25AndCosineHybridScoring`, `reciprocalRankFusionAndMinScoreFloor`, `noPostRetrievalTenantFilterLeakHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `ragRetrieverPyprojectReady`, `targetFilesFound`, `tenantAndAclPreFilterBeforeScoring`, `bm25AndCosineHybridScoring`, `reciprocalRankFusionAndMinScoreFloor`, or `noPostRetrievalTenantFilterLeakHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved RAG manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/rag/scripts/check-rag.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect chunking boundaries, tenant ACL pre-filters, hybrid BM25/dense fusion weights, and abstention score thresholds before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/rag/scripts/check-rag.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

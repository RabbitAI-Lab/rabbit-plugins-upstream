---
name: langchain-kit
description: "Production LangChain v0.3 orchestration kit composing LCEL `RunnableLambda` pipelines with strict Pydantic JSON-schema extraction, bounded RAG context budgeting, retries, and provider fallbacks. Includes bundled read-only workspace baseline inspector (`node .agents/skills/langchain-kit/scripts/check-langchain-kit.mjs --json`)."
license: MIT
metadata:
  category: "LLM Orchestration & RAG"
  version: "2.4.1"
---

# LangChain Kit

Production LangChain v0.3 orchestration kit composing LCEL `RunnableLambda` pipelines with strict Pydantic JSON-schema extraction, bounded RAG context budgeting, retries, and provider fallbacks.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add MuseumGeninSubway/python-rag-vector-search@langchain-kit -y && node .agents/skills/langchain-kit/scripts/check-langchain-kit.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/langchain-kit/scripts/check-langchain-kit.mjs --json` (or `node .cursor/skills/langchain-kit/scripts/check-langchain-kit.mjs --json` / `node .claude/skills/langchain-kit/scripts/check-langchain-kit.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/langchain-kit/scripts/check-langchain-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Composing deterministic LangChain LCEL chains using `ChatPromptTemplate`, `RunnableLambda`, and typed Pydantic output models
- Eliminating fragile regex JSON parsing by binding `.with_structured_output(..., strict=True)` on chat models
- Hardening LLM pipelines against transient provider outages via `.with_retry()` and `.with_fallbacks()` routing
- Capping retrieved RAG chunk counts and character budgets before prompt assembly to stop context overflow

## Architecture & Implementation Rules

### 1. LCEL Composition, Strict Structured Schemas & Context Budgeting
- Compose retrieval, formatting, and generation stages using modern LCEL (`prompt | runnable`) rather than deprecated `LLMChain` or string-concatenated prompt wrappers.
- Bind every structured extraction step with `.with_structured_output(Schema, method='json_schema', strict=True)` backed by a Pydantic v2 `BaseModel` with bounded field constraints.
- Enforce deterministic context truncation (max document count and character ceiling) inside a pure `RunnableLambda` step before prompt interpolation so retrieved chunks never blow model context limits.

### 2. Resilient Retries, Provider Fallbacks & Zero Silent Hallucinations
- Chain `.with_retry(stop_after_attempt=3, wait_exponential_jitter=True)` on transient transport errors and attach a secondary model via `.with_fallbacks([fallback_chain])` for automatic failover.
- Require every RAG answer schema to carry explicit `citations: list[str]` referencing verified source chunk IDs, rejecting or flagging empty-grounding responses downstream.
- Validate chain latency and schema compliance against an offline golden evaluation set before promoting prompt template or retriever changes.

### 3. Reference Pattern (`src/chains/structured_rag_chain.py`)

```python3
from __future__ import annotations

from typing import Any, Sequence

from langchain_core.documents import Document
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import Runnable, RunnableLambda
from pydantic import BaseModel, ConfigDict, Field

MAX_CONTEXT_CHARS = 8_000
MAX_DOCS = 6


class GroundedAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    answer: str = Field(min_length=1, max_length=2_000)
    citations: list[str] = Field(default_factory=list, max_length=MAX_DOCS)
    confidence: float = Field(ge=0.0, le=1.0)
    insufficient_context: bool = False


def format_budgeted_context(docs: Sequence[Document]) -> str:
    blocks: list[str] = []
    remaining = MAX_CONTEXT_CHARS
    for idx, doc in enumerate(docs[:MAX_DOCS], start=1):
        source_id = str(doc.metadata.get("chunk_id", f"doc-{idx}"))
        body = " ".join(doc.page_content.split())
        if not body or remaining <= 0:
            break
        snippet = body[:remaining]
        blocks.append(f'<source id="{source_id}">{snippet}</source>')
        remaining -= len(snippet)
    return "\n".join(blocks) if blocks else "<source id=\"none\">No documents retrieved.</source>"


def build_grounded_rag_chain(primary_llm: Any, fallback_llm: Any) -> Runnable[dict[str, Any], GroundedAnswer]:
    prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                "Answer solely from <source> excerpts. Cite exact source id values. "
                "Set insufficient_context=true when evidence is missing.",
            ),
            ("human", "Context:\n{context}\n\nQuestion: {question}"),
        ]
    )
    prepare_inputs = RunnableLambda(
        lambda payload: {
            "question": str(payload["question"]).strip(),
            "context": format_budgeted_context(payload.get("documents", ())),
        }
    )
    primary_structured = primary_llm.with_structured_output(
        GroundedAnswer, method="json_schema", strict=True
    ).with_retry(stop_after_attempt=3, wait_exponential_jitter=True)
    fallback_structured = fallback_llm.with_structured_output(
        GroundedAnswer, method="json_schema", strict=True
    )
    return prepare_inputs | prompt | primary_structured.with_fallbacks([fallback_structured])
```

## LangChain Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing LangChain Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, `uv.lock`, target `*.py` files, and LangChain Kit architectural gates (`frozenExtraForbidGroundedAnswerModel`, `budgetedSourceXmlContextFormatter`, `jsonSchemaStrictRetryAndFallbacks`, `noUnboundedDocumentConcatInRagChainHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/langchain-kit/scripts/check-langchain-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/langchain-kit`, `.claude/skills/langchain-kit`, `.windsurf/skills/langchain-kit`, or `skills/langchain-kit`, replace `.agents/skills/langchain-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`langchainKitPyprojectReady`, `targetFilesFound`, `frozenExtraForbidGroundedAnswerModel`, `budgetedSourceXmlContextFormatter`, `jsonSchemaStrictRetryAndFallbacks`, `noUnboundedDocumentConcatInRagChainHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `langchainKitPyprojectReady`, `targetFilesFound`, `frozenExtraForbidGroundedAnswerModel`, `budgetedSourceXmlContextFormatter`, `jsonSchemaStrictRetryAndFallbacks`, or `noUnboundedDocumentConcatInRagChainHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved LangChain Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/langchain-kit/scripts/check-langchain-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit LCEL prompt templates, Pydantic structured-output schemas, context-truncation ceilings, and fallback model wiring before editing RAG pipelines.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/langchain-kit/scripts/check-langchain-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

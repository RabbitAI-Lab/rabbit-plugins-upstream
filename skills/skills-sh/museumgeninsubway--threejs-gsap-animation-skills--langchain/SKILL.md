---
name: langchain
description: "Production LangChain Core (LCEL) architecture covering composable Runnable pipelines, `with_structured_output(include_raw=True)`, retry/fallback chains, bounded batch concurrency, and callback telemetry. Includes bundled read-only workspace baseline inspector (`node .agents/skills/langchain/scripts/check-langchain.mjs --json`)."
license: MIT
metadata:
  category: "LLM SDKs & Frameworks"
  version: "2.4.4"
---

# LangChain

Production LangChain Core (LCEL) architecture covering composable Runnable pipelines, `with_structured_output(include_raw=True)`, retry/fallback chains, bounded batch concurrency, and callback telemetry.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-langchain.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/langchain/scripts/check-langchain.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/langchain/scripts/check-langchain.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/langchain`, `~/.claude/skills/langchain`, `.cursor/skills/langchain/scripts/check-langchain.mjs`, or `.claude/skills/langchain/scripts/check-langchain.mjs`, execute `node "<skill-folder-path>/scripts/check-langchain.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/langchain/scripts/check-langchain.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building composable LCEL `Runnable` pipelines with `langchain_core` while avoiding legacy `LLMChain` APIs
- Extracting validated Pydantic models via `.with_structured_output(..., include_raw=True)` with raw tokens inspection
- Wiring `.with_retry(...)`, `.with_fallbacks(...)`, and `RunnableConfig(max_concurrency=...)` on batch jobs
- Instrumenting LangChain runs with custom `BaseCallbackHandler` latency and error telemetry hooks

## Architecture & Implementation Rules

### 1. Pure `langchain_core` LCEL Composition & Strict Structured Outputs
- Depend strictly on modular `langchain_core` primitives (`ChatPromptTemplate`, `RunnableLambda`, `RunnableConfig`) and provider-specific integration packages instead of deprecated monolithic `LLMChain` or `AgentExecutor` abstractions.
- Bind structured extraction schemas via `model.with_structured_output(PydanticModel, include_raw=True)` so downstream code inspects both the validated object and raw `usage_metadata` / `parsing_error` fields explicitly.
- Compose deterministic pre- and post-processing steps as small pure `RunnableLambda` transforms that reject invalid inputs before spending tokens on remote model calls.

### 2. Bounded `.batch()` Concurrency, Callback Tracing & Deterministic Testing
- Always pass `config={'max_concurrency': N, 'callbacks': [...]}` on `.batch(...)` / `.abatch(...)` invocations to prevent unbounded fan-out from exhausting provider RPM quotas or memory.
- Attach lightweight `BaseCallbackHandler` subclasses to measure per-runnable wall-clock duration, tokens consumed, and error classes without mutating chain inputs or leaking secrets to logs.
- Unit-test LCEL pipelines offline by injecting `FakeListChatModel` or deterministic `RunnableLambda` mocks so CI verifies retry logic, fallback routing, and schema errors without network keys.

### 3. Reference Pattern (`src/chains/lcel_extractor.py`)

```python3
from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Any

from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import Runnable, RunnableConfig, RunnableLambda
from pydantic import BaseModel, Field


class ReleaseNoteRecord(BaseModel):
    category: str = Field(pattern="^(feature|fix|security|deprecation)$")
    breaking_change: bool
    summary: str = Field(min_length=10, max_length=280)
    affected_packages: list[str] = Field(default_factory=list, max_length=16)


@dataclass(frozen=True)
class ExtractionOutcome:
    record: ReleaseNoteRecord
    input_tokens: int
    output_tokens: int


class ChainMetricsCallback(BaseCallbackHandler):
    '''Lightweight LCEL callback collector tracking per-invocation latency and error count.'''

    def __init__(self) -> None:
        self._starts: dict[str, float] = {}
        self.durations_ms: list[float] = []
        self.error_count: int = 0

    def on_chain_start(self, serialized: dict[str, Any], inputs: dict[str, Any], *, run_id: Any, **kwargs: Any) -> None:
        self._starts[str(run_id)] = time.perf_counter()

    def on_chain_end(self, outputs: Any, *, run_id: Any, **kwargs: Any) -> None:
        started = self._starts.pop(str(run_id), None)
        if started is not None:
            self.durations_ms.append(round((time.perf_counter() - started) * 1000.0, 2))

    def on_chain_error(self, error: BaseException, *, run_id: Any, **kwargs: Any) -> None:
        self._starts.pop(str(run_id), None)
        self.error_count += 1


def _validate_commit_input(payload: dict[str, str]) -> dict[str, str]:
    commit_text = payload.get("commit_text", "").strip()
    if not commit_text or len(commit_text) > 10_000:
        raise ValueError("commit_text must be between 1 and 10000 characters")
    return {"commit_text": commit_text}


def _unwrap_structured_result(result: dict[str, Any]) -> ExtractionOutcome:
    parsing_error = result.get("parsing_error")
    parsed = result.get("parsed")
    if parsing_error is not None or not isinstance(parsed, ReleaseNoteRecord):
        raise ValueError(f"Structured output validation failed: {parsing_error!r}")

    raw_msg = result.get("raw")
    usage = getattr(raw_msg, "usage_metadata", None) or {}
    return ExtractionOutcome(
        record=parsed,
        input_tokens=int(usage.get("input_tokens", 0)),
        output_tokens=int(usage.get("output_tokens", 0)),
    )


def build_release_note_chain(
    primary_model: Any,
    fallback_model: Any | None = None,
) -> Runnable[dict[str, str], ExtractionOutcome]:
    prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                "Extract structured release-note metadata strictly from the supplied commit description.",
            ),
            ("human", "<commit>\n{commit_text}\n</commit>"),
        ]
    )

    structured_primary = primary_model.with_structured_output(
        ReleaseNoteRecord,
        include_raw=True,
    ).with_retry(stop_after_attempt=3, wait_exponential_jitter=True)

    model_stage = structured_primary
    if fallback_model is not None:
        structured_fallback = fallback_model.with_structured_output(
            ReleaseNoteRecord,
            include_raw=True,
        )
        model_stage = structured_primary.with_fallbacks([structured_fallback])

    return (
        RunnableLambda(_validate_commit_input)
        | prompt
        | model_stage
        | RunnableLambda(_unwrap_structured_result)
    )


def run_bounded_batch(
    chain: Runnable[dict[str, str], ExtractionOutcome],
    commits: list[str],
    *,
    max_concurrency: int = 4,
) -> tuple[list[ExtractionOutcome], ChainMetricsCallback]:
    if max_concurrency < 1 or max_concurrency > 16:
        raise ValueError("max_concurrency must be within 1..16")
    metrics = ChainMetricsCallback()
    config: RunnableConfig = {
        "max_concurrency": max_concurrency,
        "callbacks": [metrics],
        "tags": ["release-notes", "lcel-batch"],
    }
    inputs = [{"commit_text": c} for c in commits]
    outcomes = chain.batch(inputs, config=config)
    return outcomes, metrics
```

## LangChain Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing LangChain modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, `uv.lock`, target `*.py` files, and LangChain architectural gates (`lcelPipeWithStructuredOutputIncludeRaw`, `parsingErrorUnwrapAndInputValidation`, `boundedBatchConcurrencyAndCallbackMetrics`, `noLegacyLlmChainImportHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/langchain/scripts/check-langchain.mjs --json
```

*(If this skill was loaded from `.cursor/skills/langchain`, `.claude/skills/langchain`, `.windsurf/skills/langchain`, or `skills/langchain`, replace `.agents/skills/langchain` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`langchainCorePyprojectReady`, `targetFilesFound`, `lcelPipeWithStructuredOutputIncludeRaw`, `parsingErrorUnwrapAndInputValidation`, `boundedBatchConcurrencyAndCallbackMetrics`, `noLegacyLlmChainImportHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `langchainCorePyprojectReady`, `targetFilesFound`, `lcelPipeWithStructuredOutputIncludeRaw`, `parsingErrorUnwrapAndInputValidation`, `boundedBatchConcurrencyAndCallbackMetrics`, or `noLegacyLlmChainImportHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved LangChain manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/langchain/scripts/check-langchain.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect LCEL runnable chains, Pydantic structured output bindings, retry/fallback wiring, and `max_concurrency` batch caps before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/langchain/scripts/check-langchain.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

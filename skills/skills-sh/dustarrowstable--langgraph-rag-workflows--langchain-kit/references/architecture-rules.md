# LangChain Kit — Detailed Architecture Guide (Python / LangChain LCEL Runnables, Strict Structured Outputs & Model Fallbacks)

## 1. LCEL Composition, Strict Structured Schemas & Context Budgeting

- Compose retrieval, formatting, and generation stages using modern LCEL (`prompt | runnable`) rather than deprecated `LLMChain` or string-concatenated prompt wrappers.
- Bind every structured extraction step with `.with_structured_output(Schema, method='json_schema', strict=True)` backed by a Pydantic v2 `BaseModel` with bounded field constraints.
- Enforce deterministic context truncation (max document count and character ceiling) inside a pure `RunnableLambda` step before prompt interpolation so retrieved chunks never blow model context limits.
- Propagate explicit `RunnableConfig` metadata (`run_name`, `tags`, `max_concurrency`) on `.batch()` and `.abatch()` calls for clean trace grouping and rate-limit protection.
- Keep system instructions strictly separated from untrusted retrieved document text using delimited XML/markdown blocks to minimize indirect prompt injection.

## 2. Resilient Retries, Provider Fallbacks & Zero Silent Hallucinations

- Chain `.with_retry(stop_after_attempt=3, wait_exponential_jitter=True)` on transient transport errors and attach a secondary model via `.with_fallbacks([fallback_chain])` for automatic failover.
- Require every RAG answer schema to carry explicit `citations: list[str]` referencing verified source chunk IDs, rejecting or flagging empty-grounding responses downstream.
- Validate chain latency and schema compliance against an offline golden evaluation set before promoting prompt template or retriever changes.
- Never pass raw `allow_dangerous_deserialization=True` flags on untrusted vector-store pickles; store embeddings in proper transactional or dedicated vector indexes.
- Pin model identifiers, temperature (`0.0` for extraction), and request timeouts explicitly on every `ChatModel` constructor.

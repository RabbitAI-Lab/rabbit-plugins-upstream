# LangChain — Detailed Architecture Guide (Python / LangChain Core (`langchain_core` LCEL, Pydantic & Callbacks))

## 1. Pure `langchain_core` LCEL Composition & Strict Structured Outputs

- Depend strictly on modular `langchain_core` primitives (`ChatPromptTemplate`, `RunnableLambda`, `RunnableConfig`) and provider-specific integration packages instead of deprecated monolithic `LLMChain` or `AgentExecutor` abstractions.
- Bind structured extraction schemas via `model.with_structured_output(PydanticModel, include_raw=True)` so downstream code inspects both the validated object and raw `usage_metadata` / `parsing_error` fields explicitly.
- Compose deterministic pre- and post-processing steps as small pure `RunnableLambda` transforms that reject invalid inputs before spending tokens on remote model calls.
- Attach `.with_retry(stop_after_attempt=3, wait_exponential_jitter=True)` selectively to network-bound model runnables and pair `.with_fallbacks([fallback_chain])` strictly for compatible output schemas.
- Never interpolate untrusted user input directly into Python f-strings inside prompt templates; pass every dynamic field through typed `ChatPromptTemplate` input variables.

## 2. Bounded `.batch()` Concurrency, Callback Tracing & Deterministic Testing

- Always pass `config={'max_concurrency': N, 'callbacks': [...]}` on `.batch(...)` / `.abatch(...)` invocations to prevent unbounded fan-out from exhausting provider RPM quotas or memory.
- Attach lightweight `BaseCallbackHandler` subclasses to measure per-runnable wall-clock duration, tokens consumed, and error classes without mutating chain inputs or leaking secrets to logs.
- Unit-test LCEL pipelines offline by injecting `FakeListChatModel` or deterministic `RunnableLambda` mocks so CI verifies retry logic, fallback routing, and schema errors without network keys.
- Propagate correlation tags and metadata (`config={'tags': [...], 'metadata': {'release': ...}}`) cleanly into callback traces for multi-tenant cost attribution.
- Keep chain input/output contracts narrow and explicitly typed so refactors cannot silently drift template placeholder names.

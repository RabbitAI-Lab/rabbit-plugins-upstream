# LangChain — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Chains import strictly from `langchain_core` and typed provider packages with zero legacy `LLMChain` usage.
- [ ] Every structured model stage sets `include_raw=True`, inspects `parsing_error`, and validates inputs via `RunnableLambda` pre-guards.
- [ ] Batch calls pass explicit `RunnableConfig(max_concurrency=...)` limits and lightweight `BaseCallbackHandler` metrics collectors.

## 2. Runtime & Reliability Verification

- [ ] Offline tests with mocked chat runnables verify `ReleaseNoteRecord` extraction, retry recovery, and fallback handoff cleanly.
- [ ] Oversized or empty `commit_text` inputs raise `ValueError` in `_validate_commit_input` before touching the model.
- [ ] `ChainMetricsCallback` records accurate latencies and error counts across bounded batch executions.

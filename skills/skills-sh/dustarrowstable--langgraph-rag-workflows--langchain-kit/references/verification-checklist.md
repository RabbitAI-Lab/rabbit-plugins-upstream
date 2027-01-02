# LangChain Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Chain stages compose via LCEL (`RunnableLambda` | `ChatPromptTemplate`) with `.with_structured_output(..., strict=True)`.
- [ ] Retrieved context formatting enforces deterministic `MAX_DOCS` and `MAX_CONTEXT_CHARS` budgets with explicit `<source id=...>` delimiters.
- [ ] Primary model configures exponential jitter retries and delegates outages to `.with_fallbacks([...])` with pinned timeout ceilings.

## 2. Runtime & Reliability Verification

- [ ] Unit test passing 20 oversized `Document` inputs verifies formatted context strictly obeys `MAX_DOCS` and `MAX_CONTEXT_CHARS`.
- [ ] Injecting a transient primary-model exception confirms automatic failover to `fallback_llm` returning a validated `GroundedAnswer`.
- [ ] Questions unsupported by retrieved sources return `insufficient_context=True` rather than fabricating citations.

# OpenAI — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Requests target `client.responses.parse` / `.create` with pinned dated model IDs and explicit `max_output_tokens` ceilings.
- [ ] Structured output schemas use `zodTextFormat` (strict JSON Schema) and handle `refusal` + `incomplete` states as explicit domain branches.
- [ ] Privacy-sensitive calls set `store: false` and source `OPENAI_API_KEY` solely from server runtime environment variables.

## 2. Runtime & Reliability Verification

- [ ] Simulated refusal items return `{ kind: 'refused' }` cleanly without throwing JSON parse exceptions.
- [ ] Simulated `incomplete` (`max_output_tokens`) and `AbortSignal.timeout` events surface structured diagnostics including `_request_id`.
- [ ] Token usage telemetry tracks `cachedInputTokens` and `totalTokens` accurately across repeated prefix calls.

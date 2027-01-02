# OpenAI — Detailed Architecture Guide (TypeScript / OpenAI SDK (`openai`) Responses API & Structured Outputs)

## 1. OpenAI Responses API, Strict Structured Outputs & Refusal Handling

- Use `client.responses.parse(...)` with `zodTextFormat(Schema, 'name')` (which compiles to strict JSON Schema with `additionalProperties: false` and all properties required) instead of fragile prompt-only JSON parsing or deprecated Assistants threads.
- Inspect `response.status` (`completed` vs `incomplete` with `incomplete_details.reason`) and explicit item `refusal` fields before reading `response.output_parsed` so partial or declined completions never raise opaque cast errors.
- Pin dated model snapshots (e.g., `gpt-4.1-mini-2025-04-14`) and set explicit `max_output_tokens` on every request so behavior stays reproducible across deployments.
- Default to `store: false` on sensitive or regulated workloads so OpenAI does not retain conversation logs server-side unless explicit stateful continuation via `previous_response_id` is architecturally required.
- Capture OpenAI's `_request_id` (`x-request-id`) and `usage` token breakdown (`input_tokens`, `output_tokens`, `input_tokens_details.cached_tokens`) on every response for incident correlation and spend accounting.

## 2. Timeout Budgets, Bounded Retries & Server-Side Credential Isolation

- Configure explicit per-request `AbortSignal.timeout(ms)` and conservative SDK `maxRetries: 2` so upstream 429/503 spikes degrade gracefully without cascading thread exhaustion.
- Use the Batch API for non-interactive bulk classification or embeddings jobs rather than hammering synchronous online RPM/TPM pools.
- Load `OPENAI_API_KEY` strictly from server-side secrets management; never ship OpenAI keys to browser clients or commit `.env` values to version control.
- Place stable `instructions` and tool definitions identically at the start of every request to maximize automatic OpenAI prompt-prefix caching hits.
- Validate external webhook or tool inputs against strict length ceilings before constructing Responses API `input` items to avoid unexpected context-window rejections.

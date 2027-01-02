# Vercel AI SDK — Detailed Architecture Guide (TypeScript / Vercel AI SDK (`ai` — `streamText`, `tool`, `stepCountIs`))

## 1. Strict `streamText` Boundaries, `stepCountIs` Caps & Abort Propagation

- Validate inbound message payloads and cap conversation history length before calling `streamText(...)` so malicious clients cannot smuggle synthetic `system` roles or unbounded message arrays.
- Bound every multi-step tool execution explicitly with `stopWhen: stepCountIs(maxSteps)` and `maxOutputTokens` so looping tool invocations terminate deterministically within budget.
- Combine the inbound HTTP `request.signal` with `AbortSignal.timeout(...)` via `AbortSignal.any(...)` and pass `abortSignal` into `streamText` so client disconnects halt upstream model billing immediately.
- Emit structured per-step metrics inside `onStepFinish` and final aggregated token usage inside `onFinish` without swallowing stream errors.
- Return `result.toUIMessageStreamResponse()` with explicit `onError` masking so internal database or provider stack traces never leak across the streaming wire.

## 2. Typed `tool()` Schemas, Provider Abstraction & Deterministic Unit Tests

- Define every AI SDK `tool({ description, inputSchema, execute })` using strict Zod object schemas with bounded ranges and read-only default behavior unless mutations require explicit user confirmation.
- Keep provider factory selection (`@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google`) isolated in a single server registry module so swapping models never touches route handlers or tool definitions.
- Test `streamText` and `generateText` pipelines offline using `MockLanguageModelV2` from `ai/test` to verify tool execution order, step caps, and error serialization deterministically without live API spend.
- Sanitize external tool return values into compact JSON objects with explicit field ceilings so tool outputs stay crisp inside subsequent reasoning steps.
- Never bundle provider SDK keys or instantiate provider factories in browser code; expose strictly authenticated server endpoints.

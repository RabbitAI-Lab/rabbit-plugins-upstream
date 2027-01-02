# Vercel AI SDK — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Inbound chat messages are validated with Zod (`user`/`assistant` roles only, bounded count/length) so clients cannot inject `system` messages.
- [ ] Every `streamText` call sets `maxOutputTokens`, `stopWhen: stepCountIs(n)`, and `AbortSignal.any([request.signal, AbortSignal.timeout(...)])`.
- [ ] Tool handlers validate inputs with strict Zod schemas and mask internal errors via `toUIMessageStreamResponse({ onError })`.

## 2. Runtime & Reliability Verification

- [ ] Unit tests using `MockLanguageModelV2` verify tool invocation order, step-count termination, and `onFinish` token telemetry offline.
- [ ] Malformed payloads return HTTP 400 immediately without invoking the upstream language model.
- [ ] Aborting the client `Request` signal propagates cleanly to `streamText` and cancels in-flight generation.

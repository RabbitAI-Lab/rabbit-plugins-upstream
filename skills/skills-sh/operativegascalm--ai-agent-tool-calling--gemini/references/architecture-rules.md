# Gemini — Detailed Architecture Guide (TypeScript / Google GenAI SDK (`@google/genai`))

## 1. Unified `@google/genai` SDK, Strict `responseSchema` & Context Caching

- Use the official `@google/genai` (`GoogleGenAI`) client with explicit pinned model IDs (e.g., `gemini-2.5-flash`) instead of unpinned `-latest` aliases or deprecated SDK packages.
- Constrict machine-consumed outputs with `responseMimeType: 'application/json'` and a strict `responseSchema` (`Type.OBJECT`, explicit `required` fields), then parse and validate the returned JSON before trusting downstream types.
- Reuse large static corpora, codebases, or instruction blocks through Gemini explicit Context Caching (`cachedContent`) with deterministic TTLs rather than re-sending identical prefixes every request.
- Pass `systemInstruction` cleanly separated from untrusted user content so prompt-injection attempts inside user documents cannot override operational constraints.
- Pre-flight oversized payloads using `ai.models.countTokens(...)` before invoking generation so requests failing context budgets are rejected cleanly with actionable telemetry.

## 2. Bounded Tool Loops, Multimodal Limits & Resilient Timeout Budgets

- Bound every Gemini function-calling loop with an explicit `maxToolTurns` ceiling and validate every returned `functionCall.args` object against a local schema before executing tools.
- Upload large PDFs, audio, or video assets via the Files API with explicit lifecycle cleanup (`files.delete`) instead of inlining huge base64 blobs in JSON bodies.
- Wrap every `generateContent` call with a hard timeout/abort budget, retry strictly on transient 429/503/504 responses with jittered backoff, and record `usageMetadata` token counts per tenant.
- Read `GEMINI_API_KEY` solely from server-side runtime environment variables; never bundle API keys in browser builds or client-side mobile binaries.
- Handle non-`STOP` `finishReason` values (`MAX_TOKENS`, `SAFETY`, `RECITATION`) explicitly as structured domain states rather than assuming `response.text` is always populated.

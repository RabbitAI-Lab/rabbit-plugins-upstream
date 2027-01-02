# Gemini — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Code imports `@google/genai` with pinned model versions (no deprecated SDKs or floating `-latest` aliases).
- [ ] Every structured output call defines `responseMimeType: 'application/json'`, strict `responseSchema`, and `maxOutputTokens`.
- [ ] API credentials are injected strictly via server-side environment variables and never exposed in client bundles or logs.

## 2. Runtime & Reliability Verification

- [ ] Oversized prompts trigger `countTokens` rejection cleanly before incurring billable generation calls.
- [ ] Non-`STOP` finish reasons (`MAX_TOKENS`, `SAFETY`) and timeout aborts surface typed errors without hanging worker threads.
- [ ] Tool-calling loops terminate deterministically at `maxToolTurns` and record `usageMetadata` token telemetry.

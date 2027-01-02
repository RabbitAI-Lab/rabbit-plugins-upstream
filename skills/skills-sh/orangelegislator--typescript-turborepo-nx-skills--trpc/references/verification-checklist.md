# tRPC — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every mutation and query defines strict Zod `.input()` bounds and `.output()` schemas stripping internal fields.
- [ ] Protected routes enforce session and tenant checks via composable middleware raising canonical `TRPCError` codes.
- [ ] Client packages consume `import type { AppRouter }` strictly as types with matching `superjson` transformers.

## 2. Runtime & Reliability Verification

- [ ] In-process `createCallerFactory` tests verify `UNAUTHORIZED` rejections when `ctx.session` is null.
- [ ] Malformed payloads return structured `BAD_REQUEST` responses carrying sanitized `zodFieldErrors`.
- [ ] `Date` fields round-trip cleanly between server procedures and TypeScript clients via `superjson`.

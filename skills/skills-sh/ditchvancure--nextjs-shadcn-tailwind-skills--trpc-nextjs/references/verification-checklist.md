# tRPC Next.js — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `createTRPCContext` is request-scoped with React `cache()` and `authedProcedure` rejects unauthenticated calls with `UNAUTHORIZED`.
- [ ] Every mutation and query defines bounded Zod input validation and scopes all DB access to `ctx.session.orgId`.
- [ ] Browser imports reference only `type AppRouter` with zero server DB/ORM modules leaked into client chunks.

## 2. Runtime & Reliability Verification

- [ ] `createCaller` unit tests verify unauthenticated (`UNAUTHORIZED`), non-owner (`FORBIDDEN`), and missing-resource (`NOT_FOUND`) paths.
- [ ] Cursor pagination returns `limit` items plus deterministic `nextCursor` without duplicates or off-by-one skips.
- [ ] Production `errorFormatter` omits stack traces and raw SQL driver messages on unexpected internal failures.

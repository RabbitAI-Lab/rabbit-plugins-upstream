# tRPC — Detailed Architecture Guide (tRPC v11 / `initTRPC`, Zod Input/Output Schemas, Auth Middleware, SuperJSON & `createCallerFactory`)

## 1. Contract-Strict Procedures & Composable Auth Middleware

- Validate every procedure payload with `.input(z.object(...))` and constrain sensitive return shapes with `.output(...)` so internal database columns never leak across the wire.
- Build reusable middleware (`protectedProcedure`, `tenantAdminProcedure`) that narrows `ctx.session` to a non-null authenticated type and rejects unauthenticated calls with `TRPCError({ code: 'UNAUTHORIZED' })`.
- Configure `superjson` as the shared transformer and attach a sanitized `errorFormatter` that surfaces Zod validation details without exposing raw SQL or internal stack traces.
- Export only `type AppRouter = typeof appRouter` to frontend packages so client TypeScript builds receive full inference without bundling server runtime dependencies.
- Prefer cursor-based pagination with capped `limit` ranges (`min(1).max(100)`) over offset queries on high-growth tables.

## 2. Modular Sub-Routers & In-Process `createCallerFactory` Testing

- Partition routers by domain aggregate (`workspaceRouter`, `billingRouter`) and merge them into a single root `appRouter` keeping procedure names verb-oriented and predictable.
- Verify authorization boundaries, input validation failures, and happy-path contracts directly in tests using `t.createCallerFactory(appRouter)` against isolated contexts.
- Map domain-level errors deterministically to canonical tRPC status codes (`BAD_REQUEST`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`) instead of letting raw exceptions bubble as `INTERNAL_SERVER_ERROR`.
- Inject database repositories or service ports through `AppContext` so procedures remain thin orchestration layers decoupled from ORM globals.
- Track per-procedure latency and error-code metrics inside a lightweight timing middleware before requests reach procedure resolvers.

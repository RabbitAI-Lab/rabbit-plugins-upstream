# tRPC Next.js — Detailed Architecture Guide (TypeScript / tRPC v11 + Next.js App Router (`fetchRequestHandler`, Zod & SuperJSON))

## 1. Request-Scoped Context, Middleware Auth & Strict Input Schemas

- Build `createTRPCContext` wrapped in React `cache()` so session resolution and DB handles initialize once per HTTP request without leaking user state across concurrent renders.
- Gate every non-public route behind composable `authedProcedure` middleware that narrows `ctx.session` to non-null and enforces tenant membership before executing domain queries.
- Validate every procedure input with strict `zod` schemas enforcing explicit length ceilings, cursor formats, and bounded page sizes (e.g., `limit.min(1).max(100)`).
- Configure `superjson` as the single transformer across server init, App Router route handlers, and browser query clients so `Date`, `Map`, and `BigInt` values round-trip cleanly.
- Map internal database errors to structured `TRPCError` codes (`NOT_FOUND`, `FORBIDDEN`, `CONFLICT`) inside an `errorFormatter` that strips SQL details in production.

## 2. App Router Hydration, Query Invalidation & Bundle Isolation

- Prefetch initial page queries in Next.js Server Components using a request-scoped `QueryClient` + `createHydrationHelpers` and pass dehydrated state to interactive client boundaries without extra round-trips.
- Export only `type AppRouter` to browser modules so server-only ORM clients, crypto helpers, and database credentials never enter client JavaScript bundles.
- Return deterministic `nextCursor` values from list procedures and invalidate targeted query keys (`utils.workspace.listProjects.invalidate`) after mutations rather than nuking the entire cache.
- Mount the App Router HTTP endpoint via `fetchRequestHandler` under `app/api/trpc/[trpc]/route.ts` exporting `GET` and `POST`, and keep batch sizes bounded to prevent amplification attacks.
- Run unit tests directly against `appRouter.createCaller(testCtx)` to verify authorization, pagination, and Zod rejection paths without booting an HTTP server.

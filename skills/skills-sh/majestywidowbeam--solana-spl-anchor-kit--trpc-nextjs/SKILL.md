---
name: trpc-nextjs
description: "Production end-to-end type-safe API architecture with tRPC v11 and Next.js App Router covering per-request context factories, middleware auth/tenant guards, Zod schemas, and server hydration. Includes bundled read-only workspace baseline inspector (`node .agents/skills/trpc-nextjs/scripts/check-trpc-nextjs.mjs --json`)."
license: MIT
metadata:
  category: "Fullstack Typescript Web"
  version: "2.4.1"
---

# tRPC Next.js

Production end-to-end type-safe API architecture with tRPC v11 and Next.js App Router covering per-request context factories, middleware auth/tenant guards, Zod schemas, and server hydration.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add MajestyWidowBeam/solana-spl-anchor-kit@trpc-nextjs -y && node .agents/skills/trpc-nextjs/scripts/check-trpc-nextjs.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/trpc-nextjs/scripts/check-trpc-nextjs.mjs --json` (or `node .cursor/skills/trpc-nextjs/scripts/check-trpc-nextjs.mjs --json` / `node .claude/skills/trpc-nextjs/scripts/check-trpc-nextjs.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/trpc-nextjs/scripts/check-trpc-nextjs.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Wiring tRPC v11 routers, `fetchRequestHandler` route handlers, and server callers in Next.js App Router
- Enforcing session authentication, tenant authorization, and Zod input validation via reusable tRPC middleware
- Eliminating duplicate client waterfalls by prefetching queries on the server with React `cache()` and `HydrateClient`
- Standardizing `TRPCError` status mapping, `superjson` serialization, and cursor-based pagination

## Architecture & Implementation Rules

### 1. Request-Scoped Context, Middleware Auth & Strict Input Schemas
- Build `createTRPCContext` wrapped in React `cache()` so session resolution and DB handles initialize once per HTTP request without leaking user state across concurrent renders.
- Gate every non-public route behind composable `authedProcedure` middleware that narrows `ctx.session` to non-null and enforces tenant membership before executing domain queries.
- Validate every procedure input with strict `zod` schemas enforcing explicit length ceilings, cursor formats, and bounded page sizes (e.g., `limit.min(1).max(100)`).

### 2. App Router Hydration, Query Invalidation & Bundle Isolation
- Prefetch initial page queries in Next.js Server Components using a request-scoped `QueryClient` + `createHydrationHelpers` and pass dehydrated state to interactive client boundaries without extra round-trips.
- Export only `type AppRouter` to browser modules so server-only ORM clients, crypto helpers, and database credentials never enter client JavaScript bundles.
- Return deterministic `nextCursor` values from list procedures and invalidate targeted query keys (`utils.workspace.listProjects.invalidate`) after mutations rather than nuking the entire cache.

### 3. Reference Pattern (`src/trpc/routers/workspace.ts`)

```typescript
import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { z } from 'zod';

export interface SessionUser {
  readonly userId: string;
  readonly orgId: string;
  readonly role: 'owner' | 'member';
}

export interface ProjectRecord {
  readonly id: string;
  readonly orgId: string;
  readonly name: string;
  readonly archivedAt: Date | null;
}

export interface TrpcContext {
  readonly requestId: string;
  readonly session: SessionUser | null;
  readonly db: {
    listProjects(orgId: string, cursor: string | undefined, limit: number): Promise<ProjectRecord[]>;
    archiveProject(orgId: string, projectId: string): Promise<ProjectRecord | null>;
  };
}

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError: error.cause instanceof z.ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const authedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Authentication required' });
  }
  return next({ ctx: { ...ctx, session: ctx.session } });
});

export const workspaceRouter = t.router({
  listProjects: authedProcedure
    .input(z.object({ cursor: z.string().min(1).max(64).optional(), limit: z.number().int().min(1).max(50).default(20) }))
    .query(async ({ ctx, input }) => {
      const rows = await ctx.db.listProjects(ctx.session.orgId, input.cursor, input.limit + 1);
      const hasMore = rows.length > input.limit;
      const items = hasMore ? rows.slice(0, input.limit) : rows;
      return { items, nextCursor: hasMore ? items[items.length - 1]?.id ?? null : null };
    }),
  archiveProject: authedProcedure
    .input(z.object({ projectId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.role !== 'owner') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Owner role required to archive projects' });
      }
      const updated = await ctx.db.archiveProject(ctx.session.orgId, input.projectId);
      if (!updated) throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found in organization' });
      return updated;
    }),
});

export type WorkspaceRouter = typeof workspaceRouter;
```

## tRPC Next.js Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing tRPC Next.js modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, `next.config.ts`, target `*.ts, *.tsx` files, and tRPC Next.js architectural gates (`superjsonAndZodErrorFormatter`, `authedProcedureMiddleware`, `tenantScopedZodProcedures`, `noUnvalidatedAnyProcedureInputHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/trpc-nextjs/scripts/check-trpc-nextjs.mjs --json
```

*(If this skill was loaded from `.cursor/skills/trpc-nextjs`, `.claude/skills/trpc-nextjs`, `.windsurf/skills/trpc-nextjs`, or `skills/trpc-nextjs`, replace `.agents/skills/trpc-nextjs` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`trpcNextjsPackagesReady`, `targetFilesFound`, `superjsonAndZodErrorFormatter`, `authedProcedureMiddleware`, `tenantScopedZodProcedures`, `noUnvalidatedAnyProcedureInputHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `trpcNextjsPackagesReady`, `targetFilesFound`, `superjsonAndZodErrorFormatter`, `authedProcedureMiddleware`, `tenantScopedZodProcedures`, or `noUnvalidatedAnyProcedureInputHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved tRPC Next.js manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/trpc-nextjs/scripts/check-trpc-nextjs.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect tRPC context creation, auth middleware, App Router `fetchRequestHandler` wiring, and `superjson` transformer parity before adding procedures.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/trpc-nextjs/scripts/check-trpc-nextjs.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

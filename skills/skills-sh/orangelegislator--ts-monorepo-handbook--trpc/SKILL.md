---
name: trpc
description: "Production tRPC v11 API engineering with end-to-end TypeScript inference, strict Zod input/output schemas, reusable authentication middleware, `superjson` serialization, and typed server-side caller testing."
license: MIT
metadata:
  category: "Full-Stack TypeScript Web"
  version: "2.4.0"
---

# tRPC

Production tRPC v11 API engineering with end-to-end TypeScript inference, strict Zod input/output schemas, reusable authentication middleware, `superjson` serialization, and typed server-side caller testing.

## When to Use

Apply this skill when working on tasks involving:

- Designing modular tRPC v11 routers with `initTRPC.context<T>()`, `superjson`, and structured Zod error formatting
- Enforcing tenant authorization and session narrowing via composable middleware throwing typed `TRPCError` codes
- Implementing cursor-paginated queries and validated mutations with explicit `.input()` and `.output()` schemas
- Writing fast in-process integration tests using `createCallerFactory` without HTTP server startup overhead

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-trpc.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/trpc/scripts/check-trpc.mjs --json || node .claude/skills/trpc/scripts/check-trpc.mjs --json || node .cursor/skills/trpc/scripts/check-trpc.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/trpc/scripts/check-trpc.mjs`, `.claude/skills/trpc/scripts/check-trpc.mjs`, or `.cursor/skills/trpc/scripts/check-trpc.mjs`.)*

## Architecture & Implementation Rules

### 1. Contract-Strict Procedures & Composable Auth Middleware
- Validate every procedure payload with `.input(z.object(...))` and constrain sensitive return shapes with `.output(...)` so internal database columns never leak across the wire.
- Build reusable middleware (`protectedProcedure`, `tenantAdminProcedure`) that narrows `ctx.session` to a non-null authenticated type and rejects unauthenticated calls with `TRPCError({ code: 'UNAUTHORIZED' })`.
- Configure `superjson` as the shared transformer and attach a sanitized `errorFormatter` that surfaces Zod validation details without exposing raw SQL or internal stack traces.

### 2. Modular Sub-Routers & In-Process `createCallerFactory` Testing
- Partition routers by domain aggregate (`workspaceRouter`, `billingRouter`) and merge them into a single root `appRouter` keeping procedure names verb-oriented and predictable.
- Verify authorization boundaries, input validation failures, and happy-path contracts directly in tests using `t.createCallerFactory(appRouter)` against isolated contexts.
- Map domain-level errors deterministically to canonical tRPC status codes (`BAD_REQUEST`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`) instead of letting raw exceptions bubble as `INTERNAL_SERVER_ERROR`.

### 3. Reference Pattern (`src/server/routers/workspace.ts`)

```typescript
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { z } from "zod";

export interface SessionUser {
  readonly userId: string;
  readonly orgId: string;
  readonly role: "member" | "admin";
}

export interface ProjectSummary {
  readonly id: string;
  readonly name: string;
  readonly updatedAt: Date;
}

export interface AppContext {
  readonly session: SessionUser | null;
  readonly projectRepo: {
    listByOrg(orgId: string, cursor: string | undefined, limit: number): Promise<readonly ProjectSummary[]>;
    create(orgId: string, name: string, actorId: string): Promise<ProjectSummary>;
  };
}

const t = initTRPC.context<AppContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodFieldErrors: error.cause instanceof z.ZodError ? error.cause.flatten().fieldErrors : null,
      },
    };
  },
});

const requireSession = t.middleware(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Active session required" });
  }
  return next({ ctx: { ...ctx, session: ctx.session } });
});

const protectedProcedure = t.procedure.use(requireSession);

const projectOutSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  updatedAt: z.date(),
});

export const workspaceRouter = t.router({
  listProjects: protectedProcedure
    .input(z.object({ cursor: z.string().optional(), limit: z.number().int().min(1).max(50).default(20) }))
    .output(z.array(projectOutSchema))
    .query(async ({ ctx, input }) => [...(await ctx.projectRepo.listByOrg(ctx.session.orgId, input.cursor, input.limit))]),

  createProject: protectedProcedure
    .input(z.object({ name: z.string().trim().min(2).max(80) }))
    .output(projectOutSchema)
    .mutation(({ ctx, input }) => ctx.projectRepo.create(ctx.session.orgId, input.name, ctx.session.userId)),
});

export const createWorkspaceCaller = t.createCallerFactory(workspaceRouter);
export type WorkspaceRouter = typeof workspaceRouter;
```

## tRPC Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing tRPC modules, use the bundled read-only workspace inspector to inspect `package.json`, `tsconfig.json`, target `*.ts` files, and tRPC architectural gates (`inputAndOutputZodSchemas`, `requireSessionMiddlewareAndFormattedZodErrors`, `createCallerFactoryAndExportedType`, `noPassthroughOutputSchemaLeakHygiene`) before modifying files:

```console
node .agents/skills/trpc/scripts/check-trpc.mjs --json
```

*(If loaded from `.cursor/skills/trpc` or `.claude/skills/trpc`, run the corresponding `scripts/check-trpc.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`trpcServerPackagesReady`, `targetFilesFound`, `inputAndOutputZodSchemas`, `requireSessionMiddlewareAndFormattedZodErrors`, `createCallerFactoryAndExportedType`, `noPassthroughOutputSchemaLeakHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `trpcServerPackagesReady`, `targetFilesFound`, `inputAndOutputZodSchemas`, `requireSessionMiddlewareAndFormattedZodErrors`, `createCallerFactoryAndExportedType`, or `noPassthroughOutputSchemaLeakHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved tRPC manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect tRPC context typing, auth middleware narrowing, Zod input/output schemas, and `AppRouter` type-only exports before adding procedures. Run `node .agents/skills/trpc/scripts/check-trpc.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/trpc/scripts/check-trpc.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

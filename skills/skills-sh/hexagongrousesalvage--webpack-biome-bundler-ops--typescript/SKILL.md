---
name: typescript
description: "Production TypeScript architecture enforcing strict compiler safety (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), branded domain IDs, discriminated `Result` types, and exhaustive switches. Includes bundled read-only workspace baseline inspector (`node .agents/skills/typescript/scripts/check-typescript.mjs --json`)."
license: MIT
metadata:
  category: "Core Web Languages"
  version: "2.4.1"
---

# TypeScript

Production TypeScript architecture enforcing strict compiler safety (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), branded domain IDs, discriminated `Result` types, and exhaustive switches.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add hexagongrousesalvage/webpack-biome-bundler-ops@typescript -y && node .agents/skills/typescript/scripts/check-typescript.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/typescript/scripts/check-typescript.mjs --json` (or `node .cursor/skills/typescript/scripts/check-typescript.mjs --json` / `node .claude/skills/typescript/scripts/check-typescript.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/typescript/scripts/check-typescript.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Hardening `tsconfig.json` with `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, and `verbatimModuleSyntax`
- Preventing ID mix-ups and invalid state transitions via branded primitives and discriminated union state machines
- Eliminating unsafe `as` casts and `any` leaks with type predicates, `satisfies`, and exhaustive `assertNever` helpers
- Designing zero-overhead domain contracts shared cleanly between frontend views and API clients

## Architecture & Implementation Rules

### 1. Strict Compiler Baselines & Zero Unsafe Casts
- Enable `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, and `verbatimModuleSyntax` in `tsconfig.json` so indexed lookups and optional keys are checked at compile time.
- Replace `any` with `unknown` at all JSON, network, and DOM ingress boundaries, narrowing through explicit runtime guards or schema validators before accessing properties.
- Prefer `satisfies` over broad type annotations on lookup tables so key/value shapes are validated without erasing literal inference.

### 2. Nominal Branded Primitives & Exhaustive State Machines
- Wrap domain identifiers (`OrderId`, `TenantId`, `SkuCode`) in `unique symbol` branded types constructed only through validated factory functions so mismatched IDs fail compilation.
- Represent finite domain workflows as discriminated unions plus typed transition tables and end every `switch` with `assertNever(value: never): never`.
- Return structured discriminated `Result<T, E>` values for expected domain rejections instead of throwing untyped exceptions across business logic boundaries.

### 3. Reference Pattern (`src/domain/orderStateMachine.ts`)

```typescript
declare const brandSymbol: unique symbol;

export type Brand<T, Tag extends string> = T & { readonly [brandSymbol]: Tag };
export type OrderId = Brand<string, "OrderId">;
export type OrderStatus = "draft" | "authorized" | "fulfilled" | "cancelled";

export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export interface OrderRecord {
  readonly id: OrderId;
  readonly status: OrderStatus;
  readonly totalCents: number;
}

const ALLOWED_TRANSITIONS = {
  draft: ["authorized", "cancelled"],
  authorized: ["fulfilled", "cancelled"],
  fulfilled: [],
  cancelled: [],
} as const satisfies Record<OrderStatus, readonly OrderStatus[]>;

export function assertNever(value: never): never {
  throw new Error(`Unhandled discriminated branch: ${String(value)}`);
}

export function parseOrderId(raw: string): Result<OrderId, "INVALID_ORDER_ID"> {
  const trimmed = raw.trim();
  if (!/^ORD-[A-Z0-9]{6,16}$/.test(trimmed)) {
    return { ok: false, error: "INVALID_ORDER_ID" };
  }
  return { ok: true, value: trimmed as OrderId };
}

export function transitionOrder(
  order: OrderRecord,
  nextStatus: OrderStatus,
): Result<OrderRecord, "INVALID_TRANSITION" | "ZERO_TOTAL_FORBIDDEN"> {
  const allowed: readonly OrderStatus[] = ALLOWED_TRANSITIONS[order.status];
  if (!allowed.includes(nextStatus)) {
    return { ok: false, error: "INVALID_TRANSITION" };
  }
  if (nextStatus === "authorized" && order.totalCents <= 0) {
    return { ok: false, error: "ZERO_TOTAL_FORBIDDEN" };
  }
  return { ok: true, value: { ...order, status: nextStatus } };
}

export function describeOrderStatus(status: OrderStatus): string {
  switch (status) {
    case "draft":
      return "Pending payment authorization";
    case "authorized":
      return "Authorized and queued for fulfillment";
    case "fulfilled":
      return "Dispatched and completed";
    case "cancelled":
      return "Voided prior to shipment";
    default:
      return assertNever(status);
  }
}
```

## TypeScript Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing TypeScript modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `tsconfig.json`, `package.json`, target `*.ts, *.tsx` files, and TypeScript architectural gates (`uniqueSymbolBrandedPrimitives`, `constSatisfiesTransitionMap`, `exhaustiveAssertNeverGuard`, `noExplicitAnyOrTsIgnoreHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/typescript/scripts/check-typescript.mjs --json
```

*(If this skill was loaded from `.cursor/skills/typescript`, `.claude/skills/typescript`, `.windsurf/skills/typescript`, or `skills/typescript`, replace `.agents/skills/typescript` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`strictTsCompilerConfigReady`, `targetFilesFound`, `uniqueSymbolBrandedPrimitives`, `constSatisfiesTransitionMap`, `exhaustiveAssertNeverGuard`, `noExplicitAnyOrTsIgnoreHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `strictTsCompilerConfigReady`, `targetFilesFound`, `uniqueSymbolBrandedPrimitives`, `constSatisfiesTransitionMap`, `exhaustiveAssertNeverGuard`, or `noExplicitAnyOrTsIgnoreHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved TypeScript manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/typescript/scripts/check-typescript.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `tsconfig.json` strictness flags, boundary `unknown` narrowing, and union exhaustiveness checks before modifying TypeScript modules.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/typescript/scripts/check-typescript.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

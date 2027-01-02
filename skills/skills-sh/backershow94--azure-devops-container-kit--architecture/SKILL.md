---
name: architecture
description: "Production software architecture patterns enforcing acyclic module boundaries, framework-independent domain cores, explicit ports/adapters, typed `Result` failure paths, and transactional outbox reliability. Includes bundled read-only workspace baseline inspector (`node .agents/skills/architecture/scripts/check-architecture.mjs --json`)."
license: MIT
metadata:
  category: "Software Architecture & Quality"
  version: "2.4.1"
---

# Architecture

Production software architecture patterns enforcing acyclic module boundaries, framework-independent domain cores, explicit ports/adapters, typed `Result` failure paths, and transactional outbox reliability.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add BackerShow94/azure-devops-container-kit@architecture -y && node .agents/skills/architecture/scripts/check-architecture.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/architecture/scripts/check-architecture.mjs --json` (or `node .cursor/skills/architecture/scripts/check-architecture.mjs --json` / `node .claude/skills/architecture/scripts/check-architecture.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/architecture/scripts/check-architecture.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing modular monoliths or bounded-context services using Hexagonal (Ports & Adapters) architecture
- Enforcing acyclic dependency direction so business logic never imports HTTP frameworks, ORMs, or SDK clients directly
- Modeling idempotent write workflows with explicit typed error unions and atomic transactional outbox publishing
- Authoring Architecture Decision Records (ADRs) with quantified latency, consistency, and failure-domain tradeoffs

## Architecture & Implementation Rules

### 1. Acyclic Module Boundaries & Framework-Free Domain Cores
- Point all source-code dependencies strictly inward: HTTP/gRPC transports, database repositories, and third-party SDK adapters depend on domain ports, never the reverse.
- Represent domain invariants, money/identifier value objects, and expected business failures as explicit discriminated unions (`Result<T, DomainError>`) rather than throwing untyped exceptions across layer boundaries.
- Enforce module boundary rules automatically in CI (dependency cruiser, import linter, or Go internal packages) so cross-context table joins and cyclic imports fail the build immediately.

### 2. Atomic Consistency, Idempotency & Failure-Domain Isolation
- Pair state mutations and downstream domain events inside a single database transaction via the Transactional Outbox pattern instead of dual-writing to a database and message broker.
- Require caller-supplied `idempotencyKey` tokens on every state-mutating command with deterministic payload-hash verification so retries return the original outcome without duplicate side effects.
- Isolate external dependencies behind bounded timeouts, bulkheads, and explicit retry classification (retrying only transient transport faults, never domain validation rejections).

### 3. Reference Pattern (`src/architecture/hexagonalBillingPort.ts`)

```typescript
export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export type ChargeFailure =
  | { readonly kind: 'INVALID_AMOUNT'; readonly amountCents: number }
  | { readonly kind: 'IDEMPOTENCY_CONFLICT'; readonly key: string }
  | { readonly kind: 'ACCOUNT_FROZEN'; readonly accountId: string }
  | { readonly kind: 'INSUFFICIENT_FUNDS'; readonly availableCents: number; readonly requestedCents: number };

export interface LedgerAccount {
  readonly accountId: string;
  readonly frozen: boolean;
  readonly balanceCents: number;
  readonly version: number;
}

export interface OutboxEvent {
  readonly eventId: string;
  readonly topic: 'billing.charge.posted';
  readonly aggregateId: string;
  readonly occurredAtIso: string;
  readonly payloadJson: string;
}

export interface ChargeReceipt {
  readonly chargeId: string;
  readonly accountId: string;
  readonly amountCents: number;
  readonly resultingBalanceCents: number;
}

export interface BillingUnitOfWork {
  findReceiptByIdempotencyKey(key: string): Promise<{ payloadHash: string; receipt: ChargeReceipt } | null>;
  loadAccountForUpdate(accountId: string): Promise<LedgerAccount | null>;
  saveAccountAndOutbox(
    updated: LedgerAccount,
    idempotencyRecord: { key: string; payloadHash: string; receipt: ChargeReceipt },
    outboxEvent: OutboxEvent,
  ): Promise<void>;
}

export interface BillingClock {
  nowIso(): string;
  nextId(prefix: string): string;
}

export interface PostChargeCommand {
  readonly idempotencyKey: string;
  readonly payloadHash: string;
  readonly accountId: string;
  readonly amountCents: number;
}

export class PostAccountChargeUseCase {
  constructor(
    private readonly runInTransaction: <T>(fn: (uow: BillingUnitOfWork) => Promise<T>) => Promise<T>,
    private readonly clock: BillingClock,
  ) {}

  async execute(cmd: PostChargeCommand): Promise<Result<ChargeReceipt, ChargeFailure>> {
    if (!Number.isSafeInteger(cmd.amountCents) || cmd.amountCents <= 0) {
      return { ok: false, error: { kind: 'INVALID_AMOUNT', amountCents: cmd.amountCents } };
    }

    return this.runInTransaction(async (uow) => {
      const existing = await uow.findReceiptByIdempotencyKey(cmd.idempotencyKey);
      if (existing) {
        if (existing.payloadHash !== cmd.payloadHash) {
          return { ok: false, error: { kind: 'IDEMPOTENCY_CONFLICT', key: cmd.idempotencyKey } };
        }
        return { ok: true, value: existing.receipt };
      }

      const account = await uow.loadAccountForUpdate(cmd.accountId);
      if (!account || account.frozen) {
        return { ok: false, error: { kind: 'ACCOUNT_FROZEN', accountId: cmd.accountId } };
      }

      if (account.balanceCents < cmd.amountCents) {
        return {
          ok: false,
          error: {
            kind: 'INSUFFICIENT_FUNDS',
            availableCents: account.balanceCents,
            requestedCents: cmd.amountCents,
          },
        };
      }

      const updated: LedgerAccount = {
        ...account,
        balanceCents: account.balanceCents - cmd.amountCents,
        version: account.version + 1,
      };
      const receipt: ChargeReceipt = {
        chargeId: this.clock.nextId('chg'),
        accountId: account.accountId,
        amountCents: cmd.amountCents,
        resultingBalanceCents: updated.balanceCents,
      };
      const outboxEvent: OutboxEvent = {
        eventId: this.clock.nextId('evt'),
        topic: 'billing.charge.posted',
        aggregateId: account.accountId,
        occurredAtIso: this.clock.nowIso(),
        payloadJson: JSON.stringify(receipt),
      };

      await uow.saveAccountAndOutbox(
        updated,
        { key: cmd.idempotencyKey, payloadHash: cmd.payloadHash, receipt },
        outboxEvent,
      );

      return { ok: true, value: receipt };
    });
  }
}
```

## Architecture Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Architecture modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts` files, and Architecture architectural gates (`typedResultAndFailureUnion`, `portInterfacesAndInjectedClock`, `atomicOutboxAndIdempotencyHashCheck`, `noFrameworkOrDriverImportInDomainCoreHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/architecture/scripts/check-architecture.mjs --json
```

*(If this skill was loaded from `.cursor/skills/architecture`, `.claude/skills/architecture`, `.windsurf/skills/architecture`, or `skills/architecture`, replace `.agents/skills/architecture` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`hexagonalTsConfigReady`, `targetFilesFound`, `typedResultAndFailureUnion`, `portInterfacesAndInjectedClock`, `atomicOutboxAndIdempotencyHashCheck`, `noFrameworkOrDriverImportInDomainCoreHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `hexagonalTsConfigReady`, `targetFilesFound`, `typedResultAndFailureUnion`, `portInterfacesAndInjectedClock`, `atomicOutboxAndIdempotencyHashCheck`, or `noFrameworkOrDriverImportInDomainCoreHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Architecture manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/architecture/scripts/check-architecture.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect existing module dependency graphs, domain port interfaces, transaction boundaries, and ADRs before introducing cross-cutting changes.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/architecture/scripts/check-architecture.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

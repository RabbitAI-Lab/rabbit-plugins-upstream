---
name: ai
description: "Production AI engineering architecture covering provider-agnostic model routing, sliding-window circuit breakers, per-tenant tokens and spend budgets, deterministic fallback tiers, and latency telemetry. Includes bundled read-only workspace baseline inspector (`node .agents/skills/ai/scripts/check-ai.mjs --json`)."
license: MIT
metadata:
  category: "AI Engineering Core"
  version: "2.4.1"
---

# AI

Production AI engineering architecture covering provider-agnostic model routing, sliding-window circuit breakers, per-tenant tokens and spend budgets, deterministic fallback tiers, and latency telemetry.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add shieldpikemanclamp/vllm-langgraph-agent-mesh@ai -y && node .agents/skills/ai/scripts/check-ai.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/ai/scripts/check-ai.mjs --json` (or `node .cursor/skills/ai/scripts/check-ai.mjs --json` / `node .claude/skills/ai/scripts/check-ai.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/ai/scripts/check-ai.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building a provider-agnostic AI gateway that decouples application logic from single-vendor LLM outages
- Implementing tiered model routing (fast/cheap classifier tier vs frontier reasoning tier) with strict SLA timeouts
- Enforcing per-tenant tokens/cost rate budgets and circuit breakers to prevent runaway inference bills
- Instrumenting end-to-end AI pipelines with cache hit rates, fallback counters, and structured cost attribution

## Architecture & Implementation Rules

### 1. Tiered Provider Routing, Sliding-Window Circuit Breakers & Bounded Failover
- Abstract inference calls behind a narrow typed `ModelProvider` contract carrying explicit `tier`, `maxOutputTokens`, and `AbortSignal` deadline budgets so upstream services never couple to vendor SDK quirks.
- Track consecutive failures and error ratios per provider inside a sliding-window circuit breaker (`closed` -> `open` -> `half-open`) so degraded endpoints fail over immediately instead of piling up queued sockets.
- Restrict automatic retries strictly to idempotent transient errors (`429`, `502`, `503`, `504`, network reset) using bounded jittered backoff; never retry `400` schema errors or policy rejections.

### 2. Per-Tenant Cost Budgets, Prompt Versioning & Deterministic Evaluation Gates
- Enforce hard per-tenant daily/hourly spend ceilings (`maxMicroDollars`) before dispatching requests, rejecting over-budget calls fail-closed with `429` + `Retry-After` rather than letting loops drain credits.
- Version every system prompt template and model configuration tuple in source control alongside golden regression inputs so prompt changes ship through normal PR review and automated eval checks.
- Record per-call provider ID, model tier, prompt version, input/output tokens, estimated cost in micro-dollars, and wall-clock latency as structured telemetry events.

### 3. Reference Pattern (`src/ai/modelGateway.ts`)

```typescript
import { createHash } from 'node:crypto';

export type ModelTier = 'fast' | 'reasoning';
export interface InferenceRequest {
  readonly tenantId: string;
  readonly tier: ModelTier;
  readonly promptVersion: string;
  readonly input: string;
  readonly maxOutputTokens: number;
  readonly timeoutMs?: number;
}
export interface ProviderOutput {
  readonly text: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costMicroDollars: number;
}
export interface ModelProvider {
  readonly id: string;
  readonly tier: ModelTier;
  invoke(req: InferenceRequest, signal: AbortSignal): Promise<ProviderOutput>;
}
export class BudgetExceededError extends Error {
  constructor(tenantId: string, remainingMicroDollars: number) {
    super(`Tenant '${tenantId}' budget exhausted (remaining=${remainingMicroDollars}uUSD)`);
    this.name = 'BudgetExceededError';
  }
}

export class ResilientAiGateway {
  private readonly breakers = new Map<string, { failures: number; openedUntilMs: number }>();
  private readonly spendByTenant = new Map<string, number>();
  private readonly responseCache = new Map<string, ProviderOutput>();
  constructor(
    private readonly providers: readonly ModelProvider[],
    private readonly config: { readonly failureThreshold: number; readonly cooldownMs: number; readonly tenantBudgetMicroDollars: number },
  ) {}
  private isCircuitOpen(providerId: string, nowMs: number): boolean {
    return (this.breakers.get(providerId)?.openedUntilMs ?? 0) > nowMs;
  }
  async execute(req: InferenceRequest): Promise<ProviderOutput & { providerId: string; cached: boolean }> {
    const spent = this.spendByTenant.get(req.tenantId) ?? 0;
    const remaining = this.config.tenantBudgetMicroDollars - spent;
    if (remaining <= 0) throw new BudgetExceededError(req.tenantId, remaining);
    const key = createHash('sha256').update(`${req.tier}\0${req.promptVersion}\0${req.maxOutputTokens}\0${req.input}`).digest('hex');
    const cached = this.responseCache.get(key);
    if (cached) return { ...cached, providerId: 'cache', cached: true };
    const candidates = this.providers.filter((p) => p.tier === req.tier);
    if (candidates.length === 0) throw new Error(`No model providers configured for tier '${req.tier}'`);
    let lastError: unknown = null;
    for (const provider of candidates) {
      if (this.isCircuitOpen(provider.id, Date.now())) continue;
      try {
        const result = await provider.invoke(req, AbortSignal.timeout(req.timeoutMs ?? 15_000));
        this.breakers.set(provider.id, { failures: 0, openedUntilMs: 0 });
        this.spendByTenant.set(req.tenantId, spent + result.costMicroDollars);
        if (this.responseCache.size < 2048) this.responseCache.set(key, result);
        return { ...result, providerId: provider.id, cached: false };
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (status === 400 || status === 401 || status === 422) throw err;
        lastError = err;
        const failures = (this.breakers.get(provider.id)?.failures ?? 0) + 1;
        this.breakers.set(provider.id, { failures, openedUntilMs: failures >= this.config.failureThreshold ? Date.now() + this.config.cooldownMs : 0 });
      }
    }
    throw new Error(`All providers failed or tripped circuit breaker for tier '${req.tier}': ${String(lastError)}`);
  }
}
```

## AI Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing AI modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and AI architectural gates (`tenantBudgetMicroDollarGuard`, `circuitBreakerStateAndCooldown`, `versionedSha256CacheAndAbortTimeout`, `noUnboundedResponseCacheGrowthHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/ai/scripts/check-ai.mjs --json
```

*(If this skill was loaded from `.cursor/skills/ai`, `.claude/skills/ai`, `.windsurf/skills/ai`, or `skills/ai`, replace `.agents/skills/ai` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`aiGatewayConfigReady`, `targetFilesFound`, `tenantBudgetMicroDollarGuard`, `circuitBreakerStateAndCooldown`, `versionedSha256CacheAndAbortTimeout`, `noUnboundedResponseCacheGrowthHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `aiGatewayConfigReady`, `targetFilesFound`, `tenantBudgetMicroDollarGuard`, `circuitBreakerStateAndCooldown`, `versionedSha256CacheAndAbortTimeout`, or `noUnboundedResponseCacheGrowthHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved AI manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/ai/scripts/check-ai.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect provider routing tables, circuit-breaker thresholds, tenant budget ledgers, and prompt version manifests before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/ai/scripts/check-ai.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

---
name: openai
description: "Production OpenAI API architecture using the official Responses API, strict JSON Schema / Zod Structured Outputs, refusal detection, data-minimization flags (`store: false`), and request-ID telemetry. Includes bundled read-only workspace baseline inspector (`node .agents/skills/openai/scripts/check-openai.mjs --json`)."
license: MIT
metadata:
  category: "Frontier Model Providers"
  version: "2.4.4"
---

# OpenAI

Production OpenAI API architecture using the official Responses API, strict JSON Schema / Zod Structured Outputs, refusal detection, data-minimization flags (`store: false`), and request-ID telemetry.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-openai.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/openai/scripts/check-openai.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/openai/scripts/check-openai.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/openai`, `~/.claude/skills/openai`, `.cursor/skills/openai/scripts/check-openai.mjs`, or `.claude/skills/openai/scripts/check-openai.mjs`, execute `node "<skill-folder-path>/scripts/check-openai.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/openai/scripts/check-openai.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building or migrating production services onto the OpenAI Responses API (`client.responses.parse` / `.create`)
- Enforcing zero-drift JSON extraction with `zodTextFormat` and `strict: true` Structured Outputs
- Handling OpenAI model refusals, `incomplete_details` truncation, and `x-request-id` correlation cleanly
- Configuring explicit `max_output_tokens`, `store: false` privacy defaults, and bounded retry/timeout budgets

## Architecture & Implementation Rules

### 1. OpenAI Responses API, Strict Structured Outputs & Refusal Handling
- Use `client.responses.parse(...)` with `zodTextFormat(Schema, 'name')` (which compiles to strict JSON Schema with `additionalProperties: false` and all properties required) instead of fragile prompt-only JSON parsing or deprecated Assistants threads.
- Inspect `response.status` (`completed` vs `incomplete` with `incomplete_details.reason`) and explicit item `refusal` fields before reading `response.output_parsed` so partial or declined completions never raise opaque cast errors.
- Pin dated model snapshots (e.g., `gpt-4.1-mini-2025-04-14`) and set explicit `max_output_tokens` on every request so behavior stays reproducible across deployments.

### 2. Timeout Budgets, Bounded Retries & Server-Side Credential Isolation
- Configure explicit per-request `AbortSignal.timeout(ms)` and conservative SDK `maxRetries: 2` so upstream 429/503 spikes degrade gracefully without cascading thread exhaustion.
- Use the Batch API for non-interactive bulk classification or embeddings jobs rather than hammering synchronous online RPM/TPM pools.
- Load `OPENAI_API_KEY` strictly from server-side secrets management; never ship OpenAI keys to browser clients or commit `.env` values to version control.

### 3. Reference Pattern (`src/ai/openaiResponsesClient.ts`)

```typescript
import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const SupportTicketTriageSchema = z.object({
  queue: z.enum(['billing', 'auth', 'infrastructure', 'product']),
  priority: z.enum(['p1', 'p2', 'p3']),
  needsHumanEscalation: z.boolean(),
  conciseSummary: z.string(),
});

export type SupportTicketTriage = z.infer<typeof SupportTicketTriageSchema>;

export type TriageOutcome =
  | {
      readonly kind: 'ok';
      readonly data: SupportTicketTriage;
      readonly requestId: string | null;
      readonly cachedInputTokens: number;
      readonly totalTokens: number;
    }
  | {
      readonly kind: 'refused';
      readonly reason: string;
      readonly requestId: string | null;
    };

export class OpenAiTriageService {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(options: { readonly apiKey: string; readonly model?: string }) {
    if (!options.apiKey.trim()) {
      throw new Error('Missing OpenAI API key');
    }
    this.client = new OpenAI({
      apiKey: options.apiKey,
      maxRetries: 2,
      timeout: 20_000,
    });
    this.model = options.model ?? 'gpt-4.1-mini-2025-04-14';
  }

  async triageTicket(ticketBody: string, timeoutMs = 15_000): Promise<TriageOutcome> {
    const trimmed = ticketBody.trim();
    if (!trimmed || trimmed.length > 16_000) {
      throw new Error('Ticket body must be 1..16000 characters');
    }

    const response = await this.client.responses.parse(
      {
        model: this.model,
        store: false,
        max_output_tokens: 512,
        instructions:
          'Classify the support ticket strictly from the supplied text into queue, priority, escalation flag, and a one-sentence summary.',
        input: [{ role: 'user', content: trimmed }],
        text: {
          format: zodTextFormat(SupportTicketTriageSchema, 'support_ticket_triage'),
        },
      },
      { signal: AbortSignal.timeout(timeoutMs) },
    );

    const requestId = response._request_id ?? null;

    if (response.status === 'incomplete') {
      const reason = response.incomplete_details?.reason ?? 'unknown';
      throw new Error(`OpenAI response incomplete (reason=${reason}, requestId=${requestId})`);
    }

    for (const item of response.output ?? []) {
      if (item.type === 'message') {
        for (const part of item.content) {
          if (part.type === 'refusal') {
            return { kind: 'refused', reason: part.refusal, requestId };
          }
        }
      }
    }

    if (!response.output_parsed) {
      throw new Error(`Structured output missing (requestId=${requestId})`);
    }

    return {
      kind: 'ok',
      data: response.output_parsed,
      requestId,
      cachedInputTokens: response.usage?.input_tokens_details?.cached_tokens ?? 0,
      totalTokens: response.usage?.total_tokens ?? 0,
    };
  }
}
```

## OpenAI Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing OpenAI modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and OpenAI architectural gates (`responsesParseWithZodTextFormat`, `incompleteAndRefusalStateHandling`, `boundedRetriesAndAbortTimeout`, `noBrowserOpenAiFlagHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/openai/scripts/check-openai.mjs --json
```

*(If this skill was loaded from `.cursor/skills/openai`, `.claude/skills/openai`, `.windsurf/skills/openai`, or `skills/openai`, replace `.agents/skills/openai` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`openaiResponsesSdkReady`, `targetFilesFound`, `responsesParseWithZodTextFormat`, `incompleteAndRefusalStateHandling`, `boundedRetriesAndAbortTimeout`, `noBrowserOpenAiFlagHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `openaiResponsesSdkReady`, `targetFilesFound`, `responsesParseWithZodTextFormat`, `incompleteAndRefusalStateHandling`, `boundedRetriesAndAbortTimeout`, or `noBrowserOpenAiFlagHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved OpenAI manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/openai/scripts/check-openai.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect OpenAI SDK initialization, Responses API `zodTextFormat` schemas, `store: false` policy, and refusal/incomplete handling before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/openai/scripts/check-openai.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

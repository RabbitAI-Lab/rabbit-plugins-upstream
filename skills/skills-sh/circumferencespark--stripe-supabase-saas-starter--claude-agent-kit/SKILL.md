---
name: claude-agent-kit
description: "Production Claude agent engineering kit implementing bounded `tool_use`/`tool_result` execution loops, ephemeral prompt caching, strict tool allowlists, and token/iteration circuit breakers. Includes bundled read-only workspace baseline inspector (`node .agents/skills/claude-agent-kit/scripts/check-claude-agent-kit.mjs --json`)."
license: MIT
metadata:
  category: "AI Agents & Tool Use"
  version: "2.4.1"
---

# Claude Agent Kit

Production Claude agent engineering kit implementing bounded `tool_use`/`tool_result` execution loops, ephemeral prompt caching, strict tool allowlists, and token/iteration circuit breakers.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add CircumferenceSpark/stripe-supabase-saas-starter@claude-agent-kit -y && node .agents/skills/claude-agent-kit/scripts/check-claude-agent-kit.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/claude-agent-kit/scripts/check-claude-agent-kit.mjs --json` (or `node .cursor/skills/claude-agent-kit/scripts/check-claude-agent-kit.mjs --json` / `node .claude/skills/claude-agent-kit/scripts/check-claude-agent-kit.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/claude-agent-kit/scripts/check-claude-agent-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Implementing autonomous multi-turn Claude agent loops with typed `tool_use` dispatch and `tool_result` correlation
- Reducing input token latency and cost using `cache_control: { type: 'ephemeral' }` on system prompts and tool schemas
- Enforcing hard `maxTurns`, cumulative token budgets, and per-tool timeouts to stop runaway agent loops
- Gating destructive tool calls behind explicit allowlists and structured error returns (`is_error: true`)

## Architecture & Implementation Rules

### 1. Bounded Tool-Use Loop, Strict Allowlists & Correlated Results
- Cap every agent invocation with explicit `maxTurns`, cumulative `maxTotalTokens`, and an `AbortSignal` deadline so malformed tool loops fail closed instead of burning unbounded API credits.
- Resolve every `tool_use` block exclusively through a frozen tool registry map, returning `{ type: 'tool_result', tool_use_id, is_error: true, content }` for unknown names or schema rejections instead of throwing mid-turn.
- Return every `tool_result` block in the immediately following `user` message matching the exact `tool_use.id` order expected by the Anthropic Messages API contract.

### 2. Prompt Cache Anchoring, Structured Errors & Observability
- Mark static system instructions and the final entry of the tool definition array with `cache_control: { type: 'ephemeral' }` to maximize cache-read hit rates across multi-step tool turns.
- Pin explicit dated Anthropic model identifiers and `max_tokens` per workload profile rather than relying on moving aliases in production.
- Record per-turn `input_tokens`, `output_tokens`, `cache_read_input_tokens`, `stop_reason`, and tool latency for deterministic cost attribution and regression alerts.

### 3. Reference Pattern (`src/agents/claudeToolLoop.ts`)

```typescript
import Anthropic from "@anthropic-ai/sdk";

export interface AgentTool {
  readonly definition: Anthropic.Tool;
  readonly execute: (input: Record<string, unknown>, signal: AbortSignal) => Promise<string>;
}

export interface AgentRunOptions {
  readonly client: Anthropic;
  readonly model: string;
  readonly systemPrompt: string;
  readonly userGoal: string;
  readonly tools: ReadonlyMap<string, AgentTool>;
  readonly maxTurns: number;
  readonly maxTotalTokens: number;
  readonly signal: AbortSignal;
}

const MAX_TOOL_OUTPUT_CHARS = 12_000;

export async function runClaudeAgentLoop(opts: AgentRunOptions) {
  const toolDefs = Array.from(opts.tools.values(), (t) => t.definition);
  const cachedTools = toolDefs.map((def, idx) =>
    idx === toolDefs.length - 1 ? { ...def, cache_control: { type: "ephemeral" as const } } : def,
  );
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: opts.userGoal }];
  let totalTokens = 0;

  for (let turn = 1; turn <= opts.maxTurns; turn += 1) {
    if (opts.signal.aborted) throw new Error("Agent loop aborted by caller signal");
    const response = await opts.client.messages.create(
      {
        model: opts.model, max_tokens: 2048, tools: cachedTools, messages,
        system: [{ type: "text", text: opts.systemPrompt, cache_control: { type: "ephemeral" } }],
      },
      { signal: opts.signal },
    );
    totalTokens += response.usage.input_tokens + response.usage.output_tokens;
    if (totalTokens > opts.maxTotalTokens) throw new Error(`Token budget exceeded: ${totalTokens}`);
    messages.push({ role: "assistant", content: response.content });

    const calls = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    if (response.stop_reason !== "tool_use" || calls.length === 0) {
      const finalText = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text).join("\n");
      return { finalText, turnsUsed: turn, totalTokens };
    }
    const results: Anthropic.ToolResultBlockParam[] = await Promise.all(
      calls.map(async (call) => {
        const handler = opts.tools.get(call.name);
        if (!handler) return { type: "tool_result", tool_use_id: call.id, is_error: true, content: `Unknown tool: ${call.name}` };
        try {
          const out = await handler.execute((call.input ?? {}) as Record<string, unknown>, opts.signal);
          return { type: "tool_result", tool_use_id: call.id, content: out.slice(0, MAX_TOOL_OUTPUT_CHARS) };
        } catch (err) {
          return { type: "tool_result", tool_use_id: call.id, is_error: true, content: err instanceof Error ? err.message : "Tool execution failed" };
        }
      }),
    );
    messages.push({ role: "user", content: results });
  }
  throw new Error(`Exceeded maxTurns (${opts.maxTurns}) without terminal response`);
}
```

## Claude Agent Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Claude Agent Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Claude Agent Kit architectural gates (`ephemeralCacheControlOnToolsAndSystem`, `boundedTurnsTotalTokensAndAbortSignal`, `readonlyMapToolRegistryAndBoundedToolResult`, `noUnboundedWhileTrueClaudeToolLoopHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/claude-agent-kit/scripts/check-claude-agent-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/claude-agent-kit`, `.claude/skills/claude-agent-kit`, `.windsurf/skills/claude-agent-kit`, or `skills/claude-agent-kit`, replace `.agents/skills/claude-agent-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`claudeAgentKitSdkReady`, `targetFilesFound`, `ephemeralCacheControlOnToolsAndSystem`, `boundedTurnsTotalTokensAndAbortSignal`, `readonlyMapToolRegistryAndBoundedToolResult`, `noUnboundedWhileTrueClaudeToolLoopHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `claudeAgentKitSdkReady`, `targetFilesFound`, `ephemeralCacheControlOnToolsAndSystem`, `boundedTurnsTotalTokensAndAbortSignal`, `readonlyMapToolRegistryAndBoundedToolResult`, or `noUnboundedWhileTrueClaudeToolLoopHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Claude Agent Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/claude-agent-kit/scripts/check-claude-agent-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect tool schemas, `maxTurns`/`maxTotalTokens` circuit breakers, and `cache_control` breakpoint placement before wiring Claude agent workflows.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/claude-agent-kit/scripts/check-claude-agent-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

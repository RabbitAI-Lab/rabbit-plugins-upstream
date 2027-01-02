---
name: claude
description: "Production Claude Python architecture covering extended thinking budget configuration, preserving signed thinking blocks across tool turns, bounded tool loops, and typed usage telemetry. Includes bundled read-only workspace baseline inspector (`node .agents/skills/claude/scripts/check-claude.mjs --json`)."
license: MIT
metadata:
  category: "Frontier Model Providers"
  version: "2.4.4"
---

# Claude

Production Claude Python architecture covering extended thinking budget configuration, preserving signed thinking blocks across tool turns, bounded tool loops, and typed usage telemetry.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-claude.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/claude/scripts/check-claude.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/claude/scripts/check-claude.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/claude`, `~/.claude/skills/claude`, `.cursor/skills/claude/scripts/check-claude.mjs`, or `.claude/skills/claude/scripts/check-claude.mjs`, execute `node "<skill-folder-path>/scripts/check-claude.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/claude/scripts/check-claude.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Enabling Claude extended thinking (`budget_tokens`) safely alongside tool use in Python services
- Preserving raw assistant `thinking` and `redacted_thinking` signature blocks across multi-turn tool calls
- Building bounded, deterministic Claude tool-calling agents with strict JSON schema validation and step ceilings
- Accounting for thinking, input, cache, and output tokens across long-running Claude Python workflows

## Architecture & Implementation Rules

### 1. Extended Thinking Budgets & Exact Thinking-Block Preservation
- Ensure `max_tokens` strictly exceeds `thinking.budget_tokens` (leaving sufficient room for final text or tool JSON) and omit incompatible sampling overrides like `temperature` when extended thinking is active.
- Echo assistant `thinking` and `redacted_thinking` content blocks back verbatim with their original `signature` fields during tool-use continuations so Claude's reasoning chain remains cryptographically valid.
- Isolate reasoning traces from end-user API payloads unless explicitly requested, logging only tokens consumed and high-level trace IDs in standard operational logs.

### 2. Bounded Tool Execution Loops & Strict Tool-Result Contracts
- Cap every multi-turn tool loop with a hard `max_turns` ceiling and return structured `tool_result` blocks (setting `is_error=True` on recoverable tool failures) instead of crashing the entire session.
- Validate every `tool_use.input` dictionary against expected parameter types and bounds before dispatching Python tool handlers, rejecting unknown tool names cleanly.
- Truncate oversized tool output strings to a fixed character budget before appending them to `messages` so verbose command logs never exhaust Claude's context window.

### 3. Reference Pattern (`src/ai/claude_tool_runner.py`)

```python3
from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Callable

import anthropic

MAX_TOOL_OUTPUT_CHARS = 12_000


@dataclass
class UsageLedger:
    input_tokens: int = 0
    output_tokens: int = 0
    turns: int = 0

    def record(self, usage: Any) -> None:
        self.input_tokens += int(getattr(usage, "input_tokens", 0))
        self.output_tokens += int(getattr(usage, "output_tokens", 0))
        self.turns += 1


@dataclass(frozen=True)
class ClaudeRunResult:
    final_text: str
    stop_reason: str
    usage: UsageLedger
    tool_calls: tuple[str, ...] = field(default_factory=tuple)


ToolHandler = Callable[[dict[str, Any]], str]


def _serialize_assistant_blocks(content: list[Any]) -> list[dict[str, Any]]:
    '''Preserve thinking/redacted_thinking signatures and tool_use blocks verbatim across turns.'''
    serialized: list[dict[str, Any]] = []
    for block in content:
        block_type = getattr(block, "type", None)
        if block_type == "thinking":
            serialized.append(
                {
                    "type": "thinking",
                    "thinking": block.thinking,
                    "signature": block.signature,
                }
            )
        elif block_type == "redacted_thinking":
            serialized.append({"type": "redacted_thinking", "data": block.data})
        elif block_type == "tool_use":
            serialized.append(
                {
                    "type": "tool_use",
                    "id": block.id,
                    "name": block.name,
                    "input": dict(block.input),
                }
            )
        elif block_type == "text":
            serialized.append({"type": "text", "text": block.text})
    return serialized


def run_claude_thinking_loop(
    client: anthropic.Anthropic,
    *,
    model: str,
    system_prompt: str,
    user_prompt: str,
    tools: list[dict[str, Any]],
    handlers: dict[str, ToolHandler],
    thinking_budget_tokens: int = 2048,
    max_tokens: int = 4096,
    max_turns: int = 6,
) -> ClaudeRunResult:
    if max_tokens <= thinking_budget_tokens:
        raise ValueError("max_tokens must strictly exceed thinking_budget_tokens")

    messages: list[dict[str, Any]] = [{"role": "user", "content": user_prompt}]
    ledger = UsageLedger()
    invoked_tools: list[str] = []

    for _ in range(max_turns):
        with client.messages.stream(
            model=model,
            system=system_prompt,
            max_tokens=max_tokens,
            thinking={"type": "enabled", "budget_tokens": thinking_budget_tokens},
            tools=tools,
            messages=messages,
        ) as stream:
            response = stream.get_final_message()

        ledger.record(response.usage)

        if response.stop_reason != "tool_use":
            text_chunks = [b.text for b in response.content if getattr(b, "type", None) == "text"]
            return ClaudeRunResult(
                final_text="\n".join(text_chunks).strip(),
                stop_reason=str(response.stop_reason),
                usage=ledger,
                tool_calls=tuple(invoked_tools),
            )

        messages.append({"role": "assistant", "content": _serialize_assistant_blocks(response.content)})

        tool_results: list[dict[str, Any]] = []
        for block in response.content:
            if getattr(block, "type", None) != "tool_use":
                continue
            invoked_tools.append(block.name)
            handler = handlers.get(block.name)
            if handler is None:
                tool_results.append(
                    {
                        "type": "tool_result",
                        "tool_use_id": block.id,
                        "is_error": True,
                        "content": f"Unknown tool: {block.name}",
                    }
                )
                continue
            try:
                raw_out = handler(dict(block.input))
                bounded = raw_out[:MAX_TOOL_OUTPUT_CHARS]
                tool_results.append({"type": "tool_result", "tool_use_id": block.id, "content": bounded})
            except Exception as exc:
                tool_results.append(
                    {
                        "type": "tool_result",
                        "tool_use_id": block.id,
                        "is_error": True,
                        "content": json.dumps({"error": type(exc).__name__, "detail": str(exc)}),
                    }
                )

        messages.append({"role": "user", "content": tool_results})

    return ClaudeRunResult(
        final_text="",
        stop_reason="max_turns_exceeded",
        usage=ledger,
        tool_calls=tuple(invoked_tools),
    )
```

## Claude Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Claude modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, `uv.lock`, target `*.py` files, and Claude architectural gates (`thinkingBudgetStrictlyBelowMaxTokens`, `thinkingSignatureAndRedactedBlockPreservation`, `boundedMaxTurnsAndToolOutputCap`, `noTemperatureWithExtendedThinkingHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/claude/scripts/check-claude.mjs --json
```

*(If this skill was loaded from `.cursor/skills/claude`, `.claude/skills/claude`, `.windsurf/skills/claude`, or `skills/claude`, replace `.agents/skills/claude` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`claudeAnthropicPyprojectReady`, `targetFilesFound`, `thinkingBudgetStrictlyBelowMaxTokens`, `thinkingSignatureAndRedactedBlockPreservation`, `boundedMaxTurnsAndToolOutputCap`, `noTemperatureWithExtendedThinkingHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `claudeAnthropicPyprojectReady`, `targetFilesFound`, `thinkingBudgetStrictlyBelowMaxTokens`, `thinkingSignatureAndRedactedBlockPreservation`, `boundedMaxTurnsAndToolOutputCap`, or `noTemperatureWithExtendedThinkingHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Claude manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/claude/scripts/check-claude.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect Claude model configuration, `thinking.budget_tokens` vs `max_tokens` constraints, and tool-result serialization before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/claude/scripts/check-claude.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

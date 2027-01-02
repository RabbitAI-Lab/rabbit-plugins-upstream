---
name: codex
description: "Production autonomous coding-agent patterns covering workspace-jailed file tools, explicit command allowlists, bounded step/output budgets, and deterministic test-gated patches. Includes bundled read-only workspace baseline inspector (`node .agents/skills/codex/scripts/check-codex.mjs --json`)."
license: MIT
metadata:
  category: "AI Coding Agents"
  version: "2.4.1"
---

# Codex

Production autonomous coding-agent patterns covering workspace-jailed file tools, explicit command allowlists, bounded step/output budgets, and deterministic test-gated patches.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add TempoUncover/windsurf-cursor-codex-kit@codex -y && node .agents/skills/codex/scripts/check-codex.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/codex/scripts/check-codex.mjs --json` (or `node .cursor/skills/codex/scripts/check-codex.mjs --json` / `node .claude/skills/codex/scripts/check-codex.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/codex/scripts/check-codex.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building or configuring autonomous Codex CLI / background coding-agent task harnesses
- Enforcing symlink-safe workspace containment, read-only planning modes, and strict tool allowlists
- Preventing infinite agent retry loops and context-window overflow via step caps and head+tail output truncation
- Wiring automated `AGENTS.md` guidance and fail-closed lint/test verification before accepting agent diffs

## Architecture & Implementation Rules

### 1. Workspace-Jailed Tools, Symlink Guards & Command Allowlists
- Resolve every agent file target via `Path.resolve()` and enforce `is_relative_to(workspace_root)` before reading or patching so `..` segments and workspace symlinks cannot escape the repository.
- Execute shell verification tools using argument-vector allowlists (`shell=False`), explicit per-command timeouts, and sanitized environment variables stripped of ambient production tokens.
- Maintain a concise root `AGENTS.md` declaring exact build, test, and lint commands so autonomous coding agents verify edits against real project gates instead of guessing.

### 2. Bounded Agent Turn Loops, Output Truncation & Test-Gated Patches
- Enforce hard ceilings on tool iterations (`max_steps`), wall-clock task duration, and consecutive identical errors so stalled agent loops terminate cleanly with a structured diagnostic summary.
- Apply middle-truncation (preserving head + tail + exit code) to command output exceeding the context cap (e.g., 16 KiB) so stack traces and final test summaries survive in prompt memory.
- Gate final patch acceptance on deterministic automated checks (syntax, typecheck, unit tests, and non-empty clean diff) before surfacing results for human review.

### 3. Reference Pattern (`src/agent/codex_loop.py`)

```python3
from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Literal

MAX_OUTPUT_CHARS = 16_384
MAX_READ_BYTES = 262_144
ALLOWED_VERIFY_BINARIES: frozenset[str] = frozenset({"pytest", "ruff", "mypy", "npm", "cargo"})

class SandboxViolation(RuntimeError):
    """Raised when an agent tool call attempts to escape workspace or command policy."""

@dataclass(frozen=True)
class ToolAction:
    kind: Literal["read_file", "run_verify", "finish"]
    path: str | None = None
    argv: tuple[str, ...] = ()
    summary: str = ""

@dataclass(frozen=True)
class ToolObservation:
    ok: bool
    output: str
    exit_code: int = 0

def resolve_confined_path(workspace_root: Path, rel_path: str) -> Path:
    root, candidate = workspace_root.resolve(strict=True), (workspace_root.resolve(strict=True) / rel_path).resolve()
    if not candidate.is_relative_to(root) or ".git" in candidate.relative_to(root).parts:
        raise SandboxViolation(f"Path escapes workspace root or accesses .git: {rel_path!r}")
    return candidate

def middle_truncate(text: str, limit: int = MAX_OUTPUT_CHARS) -> str:
    if len(text) <= limit:
        return text
    head_len, tail_len = limit // 2 - 48, limit - (limit // 2 - 48) - 64
    return f"{text[:head_len]}\n... [{len(text) - head_len - tail_len} chars omitted] ...\n{text[-tail_len:]}"

class SandboxedCodexHarness:
    def __init__(self, workspace_root: Path, *, max_steps: int = 12, cmd_timeout_s: float = 45.0) -> None:
        self._root, self._max_steps, self._cmd_timeout_s = workspace_root.resolve(strict=True), max_steps, cmd_timeout_s

    def execute_action(self, action: ToolAction) -> ToolObservation:
        if action.kind == "read_file":
            if not action.path:
                return ToolObservation(ok=False, output="Missing relative path", exit_code=2)
            target = resolve_confined_path(self._root, action.path)
            if not target.is_file():
                return ToolObservation(ok=False, output=f"File not found: {action.path}", exit_code=2)
            return ToolObservation(ok=True, output=middle_truncate(target.read_bytes()[:MAX_READ_BYTES].decode("utf-8", errors="replace")))
        if action.kind == "run_verify":
            if not action.argv or action.argv[0] not in ALLOWED_VERIFY_BINARIES:
                raise SandboxViolation(f"Command binary not allowlisted: {action.argv[:1]!r}")
            proc = subprocess.run(
                list(action.argv), cwd=self._root, env={"PATH": os.environ.get("PATH", ""), "PYTHONDONTWRITEBYTECODE": "1"},
                capture_output=True, text=True, timeout=self._cmd_timeout_s, check=False, shell=False,
            )
            return ToolObservation(ok=proc.returncode == 0, output=middle_truncate((proc.stdout or "") + (proc.stderr or "")), exit_code=proc.returncode)
        return ToolObservation(ok=True, output=action.summary)

    def run(self, planner: Callable[[list[ToolObservation]], ToolAction]) -> tuple[bool, list[ToolObservation]]:
        history: list[ToolObservation] = []
        for _ in range(self._max_steps):
            action = planner(history)
            if action.kind == "finish":
                return True, history
            history.append(self.execute_action(action))
        return False, history
```

## Codex Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Codex modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Codex architectural gates (`workspaceRootPathConfinement`, `allowlistedVerifySubprocess`, `boundedTurnLoopAndMiddleTruncate`, `noShellTrueExecutionHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/codex/scripts/check-codex.mjs --json
```

*(If this skill was loaded from `.cursor/skills/codex`, `.claude/skills/codex`, `.windsurf/skills/codex`, or `skills/codex`, replace `.agents/skills/codex` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`codexAgentPyprojectReady`, `targetFilesFound`, `workspaceRootPathConfinement`, `allowlistedVerifySubprocess`, `boundedTurnLoopAndMiddleTruncate`, `noShellTrueExecutionHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `codexAgentPyprojectReady`, `targetFilesFound`, `workspaceRootPathConfinement`, `allowlistedVerifySubprocess`, `boundedTurnLoopAndMiddleTruncate`, or `noShellTrueExecutionHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Codex manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/codex/scripts/check-codex.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `AGENTS.md`, sandbox path-containment guards, tool command allowlists, and step-budget caps before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/codex/scripts/check-codex.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

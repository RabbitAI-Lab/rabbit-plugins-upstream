# Codex — Detailed Architecture Guide (Python / Autonomous Coding Agent Harness & Sandboxed Tool Loop)

## 1. Workspace-Jailed Tools, Symlink Guards & Command Allowlists

- Resolve every agent file target via `Path.resolve()` and enforce `is_relative_to(workspace_root)` before reading or patching so `..` segments and workspace symlinks cannot escape the repository.
- Execute shell verification tools using argument-vector allowlists (`shell=False`), explicit per-command timeouts, and sanitized environment variables stripped of ambient production tokens.
- Maintain a concise root `AGENTS.md` declaring exact build, test, and lint commands so autonomous coding agents verify edits against real project gates instead of guessing.
- Block writes to `.git/`, CI secret configs, and lockfiles unless the task specification explicitly authorizes dependency or workflow changes.
- Run untrusted repository builds inside ephemeral network-isolated containers or read-only mounts during initial reconnaissance.

## 2. Bounded Agent Turn Loops, Output Truncation & Test-Gated Patches

- Enforce hard ceilings on tool iterations (`max_steps`), wall-clock task duration, and consecutive identical errors so stalled agent loops terminate cleanly with a structured diagnostic summary.
- Apply middle-truncation (preserving head + tail + exit code) to command output exceeding the context cap (e.g., 16 KiB) so stack traces and final test summaries survive in prompt memory.
- Gate final patch acceptance on deterministic automated checks (syntax, typecheck, unit tests, and non-empty clean diff) before surfacing results for human review.
- Record an immutable structured audit trail of every tool invocation, arguments digest, exit code, and modified file list for post-run reproducibility.
- Prefer minimal targeted unified diffs over full-file rewrites to reduce merge conflicts and preserve surrounding repository style.

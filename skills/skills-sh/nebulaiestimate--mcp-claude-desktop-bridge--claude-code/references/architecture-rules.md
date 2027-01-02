# Claude Code — Detailed Architecture Guide (Claude Code Architecture (`CLAUDE.md`, `.claude/settings.json` & Hook Scripts))

## 1. Concise Hierarchical `CLAUDE.md` & Explicit Permission Policy

- Keep root `CLAUDE.md` under 120 lines containing strictly high-signal facts: exact package manager, build/lint/test commands, repository map, and non-negotiable security invariants — moving verbose subsystem docs into nested directory `CLAUDE.md` files.
- Commit team-shared least-privilege allow/deny rules in `.claude/settings.json` (denying reads of `.env*`, key files, and destructive git pushes) while keeping personal overrides untracked in `.claude/settings.local.json`.
- Pair every custom slash command in `.claude/commands/*.md` with explicit scoped tool permissions and mandatory post-edit test execution.
- Use `.claude/agents/*.md` specialized read-only reviewers or test runners with restricted `tools:` frontmatter lists so exploratory research does not pollute the primary implementation context.
- Avoid duplicating linter or formatter rules in prose inside `CLAUDE.md`; instead cite the exact local command (`npm run lint`, `pytest -q`) and enforce it through a deterministic hook.

## 2. Deterministic `PreToolUse` Hooks & Fail-Closed Workspace Guardrails

- Enforce hard safety invariants (workspace-root file confinement, protected branch guards, credential-path blocks) inside executable `.claude/hooks/` scripts rather than relying solely on prompt reminders.
- Parse the JSON hook payload from stdin (`tool_name`, `tool_input`, `cwd`), canonicalize candidate file paths with `path.resolve`, and return explicit `hookSpecificOutput.permissionDecision: 'deny'` with an actionable reason whenever policy fails.
- Keep hooks fast (< 150 ms), offline, and zero-dependency so every `Edit`, `Write`, or `Bash` invocation remains snappy and predictable across developer machines.
- Wire `PostToolUse` hooks selectively by tool matcher (`Edit|Write`) to run fast targeted syntax or formatting checks on the single modified file instead of invoking whole-repo test suites on every edit.
- Log denied hook decisions cleanly to stderr or structured audit files without exposing raw file contents or environment secrets.

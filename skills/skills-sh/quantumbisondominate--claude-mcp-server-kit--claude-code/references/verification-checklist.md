# Claude Code — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Root `CLAUDE.md` is concise (< 120 lines) and states exact build, typecheck, lint, and test commands.
- [ ] `.claude/settings.json` explicitly denies reads/edits on `.env*` and key files while committing zero local secrets.
- [ ] Every hook in `.claude/hooks/` reads stdin JSON deterministically and fails closed when inputs are missing or escape workspace root.

## 2. Runtime & Reliability Verification

- [ ] Piping synthetic `Edit` events targeting `../outside` or `.env` into `pre-tool-guard.mjs` emits `permissionDecision: 'deny'`.
- [ ] Piping blocked `Bash` force-push or pipe-to-shell commands returns a clear policy denial reason.
- [ ] Permitted workspace edits complete hook evaluation in under 150 ms with zero extraneous stdout noise.

# Windsurf — Detailed Architecture Guide (Windsurf Cascade Architecture (`.windsurf/rules/*.md`, Workflows & `.codeiumignore`))

## 1. Trigger-Scoped `.windsurf/rules/*.md` Files & Strict Character Budgets

- Decompose workspace guidance into focused `.windsurf/rules/<domain>.md` files using explicit YAML frontmatter (`trigger: glob` + `globs: ...`, or `trigger: model_decision` + concise `description`), reserving `trigger: always_on` strictly for minimal repository-wide invariants.
- Respect Windsurf's rule character ceilings (<= 6,000 characters per single rule file and <= 12,000 characters combined across active rules) so Cascade never silently truncates critical safety constraints.
- Maintain `.codeiumignore` at the repository root excluding `.env*`, credential/key files (`*.pem`, `*.key`), generated build directories (`dist/`, `.next/`, `target/`), and large binary fixtures from indexing.
- Keep `.windsurf/rules/*.md` declarative (architecture invariants, schema boundaries, forbidden patterns) and move imperative step-by-step runbooks into `.windsurf/workflows/<task>.md` invoked on demand via `/task`.
- Version `.windsurf/rules/` and `.windsurf/workflows/` in git rather than relying solely on opaque auto-generated Cascade Memories so every developer shares deterministic behavior.

## 2. Repeatable `.windsurf/workflows/` Playbooks & Cascade Verification Gates

- Structure each `.windsurf/workflows/*.md` playbook as numbered, auditable steps naming exact repository CLI commands (`npm run typecheck`, `pytest -q`, `cargo test`) and explicit stop conditions on failure.
- Require Cascade to run targeted verification commands and inspect real exit codes after every multi-file edit instead of accepting speculative edits without compilation proof.
- Configure Windsurf MCP servers with pinned versions, least-privilege read-only defaults, and environment-referenced tokens rather than plaintext secrets inside committed config files.
- Audit auto-saved Cascade Memories periodically to remove stale branch assumptions or outdated dependency versions that conflict with version-controlled `.windsurf/rules/`.
- Keep workflow steps atomic and diff-scoped so developers can review and revert individual Cascade checkpoints cleanly.

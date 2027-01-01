---
name: agile
description: "Pragmatic agile engineering workflow design grounded in thin vertical slices, explicit WIP limits, objective Definition of Ready/Done gates, defect capacity reserves, and flow/DORA delivery metrics."
license: MIT
metadata:
  category: "Engineering Process"
  version: "2.4.0"
---

# Agile

Pragmatic agile engineering workflow design grounded in thin vertical slices, explicit WIP limits, objective Definition of Ready/Done gates, defect capacity reserves, and flow/DORA delivery metrics.

## When to Use

Apply this skill when working on tasks involving:

- Structuring sprint planning, backlog refinement, and Kanban WIP limits around flow efficiency instead of ceremony theater
- Slicing large epics into independently shippable vertical increments with testable acceptance criteria
- Establishing enforceable Definition of Ready (DoR) and Definition of Done (DoD) engineering quality gates
- Tracking objective delivery health via DORA metrics (deployment frequency, lead time, CFR, MTTR) and cycle-time percentiles

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-agile.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/agile/scripts/check-agile.mjs --json || node .claude/skills/agile/scripts/check-agile.mjs --json || node .cursor/skills/agile/scripts/check-agile.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/agile/scripts/check-agile.mjs`, `.claude/skills/agile/scripts/check-agile.mjs`, or `.cursor/skills/agile/scripts/check-agile.mjs`.)*

## Architecture & Implementation Rules

### 1. Thin Vertical Slices, Explicit WIP Caps & Objective Quality Gates
- Decompose every backlog item into a thin vertical slice spanning schema, API, UI/CLI, tests, and observability that delivers verifiable user value in `<= 3` engineering days rather than horizontal layer tickets.
- Enforce hard column Work-In-Progress (WIP) limits (`In Progress <= team_size`, `In Review <= ceil(team_size / 2)`) so engineers finish and unblock active pull requests before starting new work.
- Codify objective Definition of Ready (clear acceptance criteria, non-functional bounds, resolved external dependencies) and Definition of Done (automated tests, telemetry, docs/runbook, production rollout verified).

### 2. Empirical Flow Telemetry, Blameless Retros & Continuous Adaptation
- Measure delivery health with system-level flow and DORA metrics (p50/p85 cycle time, review queue wait time, deployment frequency, change failure rate, MTTR) rather than vanity burndown velocity.
- Focus daily standups strictly on blocked items, aging work exceeding the p85 cycle-time threshold, and imminent release risks instead of serial status recitals.
- Close every iteration retrospective with at most 1-2 owned, time-boxed process experiments that specify a measurable success signal reviewed at the next retro.

### 3. Reference Pattern (`planning/sprint-delivery-cadence.yaml`)

```yaml
schema_version: "agile-cadence/1.0.0"
team:
  name: platform-core
  cadence_days: 10
  wip_limits:
    in_progress_max: 4
    in_review_max: 2
    blocked_escalation_hours: 24

capacity_allocation_pct:
  roadmap_vertical_slices: 70
  reliability_and_tech_debt: 20
  unplanned_support_buffer: 10

slicing_rules:
  max_story_cycle_days: 3
  require_end_to_end_verifiable_increment: true
  split_horizontal_layer_tickets: false
  required_acceptance_fields:
    - user_observable_outcome
    - failure_and_boundary_behavior
    - telemetry_or_audit_signal
    - rollback_or_flag_strategy

definition_of_ready:
  - Problem statement and explicit non-goals are documented on the issue.
  - External API or schema dependencies are identified and unblocked before sprint commitment.
  - Acceptance criteria are concrete, falsifiable, and testable without subjective interpretation.
  - Estimated engineering effort fits within max_story_cycle_days or is decomposed into smaller slices.

definition_of_done:
  - Automated unit and boundary tests pass in CI with zero new warnings or skipped checks.
  - Peer code review verifies maintainability, security boundaries, and rollback safety.
  - Structured metrics, logs, and runbook updates ship alongside behavioral changes.
  - Artifact is deployed to staging/production and verified against live health checks.

flow_and_dora_targets:
  cycle_time_p85_days_max: 4.0
  pr_review_wait_p85_hours_max: 8.0
  deployment_frequency: daily
  change_failure_rate_pct_max: 5.0
  mttr_minutes_max: 30

retrospective_policy:
  max_action_items_per_sprint: 2
  require_owner_and_due_sprint: true
  review_prior_experiments_first: true
```

## Agile Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Agile modules, use the bundled read-only workspace inspector to inspect `planning/sprint-delivery-cadence.yaml`, `.github/ISSUE_TEMPLATE/vertical-slice.yml`, target `*.yaml, *.yml` files, and Agile architectural gates (`wipLimitsAndReliabilityCapacityBuffer`, `verticalSlicingAndDorDodGates`, `doraTargetsAndRetrospectivePolicy`, `noZeroReliabilityBufferOrHorizontalSlicesHygiene`) before modifying files:

```console
node .agents/skills/agile/scripts/check-agile.mjs --json
```

*(If loaded from `.cursor/skills/agile` or `.claude/skills/agile`, run the corresponding `scripts/check-agile.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`agileCadenceYamlReady`, `targetFilesFound`, `wipLimitsAndReliabilityCapacityBuffer`, `verticalSlicingAndDorDodGates`, `doraTargetsAndRetrospectivePolicy`, `noZeroReliabilityBufferOrHorizontalSlicesHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `agileCadenceYamlReady`, `targetFilesFound`, `wipLimitsAndReliabilityCapacityBuffer`, `verticalSlicingAndDorDodGates`, `doraTargetsAndRetrospectivePolicy`, or `noZeroReliabilityBufferOrHorizontalSlicesHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Agile manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect current board WIP limits, backlog item slicing quality, Definition of Done gates, and recent cycle-time bottlenecks before adjusting team cadence. Run `node .agents/skills/agile/scripts/check-agile.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/agile/scripts/check-agile.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

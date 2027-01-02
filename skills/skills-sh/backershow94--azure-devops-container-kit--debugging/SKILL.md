---
name: debugging
description: "Systematic root-cause debugging methodology combining evidence-first timeline correlation, deterministic minimal reproducers, automated binary search bisection, and falsifiable hypothesis testing. Includes bundled read-only workspace baseline inspector (`node .agents/skills/debugging/scripts/check-debugging.mjs --json`)."
license: MIT
metadata:
  category: "Software Architecture & Quality"
  version: "2.4.1"
---

# Debugging

Systematic root-cause debugging methodology combining evidence-first timeline correlation, deterministic minimal reproducers, automated binary search bisection, and falsifiable hypothesis testing.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add BackerShow94/azure-devops-container-kit@debugging -y && node .agents/skills/debugging/scripts/check-debugging.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/debugging/scripts/check-debugging.mjs --json` (or `node .cursor/skills/debugging/scripts/check-debugging.mjs --json` / `node .claude/skills/debugging/scripts/check-debugging.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/debugging/scripts/check-debugging.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Triaging production regressions, intermittent race conditions, memory growth, or cascading timeout incidents
- Isolating the exact defect-introducing commit or configuration delta via deterministic binary bisection
- Building minimal standalone reproducers and structured diagnostic snapshots before proposing a patch
- Eliminating shotgun guess-and-check edits by verifying hypotheses against concrete runtime telemetry

## Architecture & Implementation Rules

### 1. Evidence-First Reproduction & Falsifiable Hypotheses
- Capture the exact failing invariant (inputs, environment versions, error payload, stack frame, and correlation IDs) and build the smallest deterministic reproducer before modifying production code.
- Write down explicit competing hypotheses along with the single observation that would falsify each one, ruling out causes systematically rather than applying speculative multi-file edits.
- Inspect the full causal chain across process, network, queue, and storage boundaries — correlate timestamps in UTC to distinguish primary faults from downstream retry storms.

### 2. Automated Bisection, Differential Analysis & Post-Fix Verification
- Use automated binary search (`git bisect run` or programmatic sequence bisection) with a fast, deterministic predicate whenever a regression worked in an earlier known-good revision.
- Perform differential comparison between passing and failing runs (dependency lockfiles, compiler flags, env vars, kernel/runtime versions, concurrency counts) to pinpoint environmental drift.
- Verify every fix directly against the failing reproducer, add a permanent unit/integration regression guard, and confirm adjacent invariants remain unbroken under load.

### 3. Reference Pattern (`src/diagnostics/incident_triage.py`)

```python3
from __future__ import annotations

import datetime
from dataclasses import dataclass
from typing import Callable, Sequence, TypeVar

T = TypeVar("T")


@dataclass(frozen=True)
class TraceSpan:
    span_id: str
    service: str
    operation: str
    started_at_utc: datetime.datetime
    duration_ms: float
    status: str
    error_code: str | None = None


@dataclass(frozen=True)
class HypothesisCheck:
    hypothesis_id: str
    claim: str
    falsification_test: str
    observed_passed: bool
    evidence: str


@dataclass(frozen=True)
class BisectResult:
    found: bool
    first_bad_index: int | None
    first_bad_revision: str | None
    probes_executed: int


def find_first_bad_revision(
    revisions: Sequence[str],
    is_good_predicate: Callable[[str], bool],
) -> BisectResult:
    """Binary-search an ordered [oldest..newest] revision list for the first failing revision.

    Assumes monotonic transition from good -> bad; verifies endpoints fail-closed before bisecting.
    """
    if len(revisions) < 2:
        raise ValueError("Bisection requires at least two revisions (one known-good, one failing)")

    probes = 0

    def probe(rev: str) -> bool:
        nonlocal probes
        probes += 1
        return bool(is_good_predicate(rev))

    if not probe(revisions[0]):
        return BisectResult(found=True, first_bad_index=0, first_bad_revision=revisions[0], probes_executed=probes)
    if probe(revisions[-1]):
        return BisectResult(found=False, first_bad_index=None, first_bad_revision=None, probes_executed=probes)

    lo = 0
    hi = len(revisions) - 1
    while lo + 1 < hi:
        mid = (lo + hi) // 2
        if probe(revisions[mid]):
            lo = mid
        else:
            hi = mid

    return BisectResult(
        found=True,
        first_bad_index=hi,
        first_bad_revision=revisions[hi],
        probes_executed=probes,
    )


def identify_primary_fault_span(spans: Sequence[TraceSpan]) -> TraceSpan | None:
    """Return the earliest failing span in UTC order to separate root faults from upstream cascades."""
    failing = [s for s in spans if s.status != "ok" or s.error_code is not None]
    if not failing:
        return None
    return min(failing, key=lambda s: (s.started_at_utc, s.duration_ms, s.span_id))


def summarize_triage_ledger(checks: Sequence[HypothesisCheck]) -> dict[str, object]:
    confirmed = [c.hypothesis_id for c in checks if c.observed_passed]
    eliminated = [c.hypothesis_id for c in checks if not c.observed_passed]
    return {
        "total_hypotheses": len(checks),
        "confirmed_ids": confirmed,
        "eliminated_ids": eliminated,
        "root_cause_narrowed": len(confirmed) == 1,
    }
```

## Debugging Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Debugging modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Debugging architectural gates (`endpointVerifiedBinaryBisection`, `earliestFailingSpanRootCauseIsolation`, `falsifiableHypothesisLedger`, `noBareExceptPassSwallowingFaultsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/debugging/scripts/check-debugging.mjs --json
```

*(If this skill was loaded from `.cursor/skills/debugging`, `.claude/skills/debugging`, `.windsurf/skills/debugging`, or `skills/debugging`, replace `.agents/skills/debugging` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`debuggingTriagePyprojectReady`, `targetFilesFound`, `endpointVerifiedBinaryBisection`, `earliestFailingSpanRootCauseIsolation`, `falsifiableHypothesisLedger`, `noBareExceptPassSwallowingFaultsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `debuggingTriagePyprojectReady`, `targetFilesFound`, `endpointVerifiedBinaryBisection`, `earliestFailingSpanRootCauseIsolation`, `falsifiableHypothesisLedger`, or `noBareExceptPassSwallowingFaultsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Debugging manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/debugging/scripts/check-debugging.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Capture exact failing inputs, stack frames, UTC timestamps, and environment metadata to build a deterministic minimal reproducer before editing source code.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/debugging/scripts/check-debugging.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

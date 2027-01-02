# Debugging — Detailed Architecture Guide (Python Diagnostics / Hypothesis-Driven Triage, Binary Bisection & Reproducers)

## 1. Evidence-First Reproduction & Falsifiable Hypotheses

- Capture the exact failing invariant (inputs, environment versions, error payload, stack frame, and correlation IDs) and build the smallest deterministic reproducer before modifying production code.
- Write down explicit competing hypotheses along with the single observation that would falsify each one, ruling out causes systematically rather than applying speculative multi-file edits.
- Inspect the full causal chain across process, network, queue, and storage boundaries — correlate timestamps in UTC to distinguish primary faults from downstream retry storms.
- Change exactly one variable per diagnostic experiment and record the observed outcome so root-cause evidence survives handoffs and post-incident reviews.
- Preserve raw failing payloads and scrubbed stack snapshots in an automated regression fixture once root cause is proven.

## 2. Automated Bisection, Differential Analysis & Post-Fix Verification

- Use automated binary search (`git bisect run` or programmatic sequence bisection) with a fast, deterministic predicate whenever a regression worked in an earlier known-good revision.
- Perform differential comparison between passing and failing runs (dependency lockfiles, compiler flags, env vars, kernel/runtime versions, concurrency counts) to pinpoint environmental drift.
- Verify every fix directly against the failing reproducer, add a permanent unit/integration regression guard, and confirm adjacent invariants remain unbroken under load.
- For concurrency and deadlock bugs, capture thread/goroutine dumps, lock acquisition order, and bounded watchdog timeouts rather than relying on `print` statements that perturb timing.
- Remove temporary debug instrumentation cleanly before commit or convert high-value signals into low-overhead structured telemetry.

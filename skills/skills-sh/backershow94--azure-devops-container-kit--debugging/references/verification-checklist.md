# Debugging — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] A minimal standalone reproducer triggers the reported failure deterministically on demand.
- [ ] Competing root-cause hypotheses and their falsifying observations are documented before patching code.
- [ ] Any bisection script exits cleanly (`0` good, `1` bad, `125` untestable/skip) with bounded execution timeouts.

## 2. Runtime & Reliability Verification

- [ ] The root-cause fix flips the minimal reproducer from failing to passing without altering unrelated test expectations.
- [ ] A permanent automated regression test guards the exact failure boundary in CI.
- [ ] All temporary diagnostic prints or loosened timeouts are stripped cleanly prior to merge.

# Testing — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Unit tests inject deterministic clocks, seeds, and port fakes with zero reliance on wall-clock sleeps or live third-party endpoints.
- [ ] Test runner configuration elevates runtime warnings to errors and enforces isolated per-test state cleanup.
- [ ] Every critical domain rule includes parameterized boundary, tie-breaking, and fail-closed negative input test cases.

## 2. Runtime & Reliability Verification

- [ ] The full test suite passes under randomized test execution order with zero inter-test state leakage.
- [ ] Regression tests reproduce the pre-fix failure mode before turning green with the production patch applied.
- [ ] Shared adapter contract suites pass identically against both in-memory fakes and real infrastructure test targets.

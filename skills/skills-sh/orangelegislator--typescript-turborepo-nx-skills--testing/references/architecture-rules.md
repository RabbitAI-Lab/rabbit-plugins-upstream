# Testing — Detailed Architecture Guide (Python `unittest` / Contract-Driven, Deterministic & Boundary Testing)

## 1. Hermetic Determinism & Behavioral Contract Assertions

- Inject clocks (`now_fn`), random generators (`rng`), and I/O ports into domain logic so tests execute deterministically in milliseconds with zero `time.sleep` calls or live third-party HTTP traffic.
- Assert observable public contracts (returned values, domain state transitions, emitted events, raised typed errors) rather than private helper call counts so safe internal refactors never break tests.
- Isolate every test case's state cleanly via fresh fixtures, per-test temporary directories, or rolled-back database transactions so execution order can be randomized without cross-test pollution.
- Prefer lightweight in-memory fakes that implement the exact port contract (and run shared contract tests against both the fake and the real adapter) over deeply chained mock expectations.
- Seed any property-based or fuzz generators explicitly and print the failing seed on assertion failure so CI failures replay identically on a developer workstation.

## 2. Boundary Coverage, Mutation Resistance & Regression Discipline

- Pair every happy-path test with boundary and negative cases: zero/empty values, upper caps, rounding ties, duplicate/idempotent replays, malformed inputs, and expired deadlines.
- Encode financial, authorization, and state-machine invariants directly as reusable assertions (for example, conservation of cents, monotonic sequence numbers, fail-closed permission checks).
- Require a failing minimal regression test for every bug fix prior to applying the code change so the test demonstrably guards the exact defect.
- Run tests with warnings elevated (`python -W error` or strict test runner flags) and enforce CI flake budgets that quarantine or fix nondeterministic tests immediately.
- Keep unit suites fast (< 5 seconds local loop) and separate slower container-backed integration or end-to-end suites into explicit CI tiers.

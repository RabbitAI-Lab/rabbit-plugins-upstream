# Playwright Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Custom `test.extend` fixture isolates browser contexts with `storageState` and fails automatically on uncaught `pageerror` events.
- [ ] Every interaction uses role/label-first locators and web-first `expect(...)` assertions with zero `waitForTimeout` calls.
- [ ] External payment/gateway boundaries are intercepted deterministically with `page.route` and payload verification.

## 2. Runtime & Reliability Verification

- [ ] Running `npx playwright test --repeat-each=5 --workers=4` passes 100% with zero cross-test flake or shared-state contention.
- [ ] Injecting a client-side `ReferenceError` causes the fixture teardown assertion to fail immediately with a captured trace.
- [ ] Failure runs attach complete trace bundles (`trace: 'on-first-retry'`) inspectable via `npx playwright show-trace`.

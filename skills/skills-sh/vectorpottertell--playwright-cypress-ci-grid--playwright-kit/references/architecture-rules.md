# Playwright Kit — Detailed Architecture Guide (TypeScript / Playwright Test Fixtures, Role-First Locators, Route Mocking & Traces)

## 1. Accessibility-First Locators & Zero Arbitrary Sleeps

- Locate interactive elements exclusively via user-facing semantic queries (`getByRole`, `getByLabel`, `getByPlaceholder`, or explicit `getByTestId` fallback) rather than fragile utility-class CSS selectors.
- Rely strictly on auto-retrying web-first assertions (`await expect(locator).toBeVisible()`, `toHaveText`, `toHaveURL`); never insert `page.waitForTimeout(...)` sleeps or manual `isVisible()` snapshots.
- Fail tests automatically on unexpected uncaught `pageerror` events or HTTP 5xx API responses inside a shared base fixture so silent runtime regressions never pass green.
- Chain `locator.filter({ hasText: ... })` to disambiguate repeated cards or table rows instead of relying on brittle `.nth(2)` positional indices.
- Scope `playwright.config.ts` with explicit `expect.timeout`, `actionTimeout`, `retries: process.env.CI ? 2 : 0`, and `trace: 'on-first-retry'`.

## 2. Isolated Fixture Architecture & Deterministic Network Boundaries

- Provision isolated authenticated browser contexts through `test.extend` fixtures backed by pre-generated `storageState` files rather than repeating UI login flows in every test.
- Intercept external third-party boundaries (payment gateways, analytics beacons, OAuth redirects) with `page.route(...)` while keeping first-party backend flows verified against real test databases.
- Seed and tear down unique per-test records via API fixtures (`request` context) so tests run safely in parallel (`fullyParallel: true`) with zero cross-worker state collisions.
- Use `Promise.all([page.waitForResponse(...), button.click()])` whenever asserting an explicit backend mutation completes before advancing.
- Upload Playwright HTML reports and trace `.zip` bundles as CI artifacts exclusively on failures to keep storage lean.

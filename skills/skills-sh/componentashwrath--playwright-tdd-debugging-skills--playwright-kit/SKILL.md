---
name: playwright-kit
description: "Production Playwright E2E testing kit implementing custom `test.extend` authenticated fixtures, accessibility role-first locators, deterministic `page.route` interception, and flake-free assertions. Includes bundled read-only workspace baseline inspector (`node .agents/skills/playwright-kit/scripts/check-playwright-kit.mjs --json`)."
license: MIT
metadata:
  category: "Browser Automation & E2E Testing"
  version: "2.4.4"
---

# Playwright Kit

Production Playwright E2E testing kit implementing custom `test.extend` authenticated fixtures, accessibility role-first locators, deterministic `page.route` interception, and flake-free assertions.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-playwright-kit.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/playwright-kit/scripts/check-playwright-kit.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/playwright-kit/scripts/check-playwright-kit.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/playwright-kit`, `~/.claude/skills/playwright-kit`, `.cursor/skills/playwright-kit/scripts/check-playwright-kit.mjs`, or `.claude/skills/playwright-kit/scripts/check-playwright-kit.mjs`, execute `node "<skill-folder-path>/scripts/check-playwright-kit.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/playwright-kit/scripts/check-playwright-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building flake-free Playwright Test suites using custom `test.extend` fixtures and reusable `storageState` auth
- Replacing brittle CSS/XPath selectors and `waitForTimeout` sleeps with `getByRole` locators and web-first assertions
- Stubbing unstable third-party payment or webhook APIs deterministically via `page.route` interception
- Capturing CI failure diagnostics with `trace: 'on-first-retry'`, console-error guards, and isolated browser contexts

## Architecture & Implementation Rules

### 1. Accessibility-First Locators & Zero Arbitrary Sleeps
- Locate interactive elements exclusively via user-facing semantic queries (`getByRole`, `getByLabel`, `getByPlaceholder`, or explicit `getByTestId` fallback) rather than fragile utility-class CSS selectors.
- Rely strictly on auto-retrying web-first assertions (`await expect(locator).toBeVisible()`, `toHaveText`, `toHaveURL`); never insert `page.waitForTimeout(...)` sleeps or manual `isVisible()` snapshots.
- Fail tests automatically on unexpected uncaught `pageerror` events or HTTP 5xx API responses inside a shared base fixture so silent runtime regressions never pass green.

### 2. Isolated Fixture Architecture & Deterministic Network Boundaries
- Provision isolated authenticated browser contexts through `test.extend` fixtures backed by pre-generated `storageState` files rather than repeating UI login flows in every test.
- Intercept external third-party boundaries (payment gateways, analytics beacons, OAuth redirects) with `page.route(...)` while keeping first-party backend flows verified against real test databases.
- Seed and tear down unique per-test records via API fixtures (`request` context) so tests run safely in parallel (`fullyParallel: true`) with zero cross-worker state collisions.

### 3. Reference Pattern (`tests/e2e/checkoutFlow.spec.ts`)

```typescript
import { test as base, expect, type Page } from "@playwright/test";

interface CheckoutFixtures {
  readonly authedPage: Page;
  readonly pageErrors: string[];
}

const test = base.extend<CheckoutFixtures>({
  pageErrors: async ({}, use) => {
    const collected: string[] = [];
    await use(collected);
  },
  authedPage: async ({ browser, pageErrors }, use) => {
    const context = await browser.newContext({
      storageState: "tests/.auth/member-state.json",
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await use(page);
    await context.close();
    expect(pageErrors, "Unexpected uncaught browser errors").toEqual([]);
  },
});

test.describe("Checkout order confirmation flow", () => {
  test("submits validated order with deterministic payment gateway stub", async ({ authedPage }) => {
    await authedPage.route("**/api/v1/payments/authorize", async (route) => {
      const body = route.request().postDataJSON() as { amountCents?: number };
      expect(body.amountCents).toBe(4900);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "authorized", receiptCode: "RCPT-2026-0042" }),
      });
    });

    await authedPage.goto("/checkout/cart-starter-pack");
    await expect(authedPage.getByRole("heading", { name: "Order Summary" })).toBeVisible();

    await authedPage.getByLabel("Billing Name").fill("Jordan Rivera");
    await authedPage.getByLabel("Postal Code").fill("94107");

    const submitButton = authedPage.getByRole("button", { name: "Confirm and Pay" });
    await expect(submitButton).toBeEnabled();

    const [authResponse] = await Promise.all([
      authedPage.waitForResponse((res) => res.url().includes("/api/v1/payments/authorize")),
      submitButton.click(),
    ]);
    expect(authResponse.status()).toBe(200);

    await expect(authedPage.getByRole("status")).toContainText("RCPT-2026-0042");
    await expect(authedPage).toHaveURL(/\/orders\/confirmed/);
  });
});
```

## Playwright Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Playwright Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `playwright.config.ts`, `package.json`, `tsconfig.json`, target `*.spec.ts, *.test.ts, *.ts` files, and Playwright Kit architectural gates (`authedPageStorageStateAndPageErrorFixture`, `routeInterceptAndWaitForResponsePair`, `roleAndLabelFirstAssertions`, `noWaitForTimeoutInPlaywrightKitHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/playwright-kit/scripts/check-playwright-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/playwright-kit`, `.claude/skills/playwright-kit`, `.windsurf/skills/playwright-kit`, or `skills/playwright-kit`, replace `.agents/skills/playwright-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`playwrightKitConfigReady`, `targetFilesFound`, `authedPageStorageStateAndPageErrorFixture`, `routeInterceptAndWaitForResponsePair`, `roleAndLabelFirstAssertions`, `noWaitForTimeoutInPlaywrightKitHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `playwrightKitConfigReady`, `targetFilesFound`, `authedPageStorageStateAndPageErrorFixture`, `routeInterceptAndWaitForResponsePair`, `roleAndLabelFirstAssertions`, or `noWaitForTimeoutInPlaywrightKitHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Playwright Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/playwright-kit/scripts/check-playwright-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit `playwright.config.ts`, fixture isolation, locator strategies, and network stub boundaries before authoring or stabilizing E2E specs.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/playwright-kit/scripts/check-playwright-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

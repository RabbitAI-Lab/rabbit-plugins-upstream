---
name: cypress
description: "Production Cypress E2E testing using cached `cy.session()` authentication, deterministic `cy.intercept()` request aliases, resilient `data-cy` selectors, and retryable assertions with zero static sleeps. Includes bundled read-only workspace baseline inspector (`node .agents/skills/cypress/scripts/check-cypress.mjs --json`)."
license: MIT
metadata:
  category: "Browser E2E & Automation"
  version: "2.4.1"
---

# Cypress

Production Cypress E2E testing using cached `cy.session()` authentication, deterministic `cy.intercept()` request aliases, resilient `data-cy` selectors, and retryable assertions with zero static sleeps.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add VectorPotterTell/playwright-cypress-ci-grid@cypress -y && node .agents/skills/cypress/scripts/check-cypress.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/cypress/scripts/check-cypress.mjs --json` (or `node .cursor/skills/cypress/scripts/check-cypress.mjs --json` / `node .claude/skills/cypress/scripts/check-cypress.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/cypress/scripts/check-cypress.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Eliminating flaky Cypress specs by replacing static `cy.wait(ms)` sleeps with `cy.intercept()` alias waits
- Accelerating authenticated suites via `cy.session()` with explicit `validate` health checks
- Structuring resilient `data-cy` selector conventions and typed custom commands in `cypress/support/commands.ts`
- Asserting exact outbound API request payloads and error-state UI recovery deterministically in CI

## Architecture & Implementation Rules

### 1. Deterministic Network Aliases & Retryable Command Chains
- Register `cy.intercept()` stubs and aliases (`@alias`) BEFORE triggering navigation or clicks, then synchronize via `cy.wait('@alias')` rather than arbitrary numeric `cy.wait(2000)` sleeps.
- Assert outbound request bodies and headers directly on intercepted exchanges (`cy.wait('@upgrade').its('request.body')`) so specs verify real client-server contracts.
- Leverage Cypress built-in command retryability (`should('be.visible')`, `should('contain.text', ...)`) instead of storing synchronous DOM references in local variables.

### 2. Fast `cy.session()` Isolation & Resilient Selector Contracts
- Authenticate programmatically inside `cy.session(cacheKey, setup, { validate })` so browser state resets cleanly between tests without repeating login UI flows.
- Anchor selectors on dedicated `data-cy` attributes and semantic roles rather than utility CSS classes or fragile DOM structure.
- Disable video compression overhead on green CI runs (`video: false` or delete passed videos) while preserving failure screenshots and network logs.

### 3. Reference Pattern (`cypress/e2e/subscription-upgrade.cy.ts`)

```typescript
describe("Workspace subscription upgrade", () => {
  beforeEach(() => {
    cy.session(
      "workspace-admin",
      () => {
        cy.request("POST", "/api/v1/test-auth/session", { role: "admin", workspace: "acme-core" })
          .its("status")
          .should("eq", 200);
      },
      {
        validate() {
          cy.request("/api/v1/session/me").its("status").should("eq", 200);
        },
      },
    );

    cy.intercept("GET", "/api/v1/billing/plans", {
      statusCode: 200,
      body: [
        { id: "starter", label: "Starter", seats: 5, monthlyCents: 2900 },
        { id: "scale", label: "Scale", seats: 25, monthlyCents: 9900 },
      ],
    }).as("listPlans");

    cy.intercept("POST", "/api/v1/billing/subscriptions", {
      statusCode: 200,
      body: { subscriptionId: "sub_9012", planId: "scale", status: "active" },
    }).as("upgradePlan");
  });

  it("upgrades active workspace from Starter to Scale and confirms payload", () => {
    cy.visit("/settings/billing");
    cy.wait("@listPlans");

    cy.get('[data-cy="plan-card-scale"]').should("be.visible").within(() => {
      cy.contains("button", "Upgrade to Scale").click();
    });

    cy.get('[data-cy="confirm-upgrade-dialog"]').should("be.visible");
    cy.get('[data-cy="confirm-upgrade-submit"]').click();

    cy.wait("@upgradePlan").then(({ request, response }) => {
      expect(request.body).to.deep.include({ planId: "scale" });
      expect(response?.statusCode).to.eq(200);
    });

    cy.get('[data-cy="active-plan-badge"]').should("be.visible").and("contain.text", "Scale");
    cy.get('[role="status"]').should("contain.text", "Subscription updated");
  });
});
```

## Cypress Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Cypress modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `cypress.config.ts`, `package.json`, `tsconfig.json`, target `*.cy.ts, *.cy.js, *.ts` files, and Cypress architectural gates (`cySessionWithValidateCallback`, `cyInterceptAliasesAndAliasWait`, `stableDataCyAttributeSelectors`, `noNumericCyWaitMillisecondsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/cypress/scripts/check-cypress.mjs --json
```

*(If this skill was loaded from `.cursor/skills/cypress`, `.claude/skills/cypress`, `.windsurf/skills/cypress`, or `skills/cypress`, replace `.agents/skills/cypress` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`cypressConfigAndPkgReady`, `targetFilesFound`, `cySessionWithValidateCallback`, `cyInterceptAliasesAndAliasWait`, `stableDataCyAttributeSelectors`, `noNumericCyWaitMillisecondsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `cypressConfigAndPkgReady`, `targetFilesFound`, `cySessionWithValidateCallback`, `cyInterceptAliasesAndAliasWait`, `stableDataCyAttributeSelectors`, or `noNumericCyWaitMillisecondsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Cypress manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/cypress/scripts/check-cypress.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Review `cypress.config.ts`, `cy.session` auth helpers, `cy.intercept` alias registrations, and `data-cy` coverage before editing Cypress specs.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/cypress/scripts/check-cypress.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

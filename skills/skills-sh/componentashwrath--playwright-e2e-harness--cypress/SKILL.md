---
name: cypress
description: "Production Cypress E2E testing using cached `cy.session()` authentication, deterministic `cy.intercept()` request aliases, resilient `data-cy` selectors, and retryable assertions with zero static sleeps."
license: MIT
metadata:
  category: "Browser E2E & Automation"
  version: "2.4.0"
---

# Cypress

Production Cypress E2E testing using cached `cy.session()` authentication, deterministic `cy.intercept()` request aliases, resilient `data-cy` selectors, and retryable assertions with zero static sleeps.

## When to Use

Apply this skill when working on tasks involving:

- Eliminating flaky Cypress specs by replacing static `cy.wait(ms)` sleeps with `cy.intercept()` alias waits
- Accelerating authenticated suites via `cy.session()` with explicit `validate` health checks
- Structuring resilient `data-cy` selector conventions and typed custom commands in `cypress/support/commands.ts`
- Asserting exact outbound API request payloads and error-state UI recovery deterministically in CI

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-cypress.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/cypress/scripts/check-cypress.mjs --json || node .claude/skills/cypress/scripts/check-cypress.mjs --json || node .cursor/skills/cypress/scripts/check-cypress.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/cypress/scripts/check-cypress.mjs`, `.claude/skills/cypress/scripts/check-cypress.mjs`, or `.cursor/skills/cypress/scripts/check-cypress.mjs`.)*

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

When implementing, refactoring, or auditing Cypress modules, use the bundled read-only workspace inspector to inspect `cypress.config.ts`, `package.json`, `tsconfig.json`, target `*.cy.ts, *.cy.js, *.ts` files, and Cypress architectural gates (`cySessionWithValidateCallback`, `cyInterceptAliasesAndAliasWait`, `stableDataCyAttributeSelectors`, `noNumericCyWaitMillisecondsHygiene`) before modifying files:

```console
node .agents/skills/cypress/scripts/check-cypress.mjs --json
```

*(If loaded from `.cursor/skills/cypress` or `.claude/skills/cypress`, run the corresponding `scripts/check-cypress.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`cypressConfigAndPkgReady`, `targetFilesFound`, `cySessionWithValidateCallback`, `cyInterceptAliasesAndAliasWait`, `stableDataCyAttributeSelectors`, `noNumericCyWaitMillisecondsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `cypressConfigAndPkgReady`, `targetFilesFound`, `cySessionWithValidateCallback`, `cyInterceptAliasesAndAliasWait`, `stableDataCyAttributeSelectors`, or `noNumericCyWaitMillisecondsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Cypress manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Review `cypress.config.ts`, `cy.session` auth helpers, `cy.intercept` alias registrations, and `data-cy` coverage before editing Cypress specs. Run `node .agents/skills/cypress/scripts/check-cypress.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/cypress/scripts/check-cypress.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

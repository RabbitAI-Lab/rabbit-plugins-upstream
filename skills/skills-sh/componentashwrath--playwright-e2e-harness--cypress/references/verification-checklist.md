# Cypress — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Zero numeric `cy.wait(<ms>)` calls exist anywhere in `cypress/e2e`; all async flows synchronize on `@alias` network intercepts or DOM assertions.
- [ ] Authentication flows use `cy.session()` with an explicit `validate()` guard and programmatic session seeding.
- [ ] All interactive test targets carry stable `data-cy` attributes decoupled from styling classes.

## 2. Runtime & Reliability Verification

- [ ] Specs pass cleanly under `cypress run --headless` with zero uncaught application exceptions.
- [ ] Intercepted mutation assertions validate both outbound request payloads and resulting UI confirmation banners.
- [ ] Re-running specs in randomized order succeeds with full storage and cookie isolation between tests.

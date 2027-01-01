# Cypress — Detailed Architecture Guide (Cypress / `cy.session`, `cy.intercept` Network Aliases, `data-cy` Selectors & Retryability)

## 1. Deterministic Network Aliases & Retryable Command Chains

- Register `cy.intercept()` stubs and aliases (`@alias`) BEFORE triggering navigation or clicks, then synchronize via `cy.wait('@alias')` rather than arbitrary numeric `cy.wait(2000)` sleeps.
- Assert outbound request bodies and headers directly on intercepted exchanges (`cy.wait('@upgrade').its('request.body')`) so specs verify real client-server contracts.
- Leverage Cypress built-in command retryability (`should('be.visible')`, `should('contain.text', ...)`) instead of storing synchronous DOM references in local variables.
- Never conditionally branch test assertions on transient DOM state (`if ($el.length)`)—seed deterministic fixture data or intercept responses so every spec has one known path.
- Separate Cypress unit/component tests from full-stack E2E journeys so critical UI logic executes in seconds.

## 2. Fast `cy.session()` Isolation & Resilient Selector Contracts

- Authenticate programmatically inside `cy.session(cacheKey, setup, { validate })` so browser state resets cleanly between tests without repeating login UI flows.
- Anchor selectors on dedicated `data-cy` attributes and semantic roles rather than utility CSS classes or fragile DOM structure.
- Disable video compression overhead on green CI runs (`video: false` or delete passed videos) while preserving failure screenshots and network logs.
- Keep `baseUrl` configured in `cypress.config.ts` and validate that the target server is healthy before launching parallel CI spec workers.
- Expose typed custom commands in `cypress/support/index.d.ts` so specs stay readable and strictly type-checked.

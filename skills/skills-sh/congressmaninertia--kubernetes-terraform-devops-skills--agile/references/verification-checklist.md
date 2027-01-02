# Agile — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Capacity allocation explicitly reserves `15-25%` for reliability, debt, and unplanned buffer alongside hard WIP limits.
- [ ] Every committed sprint story satisfies Definition of Ready with testable acceptance criteria and `<= 3` day vertical slice sizing.
- [ ] Definition of Done requires CI verification, peer review, telemetry/runbook updates, and live deployment verification.

## 2. Runtime & Reliability Verification

- [ ] Work items aging past the p85 cycle-time threshold or `blocked_escalation_hours` are actively swarmed during standup.
- [ ] DORA metrics (deployment frequency, lead time, CFR, MTTR) are computed automatically from Git/CI/incident timestamps rather than manual spreadsheets.
- [ ] Prior sprint retrospective action items are audited for measurable impact before proposing new process changes.

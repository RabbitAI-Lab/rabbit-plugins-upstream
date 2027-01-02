# Agile — Detailed Architecture Guide (Engineering Delivery YAML / Vertical Slicing, WIP Limits, DoD Gates & DORA Metrics)

## 1. Thin Vertical Slices, Explicit WIP Caps & Objective Quality Gates

- Decompose every backlog item into a thin vertical slice spanning schema, API, UI/CLI, tests, and observability that delivers verifiable user value in `<= 3` engineering days rather than horizontal layer tickets.
- Enforce hard column Work-In-Progress (WIP) limits (`In Progress <= team_size`, `In Review <= ceil(team_size / 2)`) so engineers finish and unblock active pull requests before starting new work.
- Codify objective Definition of Ready (clear acceptance criteria, non-functional bounds, resolved external dependencies) and Definition of Done (automated tests, telemetry, docs/runbook, production rollout verified).
- Reserve explicit sprint capacity (`15-25%`) for unplanned reliability bugs, dependency patching, and technical debt paydown instead of packing 100% velocity with roadmap features.
- Treat story points strictly as team-internal relative complexity calibration for backlog slicing — never as cross-team performance targets or individual developer productivity scores.

## 2. Empirical Flow Telemetry, Blameless Retros & Continuous Adaptation

- Measure delivery health with system-level flow and DORA metrics (p50/p85 cycle time, review queue wait time, deployment frequency, change failure rate, MTTR) rather than vanity burndown velocity.
- Focus daily standups strictly on blocked items, aging work exceeding the p85 cycle-time threshold, and imminent release risks instead of serial status recitals.
- Close every iteration retrospective with at most 1-2 owned, time-boxed process experiments that specify a measurable success signal reviewed at the next retro.
- Keep asynchronous RFCs, architecture spikes, and decision logs written and linked to issue IDs so distributed teams avoid meeting bloat while preserving clear audit context.
- Right-size iteration length (typically 1-2 weeks for product squads or continuous Kanban flow for platform/SRE teams) to match actual release cadence and feedback loops.

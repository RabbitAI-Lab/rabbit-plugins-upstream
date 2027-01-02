---
name: billing
description: "Production SaaS billing engine covering second-resolution mid-cycle plan proration, idempotent graduated usage metering, double-entry immutable invoices, and grace-period entitlement state machines. Includes bundled read-only workspace baseline inspector (`node .agents/skills/billing/scripts/check-billing.mjs --json`)."
license: MIT
metadata:
  category: "Payments And Billing"
  version: "2.4.1"
---

# Billing

Production SaaS billing engine covering second-resolution mid-cycle plan proration, idempotent graduated usage metering, double-entry immutable invoices, and grace-period entitlement state machines.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add CircumferenceSpark/stripe-supabase-saas-starter@billing -y && node .agents/skills/billing/scripts/check-billing.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/billing/scripts/check-billing.mjs --json` (or `node .cursor/skills/billing/scripts/check-billing.mjs --json` / `node .claude/skills/billing/scripts/check-billing.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/billing/scripts/check-billing.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Calculating exact mid-cycle SaaS plan upgrade/downgrade prorations in integer minor units without rounding drift
- Ingesting high-volume usage metering events with `event_id` deduplication and graduated tiered pricing brackets
- Designing subscription lifecycle state machines (`trialing`, `active`, `past_due`, `unpaid`, `canceled`) and dunning
- Separating billing payment-retry grace periods from immediate feature entitlement revocation logic
- Building immutable double-entry billing ledgers supporting credit notes, partial refunds, and audit trails
- Preventing race conditions during seat-count changes, billing-cycle anchor shifts, and end-of-period invoice close

## Architecture & Implementation Rules

### 1. Exact Integer Proration, Graduated Metering & Immutable Ledgers
- Compute mid-cycle subscription proration at exact second resolution using `Decimal` ratios (`remaining_seconds / period_seconds`) rounded once to integer minor units (`ROUND_HALF_UP`) so unused credit and new-plan charge reconcile cleanly.
- Ingest usage-based metering events strictly through an idempotent append-only ledger keyed by caller `event_id` (plus `subscription_id` and UTC `occurred_at`), rejecting backdated events outside finalized invoice windows.
- Price graduated usage tiers deterministically bracket-by-bracket (`[lower, upper)` bounds with exact integer unit prices) so every invoice line item breaks down transparently by tier.
- Never mutate finalized invoices in place; issue separate linked credit notes or adjustment debit memos so financial ledgers remain auditable and tax-compliant.

### 2. Subscription Lifecycle FSM, Dunning Schedules & Entitlement Isolation
- Enforce an explicit subscription finite state machine (`trialing` -> `active` -> `past_due` -> `unpaid` | `canceled`) rejecting invalid direct transitions (such as `canceled` -> `active` without creating a new subscription).
- Decouple feature entitlement checks from raw payment-gateway webhook timing by deriving entitlements from `(status, grace_until_ts, plan_limits)` so transient `past_due` retries do not lock out paying teams mid-workflow.
- Configure deterministic dunning retry schedules (e.g., Day 1, Day 3, Day 7, Day 14) paired with escalating customer notifications before transitioning `past_due` accounts to `unpaid` or `canceled`.
- Serialize concurrent plan upgrades, seat edits, and invoice-close jobs per `subscription_id` using optimistic version locks or advisory locks to prevent overlapping proration credits.

### 3. Reference Pattern (`src/billing/metered_proration_engine.py`)

```python3
from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import Sequence

ALLOWED_TRANSITIONS: dict[str, frozenset[str]] = {
    "trialing": frozenset({"active", "canceled"}),
    "active": frozenset({"past_due", "canceled"}),
    "past_due": frozenset({"active", "unpaid", "canceled"}),
    "unpaid": frozenset({"active", "canceled"}),
    "canceled": frozenset(),
}


@dataclass(frozen=True)
class UsageTier:
    up_to_units: int | None
    unit_price_cents: int


@dataclass(frozen=True)
class ProrationResult:
    unused_credit_cents: int
    new_plan_charge_cents: int
    net_due_cents: int


def transition_subscription_status(current: str, target: str) -> str:
    """Validate and apply a strict subscription lifecycle transition."""
    if target not in ALLOWED_TRANSITIONS.get(current, frozenset()):
        raise ValueError(f"Illegal subscription transition: {current!r} -> {target!r}")
    return target


def prorate_plan_change(
    old_period_cents: int, new_period_cents: int, period_start_ts: int, period_end_ts: int, change_ts: int
) -> ProrationResult:
    """Calculate exact second-resolution mid-cycle proration in integer cents."""
    if period_end_ts <= period_start_ts or not (period_start_ts <= change_ts <= period_end_ts):
        raise ValueError("Invalid billing period or change_ts outside billing cycle")
    ratio = Decimal(period_end_ts - change_ts) / Decimal(period_end_ts - period_start_ts)
    credit = int((Decimal(old_period_cents) * ratio).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    charge = int((Decimal(new_period_cents) * ratio).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    return ProrationResult(unused_credit_cents=credit, new_plan_charge_cents=charge, net_due_cents=charge - credit)


def price_graduated_tiers(
    usage_events: Sequence[tuple[str, int]], graduated_tiers: Sequence[UsageTier]
) -> tuple[int, int]:
    """Deduplicate usage by event_id and price total units across graduated tiers."""
    seen_event_ids: set[str] = set()
    total_units = 0
    for event_id, quantity in usage_events:
        if not event_id or quantity < 0:
            raise ValueError("Usage events require non-empty event_id and quantity >= 0")
        if event_id not in seen_event_ids:
            seen_event_ids.add(event_id)
            total_units += quantity
    remaining, prev_cap, total_cents = total_units, 0, 0
    for tier in graduated_tiers:
        if remaining <= 0:
            break
        band = remaining if tier.up_to_units is None else max(0, tier.up_to_units - prev_cap)
        billed = min(remaining, band)
        total_cents += billed * tier.unit_price_cents
        remaining -= billed
        prev_cap = prev_cap if tier.up_to_units is None else tier.up_to_units
    return total_units, total_cents
```

## Billing Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Billing modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Billing architectural gates (`subscriptionFsmTerminalCanceledState`, `decimalSecondResolutionProration`, `eventIdDeduplicatedGraduatedTiers`, `noFloatProrationRatioInBillingHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/billing/scripts/check-billing.mjs --json
```

*(If this skill was loaded from `.cursor/skills/billing`, `.claude/skills/billing`, `.windsurf/skills/billing`, or `skills/billing`, replace `.agents/skills/billing` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`billingProrationPyprojectReady`, `targetFilesFound`, `subscriptionFsmTerminalCanceledState`, `decimalSecondResolutionProration`, `eventIdDeduplicatedGraduatedTiers`, `noFloatProrationRatioInBillingHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `billingProrationPyprojectReady`, `targetFilesFound`, `subscriptionFsmTerminalCanceledState`, `decimalSecondResolutionProration`, `eventIdDeduplicatedGraduatedTiers`, or `noFloatProrationRatioInBillingHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Billing manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/billing/scripts/check-billing.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect subscription FSM rules, proration rounding math, usage-event idempotency keys, and invoice immutability guarantees.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/billing/scripts/check-billing.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

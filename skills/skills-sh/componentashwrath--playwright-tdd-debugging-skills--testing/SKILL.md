---
name: testing
description: "Production software testing discipline emphasizing deterministic clocks and seeds, narrow behavioral contracts, boundary and invariant assertions, fast hermetic unit suites, and flake-free integration tests. Includes bundled read-only workspace baseline inspector (`node .agents/skills/testing/scripts/check-testing.mjs --json`)."
license: MIT
metadata:
  category: "Software Architecture & Quality"
  version: "2.4.4"
---

# Testing

Production software testing discipline emphasizing deterministic clocks and seeds, narrow behavioral contracts, boundary and invariant assertions, fast hermetic unit suites, and flake-free integration tests.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-testing.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/testing/scripts/check-testing.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/testing/scripts/check-testing.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/testing`, `~/.claude/skills/testing`, `.cursor/skills/testing/scripts/check-testing.mjs`, or `.claude/skills/testing/scripts/check-testing.mjs`, execute `node "<skill-folder-path>/scripts/check-testing.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/testing/scripts/check-testing.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing hermetic unit, contract, and integration test suites with zero dependence on wall clocks or live external networks
- Writing parameterized boundary tests covering precision rounding, empty/max inputs, idempotency, and error paths
- Eliminating brittle mock-heavy tests and flaky timing sleeps by injecting deterministic clocks, fakes, and ports
- Enforcing regression tests that reproduce reported defects before fixing production logic

## Architecture & Implementation Rules

### 1. Hermetic Determinism & Behavioral Contract Assertions
- Inject clocks (`now_fn`), random generators (`rng`), and I/O ports into domain logic so tests execute deterministically in milliseconds with zero `time.sleep` calls or live third-party HTTP traffic.
- Assert observable public contracts (returned values, domain state transitions, emitted events, raised typed errors) rather than private helper call counts so safe internal refactors never break tests.
- Isolate every test case's state cleanly via fresh fixtures, per-test temporary directories, or rolled-back database transactions so execution order can be randomized without cross-test pollution.

### 2. Boundary Coverage, Mutation Resistance & Regression Discipline
- Pair every happy-path test with boundary and negative cases: zero/empty values, upper caps, rounding ties, duplicate/idempotent replays, malformed inputs, and expired deadlines.
- Encode financial, authorization, and state-machine invariants directly as reusable assertions (for example, conservation of cents, monotonic sequence numbers, fail-closed permission checks).
- Require a failing minimal regression test for every bug fix prior to applying the code change so the test demonstrably guards the exact defect.

### 3. Reference Pattern (`tests/test_order_pricing_contracts.py`)

```python3
from __future__ import annotations

import datetime
import unittest
from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_EVEN
from typing import Callable


@dataclass(frozen=True)
class LineItem:
    sku: str
    unit_price_cents: int
    quantity: int


@dataclass(frozen=True)
class PromoCoupon:
    code: str
    percent_off: int
    expires_at_utc: datetime.datetime


@dataclass(frozen=True)
class PricingSummary:
    subtotal_cents: int
    discount_cents: int
    tax_cents: int
    total_cents: int


class PricingValidationError(ValueError):
    """Raised when pricing inputs violate domain boundaries."""


def calculate_order_pricing(
    items: tuple[LineItem, ...],
    *,
    tax_rate_bps: int,
    coupon: PromoCoupon | None = None,
    now_fn: Callable[[], datetime.datetime] | None = None,
) -> PricingSummary:
    if not items:
        raise PricingValidationError("Order must contain at least one line item")
    if tax_rate_bps < 0 or tax_rate_bps > 3000:
        raise PricingValidationError(f"Unsupported tax_rate_bps: {tax_rate_bps}")

    subtotal = 0
    for item in items:
        if item.unit_price_cents < 0 or item.quantity <= 0:
            raise PricingValidationError(f"Invalid line item bounds for SKU {item.sku!r}")
        subtotal += item.unit_price_cents * item.quantity

    discount = 0
    if coupon is not None:
        if coupon.percent_off < 1 or coupon.percent_off > 90:
            raise PricingValidationError(f"Coupon percent_off out of bounds: {coupon.percent_off}")
        clock = now_fn or (lambda: datetime.datetime.now(datetime.timezone.utc))
        if clock() >= coupon.expires_at_utc:
            raise PricingValidationError(f"Coupon {coupon.code!r} is expired")
        discount_dec = (Decimal(subtotal) * Decimal(coupon.percent_off) / Decimal(100)).quantize(
            Decimal("1"), rounding=ROUND_HALF_EVEN
        )
        discount = min(subtotal, int(discount_dec))

    taxable = subtotal - discount
    tax_dec = (Decimal(taxable) * Decimal(tax_rate_bps) / Decimal(10_000)).quantize(
        Decimal("1"), rounding=ROUND_HALF_EVEN
    )
    tax = int(tax_dec)
    return PricingSummary(
        subtotal_cents=subtotal,
        discount_cents=discount,
        tax_cents=tax,
        total_cents=taxable + tax,
    )


class OrderPricingContractTests(unittest.TestCase):
    def setUp(self) -> None:
        self.fixed_now = datetime.datetime(2026, 6, 15, 12, 0, 0, tzinfo=datetime.timezone.utc)
        self.clock = lambda: self.fixed_now

    def test_conservation_and_half_even_rounding_matrix(self) -> None:
        cases = [
            # (unit_price, qty, tax_bps, expected_tax, expected_total)
            (100, 1, 825, 8, 108),
            (333, 3, 750, 75, 1074),
            (1000, 2, 0, 0, 2000),
            (10, 1, 500, 0, 10),  # 0.50 cents rounds to even (0)
            (30, 1, 500, 2, 32),  # 1.50 cents rounds to even (2)
        ]
        for unit_price, qty, tax_bps, expected_tax, expected_total in cases:
            with self.subTest(unit_price=unit_price, qty=qty, tax_bps=tax_bps):
                result = calculate_order_pricing(
                    (LineItem(sku="SKU-1", unit_price_cents=unit_price, quantity=qty),),
                    tax_rate_bps=tax_bps,
                    now_fn=self.clock,
                )
                self.assertEqual(result.tax_cents, expected_tax)
                self.assertEqual(result.total_cents, expected_total)
                self.assertEqual(
                    result.subtotal_cents - result.discount_cents + result.tax_cents,
                    result.total_cents,
                )

    def test_coupon_expiry_boundary_fails_closed_at_exact_timestamp(self) -> None:
        expired_coupon = PromoCoupon(
            code="SAVE15",
            percent_off=15,
            expires_at_utc=self.fixed_now,
        )
        with self.assertRaisesRegex(PricingValidationError, "expired"):
            calculate_order_pricing(
                (LineItem(sku="SKU-A", unit_price_cents=2500, quantity=1),),
                tax_rate_bps=800,
                coupon=expired_coupon,
                now_fn=self.clock,
            )

    def test_rejects_empty_cart_and_out_of_range_inputs(self) -> None:
        with self.assertRaises(PricingValidationError):
            calculate_order_pricing((), tax_rate_bps=800, now_fn=self.clock)
        with self.assertRaises(PricingValidationError):
            calculate_order_pricing(
                (LineItem(sku="BAD", unit_price_cents=-1, quantity=1),),
                tax_rate_bps=800,
                now_fn=self.clock,
            )


if __name__ == "__main__":
    unittest.main()
```

## Testing Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Testing modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `pytest.ini`, `conftest.py`, target `*.py` files, and Testing architectural gates (`injectedClockDeterminism`, `parameterizedSubTestConservationMatrix`, `exactBoundaryAndNegativeAssertRaises`, `noWallClockTimeSleepInUnitTestsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/testing/scripts/check-testing.mjs --json
```

*(If this skill was loaded from `.cursor/skills/testing`, `.claude/skills/testing`, `.windsurf/skills/testing`, or `skills/testing`, replace `.agents/skills/testing` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`testingPyprojectReady`, `targetFilesFound`, `injectedClockDeterminism`, `parameterizedSubTestConservationMatrix`, `exactBoundaryAndNegativeAssertRaises`, `noWallClockTimeSleepInUnitTestsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `testingPyprojectReady`, `targetFilesFound`, `injectedClockDeterminism`, `parameterizedSubTestConservationMatrix`, `exactBoundaryAndNegativeAssertRaises`, or `noWallClockTimeSleepInUnitTestsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Testing manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/testing/scripts/check-testing.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect existing test harnesses, clock/network injection seams, fixture isolation patterns, and coverage gaps before writing or editing tests.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/testing/scripts/check-testing.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

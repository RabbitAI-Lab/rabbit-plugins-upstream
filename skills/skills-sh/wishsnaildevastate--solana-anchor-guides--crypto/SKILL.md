---
name: crypto
description: "Production cryptocurrency market-data and execution engineering enforcing fixed-point Decimal accounting, L2 orderbook slippage bounds, stale-quote circuit breakers, and recvWindow-guarded HMAC-SHA256 API signing."
license: MIT
metadata:
  category: "Web3 And Blockchain"
  version: "2.4.0"
---

# Crypto

Production cryptocurrency market-data and execution engineering enforcing fixed-point Decimal accounting, L2 orderbook slippage bounds, stale-quote circuit breakers, and recvWindow-guarded HMAC-SHA256 API signing.

## When to Use

Apply this skill when working on tasks involving:

- Implementing exact fixed-point `Decimal` orderbook depth walks, VWAP computation, and slippage risk checks
- Signing authenticated cryptocurrency exchange REST API calls with HMAC-SHA256, millisecond timestamps, and `recvWindow`
- Enforcing stale-market-data circuit breakers and bid/ask spread sanity gates prior to automated order routing
- Quantizing order quantities and limit prices strictly to exchange `stepSize` and `tickSize` filters with `ROUND_DOWN`
- Auditing crypto portfolio PnL, fee deduction, and funding-rate ledgers to remove IEEE-754 floating-point drift
- Hardening exchange API key scoping (trade-only permissions, IP allowlists, zero withdrawal rights, secrets rotation)

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-crypto.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/crypto/scripts/check-crypto.mjs --json || node .claude/skills/crypto/scripts/check-crypto.mjs --json || node .cursor/skills/crypto/scripts/check-crypto.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/crypto/scripts/check-crypto.mjs`, `.claude/skills/crypto/scripts/check-crypto.mjs`, or `.cursor/skills/crypto/scripts/check-crypto.mjs`.)*

## Architecture & Implementation Rules

### 1. Exact Fixed-Point Decimal Math & Orderbook Risk Guards
- Represent every asset quantity, quote price, fee rate, and notional balance strictly as `decimal.Decimal` parsed from strings (never `float`); quantize outbound orders to exchange `tickSize`/`stepSize` using `ROUND_DOWN` to avoid insufficient-balance rejections.
- Walk L2 orderbook price levels deterministically before submitting market or marketable-limit orders and abort execution whenever estimated `slippage_bps` exceeds the configured risk ceiling or book depth is insufficient.
- Enforce a stale-quote circuit breaker rejecting any orderbook snapshot or ticker whose exchange event timestamp lags local monotonic/UTC wall time by more than `max_age_ms` (e.g., `2500 ms`).
- Verify basic orderbook invariants (`best_bid < best_ask`, positive prices and sizes, monotonic level ordering) on every WebSocket delta update, triggering a clean REST snapshot resync on sequence gaps.

### 2. Authenticated Exchange Signing, Clock Hygiene & Key Isolation
- Sign authenticated exchange REST payloads using canonical URL-encoded query strings + `timestamp` (UTC ms) + tight `recvWindow` (`<= 5000 ms`) hashed via `hmac.new(secrets, payload, hashlib.sha256).hexdigest()`.
- Load exchange API keys and secrets solely from environment/secrets managers, scoped strictly to read-only or spot/perp trade roles with withdrawal permissions permanently disabled.
- Synchronize trading host clocks continuously via NTP/chrony and monitor exchange `/time` offset so clock skew never triggers `recvWindow` rejections or stale signature replay windows.
- Assign deterministic client order IDs (`newClientOrderId`) on every order placement so timeout recovery queries order status idempotently before deciding whether to cancel or retry.

### 3. Reference Pattern (`src/crypto/orderbook_risk_engine.py`)

```python3
import hashlib
import hmac
import os
import time
from dataclasses import dataclass
from decimal import Decimal, ROUND_DOWN
from typing import Mapping, Sequence
from urllib.parse import urlencode


@dataclass(frozen=True)
class BookLevel:
    price: Decimal
    quantity: Decimal


@dataclass(frozen=True)
class ExecutionQuote:
    filled_qty: Decimal
    vwap: Decimal
    best_price: Decimal
    slippage_bps: Decimal


def quantize_step(value: Decimal, step: Decimal) -> Decimal:
    """Truncate a price or quantity down to the exchange tick/step increment."""
    if step <= 0 or value < 0:
        raise ValueError("value must be >= 0 and step must be > 0")
    return (value / step).to_integral_value(rounding=ROUND_DOWN) * step


def evaluate_buy_slippage(
    asks: Sequence[BookLevel], target_qty: Decimal, snapshot_ts_ms: int, *,
    max_age_ms: int = 2500, max_slippage_bps: Decimal = Decimal("35"), now_ms: int | None = None,
) -> ExecutionQuote:
    """Walk L2 asks using Decimal math, enforcing freshness and slippage ceilings."""
    current_ms = int(time.time() * 1000) if now_ms is None else now_ms
    if current_ms - snapshot_ts_ms > max_age_ms:
        raise RuntimeError(f"Stale orderbook snapshot ({current_ms - snapshot_ts_ms}ms > {max_age_ms}ms)")
    if not asks or target_qty <= 0:
        raise ValueError("asks must be non-empty and target_qty > 0")
    remaining, cost, best_ask = target_qty, Decimal("0"), asks[0].price
    for lvl in asks:
        if lvl.price <= 0 or lvl.quantity <= 0:
            raise ValueError("Corrupt non-positive orderbook level")
        take = min(remaining, lvl.quantity)
        cost += take * lvl.price
        remaining -= take
        if remaining == 0:
            break
    if remaining > 0:
        raise RuntimeError("Insufficient L2 orderbook liquidity for target_qty")
    vwap = cost / target_qty
    slippage_bps = ((vwap - best_ask) / best_ask) * Decimal("10000")
    if slippage_bps > max_slippage_bps:
        raise RuntimeError(f"Slippage {slippage_bps:.2f} bps exceeds limit {max_slippage_bps} bps")
    return ExecutionQuote(filled_qty=target_qty, vwap=vwap, best_price=best_ask, slippage_bps=slippage_bps)


def sign_exchange_query(params: Mapping[str, str], *, recv_window_ms: int = 5000, now_ms: int | None = None) -> str:
    """Attach UTC ms timestamp + recvWindow and sign canonical query via HMAC-SHA256."""
    secrets = env_mapping.get("EXCHANGE_API_SECRET", "")
    if not secrets or not (500 <= recv_window_ms <= 10_000):
        raise RuntimeError("Missing EXCHANGE_API_SECRET or invalid recv_window_ms")
    signed = {**params, "recvWindow": str(recv_window_ms), "timestamp": str(int(time.time() * 1000) if now_ms is None else now_ms)}
    query = urlencode(sorted(signed.items()))
    return f"{query}&signature={hmac.new(secrets.encode('utf-8'), query.encode('utf-8'), hashlib.sha256).hexdigest()}"
```

## Crypto Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Crypto modules, use the bundled read-only workspace inspector to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Crypto architectural gates (`decimalRoundDownStepQuantization`, `snapshotFreshnessAndSlippageBpsCeiling`, `recvWindowBoundedHmacExchangeSigning`, `noBinaryFloatOrderbookMathHygiene`) before modifying files:

```console
node .agents/skills/crypto/scripts/check-crypto.mjs --json
```

*(If loaded from `.cursor/skills/crypto` or `.claude/skills/crypto`, run the corresponding `scripts/check-crypto.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`cryptoRiskEnginePyprojectReady`, `targetFilesFound`, `decimalRoundDownStepQuantization`, `snapshotFreshnessAndSlippageBpsCeiling`, `recvWindowBoundedHmacExchangeSigning`, `noBinaryFloatOrderbookMathHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `cryptoRiskEnginePyprojectReady`, `targetFilesFound`, `decimalRoundDownStepQuantization`, `snapshotFreshnessAndSlippageBpsCeiling`, `recvWindowBoundedHmacExchangeSigning`, or `noBinaryFloatOrderbookMathHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Crypto manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect decimal precision handling, orderbook freshness thresholds, and exchange API signing parameters before modifying execution paths. Run `node .agents/skills/crypto/scripts/check-crypto.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/crypto/scripts/check-crypto.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

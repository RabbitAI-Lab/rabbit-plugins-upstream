# Crypto — Detailed Architecture Guide (Python / Decimal Orderbook Risk Engine, Slippage Bounds & HMAC-SHA256 Exchange Signing)

## 1. Exact Fixed-Point Decimal Math & Orderbook Risk Guards

- Represent every asset quantity, quote price, fee rate, and notional balance strictly as `decimal.Decimal` parsed from strings (never `float`); quantize outbound orders to exchange `tickSize`/`stepSize` using `ROUND_DOWN` to avoid insufficient-balance rejections.
- Walk L2 orderbook price levels deterministically before submitting market or marketable-limit orders and abort execution whenever estimated `slippage_bps` exceeds the configured risk ceiling or book depth is insufficient.
- Enforce a stale-quote circuit breaker rejecting any orderbook snapshot or ticker whose exchange event timestamp lags local monotonic/UTC wall time by more than `max_age_ms` (e.g., `2500 ms`).
- Verify basic orderbook invariants (`best_bid < best_ask`, positive prices and sizes, monotonic level ordering) on every WebSocket delta update, triggering a clean REST snapshot resync on sequence gaps.
- Store exchange fills, maker/taker commissions, and realized PnL in append-only double-entry ledger rows keyed by `(exchange, symbol, trade_id)` so WebSocket reconnect replays never double-count balances.
- Cap maximum single-order notional value and rolling per-minute notional spend inside an independent pre-trade risk gate that cannot be bypassed by strategy signals.
- Track symbol metadata (`minQty`, `minNotional`, `pricePrecision`, `quantityPrecision`) refreshed automatically from exchange `/exchangeInfo` endpoints rather than hardcoding static decimals.

## 2. Authenticated Exchange Signing, Clock Hygiene & Key Isolation

- Sign authenticated exchange REST payloads using canonical URL-encoded query strings + `timestamp` (UTC ms) + tight `recvWindow` (`<= 5000 ms`) hashed via `hmac.new(secret, payload, hashlib.sha256).hexdigest()`.
- Load exchange API keys and secrets solely from environment/secret managers, scoped strictly to read-only or spot/perp trade roles with withdrawal permissions permanently disabled.
- Synchronize trading host clocks continuously via NTP/chrony and monitor exchange `/time` offset so clock skew never triggers `recvWindow` rejections or stale signature replay windows.
- Assign deterministic client order IDs (`newClientOrderId`) on every order placement so timeout recovery queries order status idempotently before deciding whether to cancel or retry.
- Respect exchange weight-based rate-limit response headers (`X-MBX-USED-WEIGHT-1M` or equivalent) with proactive local token buckets so burst traffic never triggers IP bans.
- Separate private custody / cold-storage signing keys physically from hot market-data and execution microservices; never bundle mnemonic phrases or raw private keys in runtime containers.
- Record immutable pre-trade quotes alongside post-trade fill prices to measure realized implementation shortfall and exchange latency regressions continuously.

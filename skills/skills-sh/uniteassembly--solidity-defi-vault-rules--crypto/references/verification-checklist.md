# Crypto — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] All prices, quantities, fees, and slippage calculations use string-parsed `Decimal` with zero `float` conversions.
- [ ] Outbound prices and quantities quantize cleanly to exchange `tickSize`/`stepSize` via `ROUND_DOWN`.
- [ ] Orderbook snapshots fail closed whenever `now_ms - snapshot_ts_ms > max_age_ms` or depth is insufficient.
- [ ] Authenticated exchange requests enforce bounded `recvWindow` (`<= 5000 ms`) and load `EXCHANGE_API_SECRET` from environment variables.
- [ ] Exchange API keys used by execution services have withdrawal permissions explicitly disabled.

## 2. Runtime & Reliability Verification

- [ ] Unit tests prove exact `Decimal` VWAP and `slippage_bps` outputs across multi-level L2 books with zero float rounding drift.
- [ ] Injecting a snapshot older than `max_age_ms` or exceeding `max_slippage_bps` aborts execution before request signing.
- [ ] Canonical HMAC-SHA256 signatures match reference exchange test vectors with sorted query parameter ordering.

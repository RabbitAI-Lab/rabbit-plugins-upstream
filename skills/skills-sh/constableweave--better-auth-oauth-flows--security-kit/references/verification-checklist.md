# Security Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Egress validator restricts scheme to `https`, allowlists port `443`, rejects URL userinfo, and enforces `ipaddress.ip_address(...).is_global` on every DNS record.
- [ ] Webhook verification validates raw bytes over `{timestamp}.{raw_body}` via `hmac.compare_digest` with a `<= 300s` skew window.
- [ ] HTTP client disables automatic redirects unless each hop re-runs `validate_egress_url` and pins the resolved address.

## 2. Runtime & Reliability Verification

- [ ] Unit tests feeding non-HTTPS schemes, embedded credentials, and non-global resolved addresses raise `SecurityViolationError` fail-closed.
- [ ] Replay tests with timestamps skewed beyond `MAX_REPLAY_SKEW_SECONDS` or single-bit signature flips reject cleanly.
- [ ] Verification failures emit structured audit codes with zero leakage of `signing_secret` bytes.

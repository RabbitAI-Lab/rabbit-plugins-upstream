# Security Kit — Detailed Architecture Guide (Python / SSRF DNS-Pinning Egress Guard, Constant-Time HMAC & Replay Protection)

## 1. Fail-Closed SSRF Egress Validation & DNS Rebinding Defense

- Reject any outbound target URL whose scheme is not `https`, whose port is outside an explicit allowlist (`443`), or whose URL carries embedded userinfo credentials.
- Resolve every target hostname via `socket.getaddrinfo` and verify EVERY returned IPv4/IPv6 record satisfies `ipaddress.ip_address(raw).is_global` (blocking loopback, RFC1918 private, link-local metadata, CGNAT, and multicast ranges).
- Pin the validated resolved IP onto the HTTP connection transport and disable automatic redirect following unless every `Location` hop passes the exact same DNS + IP egress check.
- Never rely on regex blocklists over hostnames alone because DNS A/AAAA records, octal IP encodings, and IPv4-mapped IPv6 addresses trivially bypass string checks.
- Enforce tight connect/read timeouts and maximum response byte ceilings on outbound fetchers so tarpit endpoints cannot exhaust worker threads.

## 2. Constant-Time Webhook Authentication & Replay Window Enforcement

- Compute expected webhook signatures over `{timestamp}.{raw_body}` using `hmac.new(..., hashlib.sha256).hexdigest()` and compare exclusively with `hmac.compare_digest` to prevent timing side-channels.
- Reject webhook deliveries whose Unix timestamp drifts outside a strict symmetric replay window (`+/- 300s`) and record processed delivery IDs to block replay inside that window.
- Load signing keys solely from runtime secret storage with dual-key rotation support so key rollovers occur with zero downtime and zero hardcoded literals.
- Bind verification strictly to the raw unmodified HTTP request body bytes before JSON decoding or whitespace normalization.
- Log verification failures with structured reason codes (`expired_timestamp`, `signature_mismatch`, `non_global_egress`) without logging raw secret material.

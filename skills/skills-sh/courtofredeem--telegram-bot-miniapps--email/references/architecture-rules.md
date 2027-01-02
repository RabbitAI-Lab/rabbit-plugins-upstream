# Email — Detailed Architecture Guide (TypeScript / Transactional Email, SPF/DKIM/DMARC Alignment & Bounce Suppression)

## 1. SPF/DKIM/DMARC Domain Alignment & Sender Reputation Isolation

- Align the visible RFC 5322 `From` domain with both the DKIM `d=` signing domain and the envelope `Return-Path` subdomain so strict DMARC (`p=reject; adkim=s; aspf=s`) passes across major mailbox providers.
- Separate transactional traffic (`tx.<sending-domain>`) from promotional broadcasts (`news.<sending-domain>`) across distinct subdomains and sending pools so marketing complaints never throttle OTP or billing receipts.
- Sanitize all interpolated header fields (`Subject`, `Reply-To`, display names) by rejecting CR/LF (`\r`, `\n`) characters to eliminate SMTP header injection.
- Attach RFC 8058 `List-Unsubscribe` (HTTPS endpoint) and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` headers on every non-critical notification stream, honoring opt-outs within seconds.
- Sign outbound messages with 2048-bit RSA or Ed25519 DKIM selectors rotated on a scheduled cadence (`s1`, `s2`) while keeping retiring public DNS TXT records published for 14 days for in-flight retries.
- Monitor DMARC aggregate (`rua`) XML reports daily to detect unauthorized shadow senders or misconfigured SaaS relays before moving from `p=quarantine` to `p=reject`.
- Enforce TLS (`STARTTLS` with MTA-STS and TLS-RPT DNS policies) on outbound SMTP relays to prevent passive downgrade attacks during transport.

## 2. Suppression Lists, Idempotent Dispatch & Multipart Accessibility

- Check a durable recipient suppression store (`hard_bounce`, `spam_complaint`, `unsubscribed`) before every provider API call and short-circuit suppressed addresses with structured audit telemetry.
- Derive deterministic `Idempotency-Key` values and RFC 5322 `Message-ID` identifiers from `(templateId, entityId, recipientHash)` so worker crashes and queue retries never double-email customers.
- Ship every HTML email paired with a complete, readable `text/plain` alternative generated from the same structured model to improve spam-filter scoring and plain-text client rendering.
- Process provider webhook events (`bounce`, `complaint`, `delivery`, `deferred`) asynchronously with HMAC signature verification and immediate suppression persistence on permanent `5xx` SMTP bounces.
- Keep transactional email templates self-contained with inline CSS, explicit width constraints (`600px`), and zero JavaScript or external webfont blocking so dark-mode and Outlook clients render legibly.
- Cap outbound dispatch concurrency per provider rate limit and retry only transient `429`/`5xx` API errors with jittered exponential backoff; never retry `4xx` malformed recipient failures.
- Hash recipient identifiers in operational logs (SHA-256 + per-env salt) so observability pipelines track deliverability rates without retaining raw customer PII in log indexes.

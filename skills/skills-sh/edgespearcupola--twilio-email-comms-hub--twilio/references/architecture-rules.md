# Twilio — Detailed Architecture Guide (Python / Twilio REST & TwiML, X-Twilio-Signature HMAC-SHA1 & E.164 Opt-Out Compliance)

## 1. Fail-Closed Signature Validation, E.164 Hygiene & TwiML Escaping

- Verify `X-Twilio-Signature` on every inbound SMS, Voice, and StatusCallback endpoint using Twilio's exact sorted-POST-parameter HMAC-SHA1 Base64 formula compared via `hmac.compare_digest` with `os.environ["TWILIO_AUTH_TOKEN"]`.
- Reconstruct the exact external HTTPS URL (scheme, host, path, and query string as configured in Twilio Console) behind reverse proxies rather than hashing internal HTTP loopback URLs.
- Normalize and reject any destination phone number failing strict E.164 validation (`^\+[1-9]\d{7,14}$`) before invoking Twilio REST APIs or persisting consent records.
- Construct TwiML XML documents through an explicit XML serializer or `xml.sax.saxutils.escape` so user-supplied SMS text can never break out of `<Message>` or inject rogue `<Dial>` / `<Redirect>` verbs.
- Never log raw `TWILIO_AUTH_TOKEN`, API Key secrets, or unmasked customer phone numbers in application logs; emit `MessageSid`/`CallSid` plus hashed destination identifiers for tracing.
- Return valid HTTP `200` empty `<Response/>` TwiML promptly (`< 5s`) and hand off heavy database writes or LLM replies to background workers so Twilio does not trigger duplicate webhook retries.
- Pin explicit HTTP timeouts and exponential backoff strictly on `429` / `5xx` Twilio REST responses while deduplicating outbound sends with per-event idempotency records.

## 2. Opt-Out Governance, Toll-Fraud Defenses & Status Callback Audits

- Honor carrier and regulatory opt-out keywords (`STOP`, `STOPALL`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`) case-insensitively and persist opt-out flags before suppressing all non-mandatory outbound messages.
- Guard OTP and SMS-verification endpoints with per-IP, per-account, and per-prefix velocity caps plus geo-permission allowlists to neutralize international SMS-pumping toll fraud.
- Route production SMS through a Twilio Messaging Service with sticky sender pools, smart encoding, and explicit `StatusCallback` URLs to track `queued` -> `sent` -> `delivered` | `undelivered` error codes (`30003`-`30008`).
- Separate Twilio Verify (dedicated OTP verification service) from generic Programmable Messaging so OTP codes never appear in application message-body logs.
- Monitor carrier error-code spikes (`30007` carrier filtering, `30034` unregistered A2P 10DLC number) via automated alerts so deliverability regressions surface within minutes.
- Use Twilio API Keys (`SK...` loaded from secret storage) instead of the master Account Auth Token for outbound REST workers so credentials rotate cleanly per service.
- Verify webhook fallback URLs in Twilio Console point to an independent degraded-mode handler returning polite TwiML rather than dropping live customer voice calls.

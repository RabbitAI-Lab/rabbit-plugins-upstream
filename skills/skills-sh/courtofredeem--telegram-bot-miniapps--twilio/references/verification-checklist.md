# Twilio — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `X-Twilio-Signature` verification runs in constant time (`hmac.compare_digest`) using `TWILIO_AUTH_TOKEN` from environment variables.
- [ ] Public HTTPS webhook URL reconstruction preserves exact scheme, hostname, path, and query string behind load balancers.
- [ ] All inbound and outbound phone numbers pass strict E.164 validation (`^\+[1-9]\d{7,14}$`) prior to storage or dispatch.
- [ ] Carrier opt-out keywords (`STOP`, `STOPALL`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`) persist durable suppression flags immediately.
- [ ] Every TwiML `<Response>` body passes through XML escaping (`xml.sax.saxutils.escape`) with length ceilings enforced.

## 2. Runtime & Reliability Verification

- [ ] Forged or modified POST parameters fail closed with HTTP `403` before any SMS processing logic runs.
- [ ] Inbound messages containing `<Redirect>/malicious-hook</Redirect>` render harmlessly escaped inside `<Message>`.
- [ ] Sending `stop` in mixed case returns opt-out confirmation TwiML and blocks subsequent non-transactional alerts to that E.164 number.

# Email — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Visible `From` domain aligns strictly with the DKIM signing domain (`d=`) and envelope bounce domain.
- [ ] Outbound mailer checks hard-bounce, complaint, and unsubscribe suppression state prior to every API dispatch.
- [ ] Non-critical notification streams attach RFC 8058 `List-Unsubscribe` (HTTPS) and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` headers.
- [ ] All header inputs (`Subject`, `From`, `To`, `Reply-To`) reject CR/LF and NUL bytes to prevent SMTP header injection.
- [ ] Idempotency keys and `Message-ID` headers are deterministically derived and provider secrets load solely from environment variables.

## 2. Runtime & Reliability Verification

- [ ] Sending a test message through the relay passes SPF, DKIM, and DMARC alignment checks in raw message headers.
- [ ] Replaying an identical `eventId` emits the exact same `Idempotency-Key` without triggering duplicate customer delivery.
- [ ] Hard-bounced or opted-out recipients return `status: 'suppressed'` without making any outbound HTTP relay call.

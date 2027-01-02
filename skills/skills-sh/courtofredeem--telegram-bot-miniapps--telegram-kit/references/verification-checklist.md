# Telegram Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Webhook entrypoint validates `X-Telegram-Bot-Api-Secret-Token` with length-checked `crypto.timingSafeEqual`.
- [ ] Mini App auth verifies sorted `initData` pairs via `HMAC_SHA256('WebAppData', botToken)` and rejects `auth_date` older than `300s`.
- [ ] Mutating handlers claim unique `update_id` keys before executing side effects and scrub `botToken` from error logs.

## 2. Runtime & Reliability Verification

- [ ] Requests missing or forging `X-Telegram-Bot-Api-Secret-Token` reject with HTTP `401`/`403` before JSON dispatch.
- [ ] Tampered `initData` fields or stale `auth_date` fixtures throw deterministically in `verifyMiniAppInitData`.
- [ ] Delivering the same `update_id` twice returns `'duplicate'` on attempt #2 without re-running `onCommand`.

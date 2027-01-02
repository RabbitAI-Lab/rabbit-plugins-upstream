# Telegram Kit — Detailed Architecture Guide (TypeScript / Telegram Webhook Verification, Mini App WebAppData HMAC & Update Dedup)

## 1. Constant-Time Webhook Secret & Mini App `WebAppData` Verification

- Configure `setWebhook` with a high-entropy `secret_token` and verify the incoming `X-Telegram-Bot-Api-Secret-Token` header using `crypto.timingSafeEqual` before parsing update JSON.
- Authenticate Telegram Mini App `initData` strictly on the backend: sort all non-`hash` URLSearchParams pairs alphabetically (`key=value` joined by `\n`), derive `secret = HMAC_SHA256('WebAppData', botToken)`, and verify `HMAC_SHA256(secret, dataCheckString)` via `timingSafeEqual`.
- Enforce a tight `auth_date` freshness window (`<= 300s`) on verified Mini App `initData` payloads so captured session strings cannot be replayed indefinitely.
- Never trust client-supplied `window.Telegram.WebApp.initDataUnsafe` fields for billing, authorization, or account linking without backend cryptographic verification.
- Return HTTP `200` within Telegram's webhook timeout budget by acknowledging quickly and dispatching heavy media or LLM operations onto a bounded background queue.

## 2. Idempotent `update_id` Deduplication & Per-Chat Throttling

- Persist processed integer `update_id` values in a bounded TTL store or unique table before running mutating commands so Telegram webhook retries never charge users or send duplicate messages twice.
- Throttle outbound `sendMessage` calls per chat (`<= 1 msg/sec` per private chat, `<= 20 msg/min` per group) and honor `429` `parameters.retry_after` responses automatically.
- Escape untrusted text strictly when using `HTML` or `MarkdownV2` `parse_mode` so user display names or special characters never break message delivery with HTTP `400` parse errors.
- Register explicit `allowed_updates` on `setWebhook` so the server only receives update types the bot actually handles.
- Keep `TELEGRAM_BOT_TOKEN` isolated inside server runtime secrets and scrub token substrings from outbound HTTP error logs.

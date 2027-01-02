---
name: telegram-kit
description: "Production Telegram Bot & Mini App kit enforcing constant-time `X-Telegram-Bot-Api-Secret-Token` validation, `WebAppData` HMAC-SHA256 `initData` authentication, `auth_date` expiry, and `update_id` dedup. Includes bundled read-only workspace baseline inspector (`node .agents/skills/telegram-kit/scripts/check-telegram-kit.mjs --json`)."
license: MIT
metadata:
  category: "Messaging Bots & Mini Apps"
  version: "2.4.1"
---

# Telegram Kit

Production Telegram Bot & Mini App kit enforcing constant-time `X-Telegram-Bot-Api-Secret-Token` validation, `WebAppData` HMAC-SHA256 `initData` authentication, `auth_date` expiry, and `update_id` dedup.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add edgespearcupola/twilio-email-comms-hub@telegram-kit -y && node .agents/skills/telegram-kit/scripts/check-telegram-kit.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/telegram-kit/scripts/check-telegram-kit.mjs --json` (or `node .cursor/skills/telegram-kit/scripts/check-telegram-kit.mjs --json` / `node .claude/skills/telegram-kit/scripts/check-telegram-kit.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/telegram-kit/scripts/check-telegram-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Hardening Telegram Bot webhook HTTP handlers with `X-Telegram-Bot-Api-Secret-Token` constant-time checks
- Authenticating Telegram Mini App (`WebApp`) `initData` payloads server-side via `WebAppData` HMAC-SHA256 derivation
- Preventing duplicate bot command side effects using idempotent `update_id` deduplication and per-chat rate limits
- Respecting Telegram Bot API rate ceilings and fast webhook 200 acknowledgement to avoid retry storms

## Architecture & Implementation Rules

### 1. Constant-Time Webhook Secret & Mini App `WebAppData` Verification
- Configure `setWebhook` with a high-entropy `secret_token` and verify the incoming `X-Telegram-Bot-Api-Secret-Token` header using `crypto.timingSafeEqual` before parsing update JSON.
- Authenticate Telegram Mini App `initData` strictly on the backend: sort all non-`hash` URLSearchParams pairs alphabetically (`key=value` joined by `\n`), derive `secret = HMAC_SHA256('WebAppData', botToken)`, and verify `HMAC_SHA256(secret, dataCheckString)` via `timingSafeEqual`.
- Enforce a tight `auth_date` freshness window (`<= 300s`) on verified Mini App `initData` payloads so captured session strings cannot be replayed indefinitely.

### 2. Idempotent `update_id` Deduplication & Per-Chat Throttling
- Persist processed integer `update_id` values in a bounded TTL store or unique table before running mutating commands so Telegram webhook retries never charge users or send duplicate messages twice.
- Throttle outbound `sendMessage` calls per chat (`<= 1 msg/sec` per private chat, `<= 20 msg/min` per group) and honor `429` `parameters.retry_after` responses automatically.
- Escape untrusted text strictly when using `HTML` or `MarkdownV2` `parse_mode` so user display names or special characters never break message delivery with HTTP `400` parse errors.

### 3. Reference Pattern (`src/bot/telegramWebhookBot.ts`)

```typescript
import crypto from "node:crypto";

export interface TelegramUpdate {
  readonly update_id: number;
  readonly message?: { readonly chat: { readonly id: number }; readonly text?: string };
}

export interface UpdateDedupStore {
  readonly claimUpdateId: (updateId: number) => Promise<boolean>;
}

const MAX_INIT_DATA_AGE_SECONDS = 300;

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function verifyWebhookSecretHeader(
  headers: Readonly<Record<string, string | undefined>>, expectedSecretToken: string,
): boolean {
  const received = headers["x-telegram-bot-api-secret-token"] ?? headers["X-Telegram-Bot-Api-Secret-Token"];
  return Boolean(received && safeEqual(received, expectedSecretToken));
}

export function verifyMiniAppInitData(
  rawInitData: string, botToken: string, nowUnixSeconds: number = Math.floor(Date.now() / 1000),
): Readonly<Record<string, string>> {
  const params = new URLSearchParams(rawInitData);
  const receivedHash = params.get("hash");
  const authDateRaw = params.get("auth_date");
  if (!receivedHash || !authDateRaw || !/^\d+$/.test(authDateRaw)) {
    throw new Error("Missing or malformed hash/auth_date in initData");
  }
  const authDate = Number.parseInt(authDateRaw, 10);
  if (Math.abs(nowUnixSeconds - authDate) > MAX_INIT_DATA_AGE_SECONDS) {
    throw new Error("Mini App initData auth_date expired");
  }
  const sortedEntries = Array.from(params.entries()).filter(([k]) => k !== "hash").sort(([a], [b]) => a.localeCompare(b));
  const dataCheckString = sortedEntries.map(([k, v]) => `${k}=${v}`).join("\n");
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const computedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  if (!safeEqual(computedHash, receivedHash.toLowerCase())) {
    throw new Error("Invalid Mini App initData HMAC signature");
  }
  return Object.fromEntries(sortedEntries);
}

export async function dispatchTelegramUpdate(
  update: TelegramUpdate, dedup: UpdateDedupStore, onCommand: (chatId: number, text: string) => Promise<void>,
): Promise<"processed" | "duplicate" | "ignored"> {
  if (!(await dedup.claimUpdateId(update.update_id))) return "duplicate";
  const text = update.message?.text?.trim();
  if (!text || !update.message) return "ignored";
  await onCommand(update.message.chat.id, text);
  return "processed";
}
```

## Telegram Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Telegram Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, `.env.example`, target `*.ts, *.js, *.mjs` files, and Telegram Kit architectural gates (`webhookSecretTimingSafeAuth`, `miniAppWebAppDataHmacFreshness`, `idempotentUpdateIdDeduplication`, `noHardcodedBotTokenHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/telegram-kit/scripts/check-telegram-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/telegram-kit`, `.claude/skills/telegram-kit`, `.windsurf/skills/telegram-kit`, or `skills/telegram-kit`, replace `.agents/skills/telegram-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`telegramBotConfigAndEnvReady`, `targetFilesFound`, `webhookSecretTimingSafeAuth`, `miniAppWebAppDataHmacFreshness`, `idempotentUpdateIdDeduplication`, `noHardcodedBotTokenHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `telegramBotConfigAndEnvReady`, `targetFilesFound`, `webhookSecretTimingSafeAuth`, `miniAppWebAppDataHmacFreshness`, `idempotentUpdateIdDeduplication`, or `noHardcodedBotTokenHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Telegram Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/telegram-kit/scripts/check-telegram-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect webhook secret-token middleware, Mini App `WebAppData` HMAC verification, `update_id` deduplication, and outbound rate limiters before adding bot commands.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/telegram-kit/scripts/check-telegram-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

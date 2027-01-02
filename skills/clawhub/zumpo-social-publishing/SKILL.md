---
name: zumpo-social-publishing
description: Draft, validate and schedule social posts with Zumpo MCP, SDK or CLI. Use for account selection, media uploads, approval before publishing, retries and delivery checks.
homepage: https://zumpo.io
license: MIT-0
compatibility: Claude Code, Cursor, GitHub Copilot, Codex, OpenAI Agents
---

# Zumpo Social Publishing

Use this skill whenever the user asks to draft, validate, schedule, queue,
publish, or retry social media content through [Zumpo](https://zumpo.io).

## Surface Selection

- **Hosted MCP (`https://api.zumpo.io/mcp`)**: Preferred for interactive AI
  assistants. Authenticates via OAuth 2.1 (`zmcp_at_...`). Core publishing tools
  are exposed directly (`accounts_list`, `profiles_list`, `posts_list`,
  `posts_get`, `posts_create`, `posts_update`, `posts_delete`,
  `posts_publish_now`, `posts_retry`, `posts_list_failed`, `media_upload_link`,
  `media_complete_upload`) plus `search_tools`, `call_tool`, and `confirm_action`.
- **CLI (`@zumpo/cli`)**: Preferred in shell workflows and local media uploads
  (`zumpo media:upload-file <path>`). Uses `ZUMPO_API_KEY` (`sk_...`).
- **SDK (`@zumpo/sdk`)**: Preferred when writing application code against
  `https://api.zumpo.io/v1/*`.

## Core Safety and Idempotency Rules

1. **Discover real connected accounts first.** Call `profiles_list` and
   `accounts_list` (or `zumpo profiles:list` / `zumpo accounts:list`) before
   drafting a post. Never guess `accountId` or `profileId` values.
2. **Validate before submitting.** Discover and call `validatePostLength` and
   `validatePost` (via MCP `call_tool` or REST `POST /v1/validate/*`) to catch
   character-limit, media-count, aspect-ratio, or platform capability errors
   before creating the post.
3. **Always enforce MCP write confirmation.** On `https://api.zumpo.io/mcp`,
   every write (`posts_create`, `posts_update`, `posts_publish_now`,
   `posts_retry`, `posts_delete`) returns a draft preview with a single-use
   `confirmation_id` (`mcpc_...`, valid for 10 minutes).
   - Posts are sensitive writes: the draft includes a **`review_url`**
     (`/oauth/review?id=mcpc_...`). Present the preview and `review_url` to the
     user and wait until they approve in the Zumpo panel before calling
     `confirm_action`.
4. **Always use idempotency keys on retries.** For REST/SDK/CLI writes, send a
   stable `Idempotency-Key` header (or `--idempotency-key <key>` in CLI) so
   network retries never double-publish.
5. **Respect draft safety and X billing.** Create drafts (`isDraft: true`) or
   enable Read-Only MCP consent when auditing before going live. Remember that
   live X (Twitter) publishing draws down prepaid balance (`GET /v1/billing`);
   insufficient balance returns `insufficient_balance` for X only and never
   blocks other platforms.

## Standard Publishing Workflow

### 1. Inspect Profiles, Accounts, and Queues

MCP tools:
- `profiles_list`
- `accounts_list`
- `call_tool` -> `listQueues` (to reuse an existing schedule queue)
- `call_tool` -> `getPlatformCapabilities` (to verify per-platform constraints)

### 2. Upload Local Media (2-Step Presigned Flow)

Via MCP:
1. Call `media_upload_link` (maps to `getMediaPresignedUrl`) with filename,
   `contentType`, and size, then confirm via `confirm_action`.
2. Upload the binary file directly to the returned presigned PUT URL.
3. Call `media_complete_upload` (`completeMedia`) and confirm via `confirm_action`
   to obtain the usable `mediaId`.

Via `@zumpo/cli` (single command wrapper):
```bash
zumpo media:upload-file ./launch-card.png
```

### 3. Validate Platform Specs

Via MCP `call_tool`:
- `validatePostLength` with the post copy and target platforms.
- `validatePost` with the full draft payload (`content`, `mediaIds`, `platforms`).

### 4. Create, Schedule, or Publish

Via MCP:
1. Call `posts_create` with `content`, `mediaIds` (if any), `platforms` array
   (`[{ platform, accountId }]`), and either `scheduledFor` (ISO-8601 UTC),
   `queueId`, or `publishNow: true` (or omit for draft).
2. Share the returned preview and `review_url` with the user.
3. After the user confirms approval in the panel, call
   `confirm_action({ confirmation_id: "mcpc_..." })`.

Via `@zumpo/sdk` (TypeScript):
```ts
import { ZumpoClient } from '@zumpo/sdk';

const zumpo = new ZumpoClient({
  apiKey: process.env.ZUMPO_API_KEY!, // scoped API key (sk_...)
});

const post = await zumpo.request('POST', '/v1/posts', {
  headers: { 'Idempotency-Key': 'launch-2026-12-20-v1' },
  body: {
    content: 'Shipped unified webhooks and OAuth 2.1 MCP support.',
    platforms: [
      { platform: 'linkedin', accountId: '<linkedin-account-id>' },
      { platform: 'bluesky', accountId: '<bluesky-account-id>' },
    ],
    scheduledFor: '2026-12-20T15:00:00Z',
  },
});
```

Via `@zumpo/cli`:
```bash
zumpo posts:create \
  --idempotency-key launch-2026-12-20-v1 \
  --content "Shipped unified webhooks and OAuth 2.1 MCP support." \
  --mediaIds '["<mediaId>"]' \
  --platforms '[{"platform":"linkedin","accountId":"<accountId>"}]' \
  --scheduledFor "2026-12-20T15:00:00Z"
```

### 5. Follow Delivery and Retry Failed Targets

- Check post status with `posts_get` or list failures via `posts_list_failed`.
- Retry failed targets with `posts_retry` (draft -> approve -> `confirm_action`).
- For production automation, subscribe to `post.published`, `post.failed`, and
  `post.platform.failed` webhooks instead of polling.

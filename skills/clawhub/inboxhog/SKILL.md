---
name: inboxhog
description: Schedule Instagram Reels, manage Comment-to-DM AI Closer automations, review draft DMs, and export captured contacts using the inboxhog@0.2.2 CLI or Remote MCP server.
---

# InboxHog Agent Workflow Skill (`inboxhog@0.2.2`)

Use the pinned `npx inboxhog@0.2.2` CLI (or the Remote MCP endpoint `/api/mcp`) instead of crafting raw HTTP requests.
Never paste or request raw API tokens in chat — authenticate once via browser OAuth 2.1 + PKCE (`npx inboxhog@0.2.2 login`). OAuth session tokens are stored locally by the CLI with owner-only file permissions.

## Local CLI Workflow (Claude Code, Cursor, OpenClaw, Codex, Antigravity)

1. **Authenticate, inspect session, or log out:**
   ```bash
   npx inboxhog@0.2.2 login
   # or self-hosted: npx inboxhog@0.2.2 login --url https://hog.yourdomain.com
   npx inboxhog@0.2.2 whoami --json
   npx inboxhog@0.2.2 logout --json
   ```
2. **Discover available commands & flags:**
   ```bash
   npx inboxhog@0.2.2 --help
   npx inboxhog@0.2.2 --version
   npx inboxhog@0.2.2 reels:schedule --help
   ```
3. **Check 24h Reel-to-Lead outcomes & active account health:**
   ```bash
   npx inboxhog@0.2.2 stats:daily --json
   ```
4. **List or create Automations (aliases: `automations:list`, `automations:create`):**
   ```bash
   npx inboxhog@0.2.2 playbooks:list --json
   npx inboxhog@0.2.2 automations:create \
     --name "Guide Drop" \
     --keyword "GUIDE,LINK" \
     --offer "https://yourbrand.com/guide" \
     --mode draft_approve \
     --json
   ```
5. **Upload (≤100 MB MP4) and schedule a Reel (`--at` requires timezone offset):**
   ```bash
   npx inboxhog@0.2.2 reels:schedule \
     --video ./reel.mp4 \
     --caption "Comment GUIDE below" \
     --at "2026-12-26T14:00:00Z" \
     --playbook <playbook_uuid> \
     --json
   ```
6. **Inspect inbox threads and load messages:**
   ```bash
   npx inboxhog@0.2.2 inbox:list --status pending_drafts --json
   npx inboxhog@0.2.2 inbox:list --conversation <conversation_uuid> --json
   ```
7. **Approve, edit+approve, or send a manual DM (24h DM / 7d comment window):**
   ```bash
   # Approve latest pending AI draft
   npx inboxhog@0.2.2 inbox:reply --conversation <conversation_uuid> --approve --json
   # Edit and approve the pending draft in a single call
   npx inboxhog@0.2.2 inbox:reply --conversation <conversation_uuid> --approve --text "Updated copy + approved link!" --json
   # Send a manual reply (auto-pauses AI for that thread)
   npx inboxhog@0.2.2 inbox:reply --conversation <conversation_uuid> --text "Happy to help!" --json
   ```
8. **Export qualified contacts (defaults to CSV; pass `--format json` or `--json` for JSON):**
   ```bash
   npx inboxhog@0.2.2 leads:export --intent hot --format csv
   npx inboxhog@0.2.2 leads:export --intent hot --format json
   ```

## Remote MCP Server (ChatGPT, Claude Web, Cursor, Antigravity)

Point any OAuth 2.1-capable MCP client to:
`https://inboxhog.com/api/mcp`

> **Strict schemas:** Every tool validates inputs with Zod `.strict()` (`additionalProperties: false`). Unknown keys fail with JSON-RPC `-32602`. All requests require the `mcp:tools` scope **plus** the tool-specific scope below.

Available tools (8):
- `list_playbooks` (`playbooks:write` or `inbox:read`)
- `create_or_update_playbook` (`playbooks:write`)
- `presign_media_upload` (`reels:write` — **strictly `mimeType: "video/mp4"`**, max 100 MB)
- `schedule_instagram_reel` (`reels:write` — pass `objectKey` as `mediaObjectKey`)
- `list_inbox_conversations` (`inbox:read` — supports `status` and `conversationId`)
- `approve_or_send_dm` (`inbox:write` — pass `approve: true` + `text` to edit & approve in one call)
- `list_leads` (`leads:read` — supports `intent` and `search`)
- `get_daily_lead_report` (`stats:read`)

### Exact 2-Step MCP Reel Upload Recipe
1. Call `presign_media_upload` with `{ "mimeType": "video/mp4", "fileSizeBytes": <exact_bytes> }`.
2. HTTP `PUT` the raw `.mp4` bytes to the returned `uploadUrl` with exact headers `Content-Type: video/mp4` and `Content-Length: <exact_bytes>`.
3. Call `schedule_instagram_reel` passing the returned `objectKey` as `mediaObjectKey` plus `scheduledFor` (ISO-8601 with timezone offset), optional `caption`, `playbookId`, and `socialAccountId`.

During OAuth consent, choose **Connect InboxHog Cloud** or **Use my self-hosted instance** to relay calls through the encrypted Cloud MCP Proxy.

## End-to-End Agent Recipes
1. **Morning Inbox Triage:** Run `stats:daily --json` → `inbox:list --status pending_drafts --json` → inspect each draft and call `inbox:reply --approve` (or `--approve --text` to polish copy).
2. **Reel + Automation Launch Loop:** Run `automations:create --keyword GUIDE --offer https://yourbrand.com/guide --mode draft_approve --json` → copy the returned `playbook.id` → run `reels:schedule --video ./reel.mp4 --at <ISO+tz> --playbook <id> --json`.
3. **Hot-Lead CRM Export:** Run `leads:export --intent hot --format csv > hot-leads.csv` (or call `list_leads` with `{ "intent": "hot" }` in MCP) and summarize contacts with emails captured.

## Agent Error-Recovery Rules
- **`402 plan_upgrade_required`:** Do NOT retry. Tell the user which `required_plan` is needed (Static API Keys / Webhooks require Pro+; BYO AI key requires Agency or self-hosted) and link `upgrade_url` (or `/dashboard/billing`).
- **`409 conflict` (expired 24h DM / 7d comment window or already-handled draft):** Do NOT retry. Explain the Meta window expired or the draft was already processed by a teammate.
- **`429 rate_limited` / `monthly_quota_exceeded`:** Read `Retry-After` / `X-RateLimit-Reset` before retrying RPM limits. For monthly quota limits, notify the user rather than looping.
- **`503 service_unavailable`:** Meta safety circuit breaker may be open (error `368`/`2022`) or upstream R2/QStash is temporarily unavailable. Direct the user to **Dashboard → Accounts** (`/dashboard/accounts`) to check status or resume after cooldown.

## Safety Rules
- Only share URLs explicitly approved in the Automation's `approvedLinks`.
- Start new offers in `--mode draft_approve` before switching to `--mode auto_send`.
- Manual replies automatically pause AI for that thread so humans stay in control.
- Never override `STOP` opt-outs.

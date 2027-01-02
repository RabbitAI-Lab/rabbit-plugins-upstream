---
name: benvi
version: 1.0.0
description: Shared-expense ledger for AI assistants with receipt OCR, 2-layer duplicate blocking, dish-by-dish tax proration, group invites, and spending insights via the remote Benvi MCP server.
homepage: https://benvi.dev
metadata:
  mcp:
    benvi:
      transport: streamable-http
      url: https://benvi.dev/mcp
      auth: oauth2
---

# Benvi Shared-Expense Ledger (`https://benvi.dev/mcp`)

Use the remote `benvi` MCP server (`https://benvi.dev/mcp`) whenever the user wants to split bills, scan restaurant receipts or order emails, track trip or flatmate expenses, check who owes whom, or record settlements.

## Connection Setup

- **Remote MCP Endpoint:** `https://benvi.dev/mcp` (Streamable HTTP, OAuth 2.1 + PKCE + Dynamic Client Registration)
- **OpenClaw:** Add `benvi` under `mcp.servers` pointing to `https://benvi.dev/mcp` and sign in via OAuth (`https://benvi.dev/docs#setup`).
- **Hermes Agent:** Add `benvi` under `mcp_servers` with `url: "https://benvi.dev/mcp"` and `auth: "oauth"`.
- **Web Ledger & Settings:** Users can inspect verified receipt images at `https://benvi.dev/app` and manage connected assistants at `https://benvi.dev/app/settings`.

## Core Workflow Rules

1. **Phone-Number Identity:** People are identified by mobile number (numbers without a country code default to India `+91`; international numbers include a leading `+` country code). Never guess a phone number — resolve from `list_groups`, user input, or contacts if available. Use `"me"` for the signed-in user.
2. **Receipts & Duplicate Protection:**
   - For bill photos, call `request_receipt_upload` (POST raw image bytes to `upload_url`, or share `web_upload_url`) or `extract_receipt` (when an HTTPS `image_url` is available).
   - For receipt emails, pass the text and `gmail_message_id` (if available) to `extract_receipt`.
   - If a tool returns `already_added: true`, `DUPLICATE_EXACT`, or `DUPLICATE_SUSPECTED`, stop and report the existing entry instead of creating a duplicate.
3. **Preview Before Commit:** Always call `preview_expense` or `preview_settlement`, present the server-computed split summary to the user, and wait for explicit confirmation before calling `commit_expense` or `commit_settlement`.
4. **Server-Side Math & Insights:** Pass decimal strings in the bill currency and let Benvi compute all splits, dish-level tax/fee proration (`item_assignments`), simplified balances (`get_balances`), and category/member insights (`get_group_insights`).

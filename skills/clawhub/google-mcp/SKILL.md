---
name: google-mcp
description: "Connect OpenClaw to Google MCP — a hosted remote MCP server with 202 Google tools (201 tools across 9 Google platforms + Google Account) for Google Ads, GA4, Search Console, YouTube, Google Tag Manager, Drive, Calendar, Sheets and Site Verification. All write/delete tools require a preview plus single-use confirm_token, and the console supports one-click revoke-all and a global pause switch. Use when the user wants their AI agent to query or manage Google marketing, analytics, SEO, video, tag manager, Drive files or spreadsheets."
homepage: https://honetrue.top
---

# Google MCP

Google MCP is a hosted remote MCP server (Streamable HTTP) that exposes **202 Google tools** behind a single authorization code:

- **Google Ads (24)** — GAQL queries, campaigns, budgets, ads, keywords, negatives, geo targeting, keyword planning, conversion uploads
- **Google Analytics 4 (40)** — runReport, realtime, batch reports, metadata, Admin API (properties, dimensions, key events, data streams, links)
- **Search Console (12)** — search analytics, URL inspection, sitemaps, sites, mobile-friendly test, Generative AI (AI Overviews / AI Mode) data
- **YouTube (42)** — video upload/manage, captions, comments, playlists, thumbnails, search, YouTube Analytics
- **Google Tag Manager (42)** — accounts, containers, workspaces, tags, triggers, variables, versions, publish/rollback/preview
- **Google Drive (18)**, **Google Calendar (9)**, **Google Sheets (9)**, **Site Verification (5)**, **Google Account (1)**

Full tool list: see [references/tools.md](references/tools.md).

## When to use this skill

Use this skill when the user asks the agent to work with any Google platform above (Google Ads, GA4, Search Console, YouTube, Tag Manager, Drive, Calendar, Sheets) and does not yet have the Google MCP server connected.

## Setup (guide the user)

1. **Create an account** at https://honetrue.top/register?utm_source=clawhub&utm_medium=skill
   - 7-day full-featured free trial; paid plans are available after the trial.
2. In the member center, click **Connect Google account** and approve the OAuth scopes.
3. **Generate an authorization code** (`gmp_...`) and copy it (shown only once).
4. Add the MCP server to OpenClaw:

```bash
openclaw mcp add google-mcp \
  --url https://honetrue.top/mcp \
  --transport streamable-http \
  --header "Authorization=Bearer gmp_your_code"
```

Or in an MCP client JSON config (see [examples/mcp-config.json](examples/mcp-config.json)):

```json
{
  "mcpServers": {
    "google-mcp": {
      "type": "http",
      "url": "https://honetrue.top/mcp",
      "headers": { "Authorization": "Bearer gmp_your_code" }
    }
  }
}
```

Claude Desktop uses the `mcp-remote` stdio bridge: `npx -y mcp-remote https://honetrue.top/mcp --header "Authorization: Bearer gmp_your_code"`.

Never ask the user to paste their `gmp_...` code into public chats or commit it to a repository.

## Mutation safety

Every write/delete tool requires two-step confirmation:

1. Call the tool without `confirm_token` (or with `dry_run: true`) to get a preview and a single-use `confirm_token`.
2. Re-call the same tool with the same arguments plus `confirm_token` to execute.

`confirm_token` is bound to the tool, account and argument hash, expires after 10 minutes and can only be used once. Read-only tools run directly. Members can use "one-click revoke all authorizations" in the member center; admins can use the global MCP pause switch in the admin console.

## After connecting

Tools appear with prefixes `google_ads_*`, `ga4_*`, `gsc_*`, `youtube_*`, `gtm_*`, `drive_*`, `calendar_*`, `sheets_*`, `siteverification_*` and `google_account_profile`.

Example requests:

- "List my GA4 properties and show the last 7 days of sessions by channel."
- "Find Search Console queries with high impressions and low CTR."
- "Create a Google Ads keyword plan for 'custom table bases' in the US."
- "Read `Sheet1!A1:D20` from spreadsheet `<id>` and append a summary row."
- "Upload this video to YouTube with title and description."


## Real-world prompts

- "Pull the last 28 days of Search Console data for example.com, find pages with high impressions and CTR below 2%, cross-check GA4 landing pages and give me 5 prioritized fixes."
- "Compare GA4 last 7 days vs previous 7 days by channel and landing page; explain the biggest drop."
- "Find Google Ads search terms with clicks > 20 and zero conversions in the last 14 days; suggest negative keywords and pause the worst ad groups."
- "Generate Google Ads keyword ideas for 'custom table bases' in the US with search volume, competition and suggested bids."
- "Upload product-demo.mp4 to YouTube, set title/description/thumbnail, and reply to unanswered comments."
- "Read Sheet1!A1:F50 from spreadsheet <id>, write analysis into column H, append a weekly summary row."

## Limits & notes

- Rate limit: 180 requests/minute and 3000 requests/day per authorization code.
- Changing to a different Google account revokes previous authorization codes (subscription unaffected); re-authorizing the same Google account keeps codes valid.
- Docs: https://honetrue.top/?utm_source=clawhub&utm_medium=skill
- Support: support@honetrue.top
- Google MCP is not affiliated with Google LLC. Google, Google Ads, Google Analytics, Search Console, YouTube, Google Tag Manager, Google Drive, Google Calendar and Google Sheets are trademarks of Google LLC.

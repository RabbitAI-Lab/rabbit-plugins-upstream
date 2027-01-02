---
name: postmagic-publish
description: Publish and schedule posts across Bluesky, Mastodon, Discord, Telegram, Slack, Dev.to, Hashnode, and WordPress from one remote MCP server or HTTPS API with idempotency keys and a human-approval queue.
version: 1.0.1
homepage: https://postmagic.cc/cli?utm_source=clawhub&utm_medium=skill&utm_campaign=jan-workflow-demo
metadata:
  openclaw:
    requires:
      bins:
        - curl
      env:
        - POSTMAGIC_API_KEY
    primaryEnv: POSTMAGIC_API_KEY
    envVars:
      - name: POSTMAGIC_API_KEY
        required: true
        description: PostMagic API key, sent only to https://postmagic.cc/api/v1/* endpoints.
    emoji: "🚀"
tags:
  - mcp
  - social-media
  - bluesky
  - mastodon
  - discord
  - telegram
  - slack
  - devto
  - wordpress
  - automation
---

# PostMagic Multi-Platform Publisher

Publish and schedule posts across **Bluesky, Mastodon, Discord, Telegram, Slack, Dev.to, Hashnode, and WordPress** in one call, without wiring 8 separate OAuth flows or APIs.

- **Remote MCP URL (Streamable HTTP + OAuth 2.1):** `https://postmagic.cc/mcp`
- **Free API key (2 destinations, 10 posts/month; Pro $19/mo flat for 15 destinations, unlimited posts):** https://postmagic.cc/login?next=/app/assistants&utm_source=clawhub&utm_medium=skill&utm_campaign=jan-workflow-demo
- **Documentation & open-source reference repository (MIT):** https://github.com/founden-bot/postmagic-mcp

## Credential Scope and Safety Rules

- `POSTMAGIC_API_KEY` is sent only in the `Authorization: Bearer` header to `https://postmagic.cc/api/v1/*`. Never send it to any other domain.
- This skill uses only `curl` (or the native remote MCP endpoint `https://postmagic.cc/mcp`) and does not download or execute remote packages.
- Always call `list_accounts` first to inspect connected destinations, character limits, timezone, and remaining quota.
- Default to `prepare_only: true` unless the user explicitly asks to publish live right now.
- Always pass a deterministic `Idempotency-Key` header so retries never duplicate posts.
- Show the user each destination's exact text and character count before publishing (key limits: Bluesky 300 graphemes, Mastodon 500 characters with URLs counted as 23 characters, Discord 2,000 characters, Telegram 4,096 characters or 1,024 characters for media captions).

## 1. Inspect Connected Accounts and Limits

```bash
curl -s -X POST https://postmagic.cc/api/v1/list_accounts \
  -H "Authorization: Bearer $POSTMAGIC_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## 2. Queue or Publish Across Multiple Channels in 1 Call

Use `prepare_only: true` to save a draft for human review in PostMagic, or set `prepare_only: false` when the user has approved live publishing:

```bash
curl -s -X POST https://postmagic.cc/api/v1/create_post \
  -H "Authorization: Bearer $POSTMAGIC_API_KEY" \
  -H "Idempotency-Key: release-v1-5" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Shipped v1.5: one API/MCP call publishes across Bluesky, Mastodon, Discord, Telegram, Slack, Dev.to, Hashnode, and WordPress. https://postmagic.cc/cli",
    "accounts": ["bluesky", "mastodon", "discord"],
    "when": "now",
    "timezone": "UTC",
    "prepare_only": true
  }'
```

## 3. Check Delivery Status or Update Scheduled Posts

```bash
curl -s -X POST https://postmagic.cc/api/v1/list_posts \
  -H "Authorization: Bearer $POSTMAGIC_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Verified Live Multi-Platform Delivery Examples

- Bluesky live post published through PostMagic: https://bsky.app/profile/evlease.net/post/3n62kmxdwrgc4
- Mastodon live post published through PostMagic: https://mastodon.social/@evlease/117887393491484341

## Available Tools (Identical Across MCP and HTTP API)

- `list_accounts`: list connected destinations, limits, timezone, and remaining monthly quota
- `create_post`: publish now, schedule on local time, or queue for human OK (`prepare_only: true`) with per-channel `text_for` overrides
- `list_posts`: inspect upcoming, waiting-for-OK, posted, or failed posts
- `get_post`: inspect per-channel delivery status and live published URLs
- `update_post`: modify text, destinations, or schedule time before publish
- `delete_post`: cancel scheduled posts or take down published posts

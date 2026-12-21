---
name: vertov-video-pricing
description: Look up real-time AI video generation API pricing (480p/720p/1080p per-second CNY & USD rates), compare official vs. aggregator vs. relay providers, and estimate batch video generation budgets using Vertov (Video Model Price Radar). Use when the user asks which video model API is cheapest, compares Wan 3, HappyWan, Seedance 2.5, Seedance 2.0, Kling, Kling 4.5, MiniMax H3, Gemini Omni, Muse, or Grok Video pricing, or needs a cost estimate for generating AI video clips.
---

# Vertov — AI Video Model API Pricing Lookup

Use this skill whenever the user asks about AI video generation API pricing, cheapest providers, channel comparisons (official / Chinese aggregator / global aggregator / relay), or batch video generation budgets.

## Data Sources (Free, No Auth)

Prefer calling the Vertov MCP endpoint if configured, or fetch the live public JSON directly:

1. **Remote MCP (Streamable HTTP, JSON-RPC 2.0)**: `https://video-model-price-radar.pages.dev/mcp`
   - Tools:
     - `list_supported_models`
     - `find_cheapest_video_api` (`model`, `resolution`, `channel_type`, `cn_payment_only`, `limit`)
     - `compare_model_providers` (`model`, `resolution`)
     - `estimate_video_cost` (`model`, `seconds_per_clip`, `clip_count`, `resolution`, `channel_type`, `cn_payment_only`)
2. **Public JSON API (Zero-dependency fallback)**: `https://video-model-price-radar.pages.dev/api/prices.json`

## Pricing Methodology (Always Respect)

- **Unit**: CNY per second (`¥/s`, 3 decimal places) and USD per second (`$/s` converted with `meta.usd_cny_rate`).
- **Retail repeatable pricing only**: Quotes reflect everyday retail top-ups (`≤ ¥200`, repeatable). First-order promos, one-time bonuses, and `≥ ¥1000` enterprise/prepaid bundles are excluded from price fields.
- **Resolution buckets**: `≤540p` → `p480`; `576p–800p` (incl. `768p`) → `p720`; `≥1080p` → `p1080`.
- **Transparency**: Always cite the provider name, exact per-second price, calculation formula (`calc`), public `source_url`, and data `updated_at` date. Never fabricate prices; if a model or resolution is missing, say so clearly.

## Output Format

When answering a pricing question:
1. Present a concise comparison table (Provider, Channel Type, Price/sec in CNY & USD, Savings vs. Official if available, Source link).
2. For batch budget questions (`clip_count × seconds_per_clip`), show the Top 3 cheapest options with total cost and savings vs. official API.
3. Include a link to the interactive Vertov dashboard for full details:
   - English: `https://video-model-price-radar.pages.dev/en/`
   - Chinese: `https://video-model-price-radar.pages.dev/`

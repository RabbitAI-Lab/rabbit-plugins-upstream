---
name: instagram-scraper
description: Public Instagram creator scraper for influencer research and lead generation. Discover profiles by niche, location, and follower range; export bios, followers, posts, engagement, and media as JSON or CSV. No official Instagram API required.
version: 1.0.11
author: arulmozhiv
homepage: https://scrapeclaw.cc/#scrapers
tags:
  - research
  - browser
  - automation
  - data-extraction
  - social-media
  - creator-discovery
  - influencer-research
  - influencer-marketing
  - lead-generation
  - market-research
  - public-data
  - json-export
  - csv-export
  - web-scraping
metadata:
  openclaw:
    emoji: "📸"
    homepage: https://scrapeclaw.cc/#scrapers
    requires:
      bins:
        - python3
        - chromium
      env:
        - INSTAGRAM_USERNAME
        - INSTAGRAM_PASSWORD
    envVars:
      - name: GOOGLE_API_KEY
        required: false
        description: Optional Google Custom Search API key for profile discovery.
      - name: GOOGLE_SEARCH_ENGINE_ID
        required: false
        description: Optional Programmable Search Engine ID for Google discovery.
      - name: PROXY_ENABLED
        required: false
        description: Set true to route browser traffic through Bright Data.
      - name: PROXY_USERNAME
        required: false
        description: Bright Data proxy username.
      - name: PROXY_PASSWORD
        required: false
        description: Bright Data proxy password.
      - name: PROXY_COUNTRY
        required: false
        description: Optional two-letter Bright Data country code.
      - name: PROXY_HOST
        required: false
        description: Optional Bright Data gateway host override.
      - name: PROXY_PORT
        required: false
        description: Optional Bright Data gateway port override.
      - name: PROXY_STICKY
        required: false
        description: Keep the same Bright Data IP for a browser session.
      - name: PROXY_STICKY_TTL
        required: false
        description: Optional Bright Data sticky-session lifetime in minutes.
---

# Instagram Creator Discovery & Profile Scraper

> **Find public Instagram creators by niche and location. Export a clean JSON or CSV dataset for research, lead generation, or influencer campaigns.**

[**Install in OpenClaw**](openclaw://skills/install?name=%40arulmozhiv%2Finstagram-scraper)

```bash
openclaw skills install @arulmozhiv/instagram-scraper
```

Part of [ScrapeClaw](https://www.scrapeclaw.cc/), a suite of Python and Playwright social-data tools for OpenClaw.

## Need a larger dataset?

This skill is free for self-hosted research. For a hosted run, recurring refresh, custom fields, or private deployment:

- [Run the hosted Instagram Creator Discovery Actor on Apify](https://apify.com/scrapeclaw/scrapeclaw---instagram-scraper)
- [Request a custom ScrapeClaw dataset](https://scrapeclaw.cc/#solutions)

## Why install this skill?

- **Discover creators** by city, category, and follower range.
- **Return structured data** instead of manually copying profiles.
- **Resume large jobs** with queues, checkpoints, and deduplication.
- **Export research-ready files** in JSON and CSV formats.
- **Use Bright Data at scale** with country targeting and sticky sessions.

## First run: five minutes

1. Install the skill and dependencies.
2. Add your Instagram credentials to `.env`.
3. Run a small 10-profile discovery job.
4. Review the JSON output.
5. Increase the count only after the output looks correct.

```bash
openclaw skills install @arulmozhiv/instagram-scraper

python main.py discover \
  --location "Miami" \
  --category "fitness" \
  --count 10 \
  --output json
```

Example prompt for an OpenClaw agent:

```text
Find 10 public fitness creators in Miami with at least 1,000 followers. Return username, profile URL, follower count, bio, location, and recent engagement as JSON.
```

## Best for

| Goal | Example |
|------|---------|
| Creator discovery | Find fitness creators in Miami. |
| Influencer research | Find beauty creators in Mumbai. |
| Lead generation | Build a public creator shortlist for an agency campaign. |
| Market research | Compare public creator profiles across locations and categories. |
| Data export | Produce JSON or CSV for analysis, CRM enrichment, or campaign planning. |

## What you need

| Requirement | Required? | Details |
|-------------|-----------|---------|
| OpenClaw | Yes for skill installation | Install through the OpenClaw skill registry. |
| Python 3 | Yes | Used by the scraper commands. |
| Chromium | Yes | Installed through Playwright. |
| Instagram username/password | Yes for the current browser-login workflow | Keep credentials in `.env`; never commit them. |
| Google Search credentials | Optional | Discovery falls back to DuckDuckGo when omitted. |
| Bright Data | Optional | Recommended for larger or longer-running jobs. |

## Install from source

```bash
git clone https://github.com/Scrapeclaw/instagram-scraper.git
cd instagram-scraper
pip install -r requirements.txt
playwright install chromium
```

Create `.env`:

```env
INSTAGRAM_USERNAME=your_instagram_username
INSTAGRAM_PASSWORD=your_instagram_password

# Optional discovery credentials.
GOOGLE_API_KEY=your_google_api_key
GOOGLE_SEARCH_ENGINE_ID=your_google_search_engine_id
```

## Commands

### Discover public profiles

```bash
python main.py discover \
  --location "New York" \
  --category "fashion" \
  --count 10 \
  --output json
```

### Scrape one profile

```bash
python main.py scrape \
  --username influencer123 \
  --output json
```

### Scrape a saved queue

```bash
python main.py scrape data/queue/NewYork_fashion_20250209.json
```

### Export collected data

```bash
python main.py export --format both
```

## Output example

```json
{
  "username": "example_creator",
  "full_name": "Example Creator",
  "bio": "Fitness creator | Miami",
  "followers": 18400,
  "following": 620,
  "posts_count": 450,
  "is_verified": false,
  "is_private": false,
  "influencer_tier": "mid",
  "category": "fitness",
  "location": "Miami",
  "post_engagement": [
    {
      "post_url": "https://instagram.com/p/ABC123/",
      "likes": 5420,
      "comments": 89
    }
  ],
  "scrape_timestamp": "2026-02-20T14:30:00"
}
```

## What the scraper handles

- Public profile discovery by location and category.
- Profile metadata, bios, follower counts, following counts, and post counts.
- Public post engagement fields and media thumbnails.
- Follower-tier classification: nano, micro, mid, macro, and mega.
- Resume support for interrupted queues.
- Duplicate detection and automatic skipping of private or unavailable profiles.
- JSON and CSV export.

## File outputs

- `data/queue/` — discovery queues.
- `data/output/` — one JSON file per scraped profile.
- `thumbnails/` — downloaded profile and post images.
- `data/export_<timestamp>.json` and `.csv` — exported datasets.

## Configure the scraper

Edit `config/scraper_config.json`:

```json
{
  "proxy": {
    "enabled": false,
    "provider": "brightdata",
    "country": "",
    "sticky": true,
    "sticky_ttl_minutes": 10
  },
  "google_search": {
    "enabled": true,
    "api_key": "",
    "search_engine_id": "",
    "queries_per_location": 3
  },
  "scraper": {
    "headless": false,
    "min_followers": 1000,
    "download_thumbnails": true,
    "max_thumbnails": 6,
    "delay_between_profiles": [3, 6],
    "timeout": 60000
  }
}
```

## Bright Data proxy support

Bright Data is the only supported proxy provider in this skill.

Bright Data advertises **400M+ monthly residential IPs**, coverage in **195 countries**, and **99.99% network uptime**. Network uptime is not a request-success guarantee; actual results depend on the target site, account state, request volume, and configuration.

Enable it for larger or longer-running jobs:

```bash
export PROXY_ENABLED=true
export PROXY_USERNAME=your_brightdata_username
export PROXY_PASSWORD=your_brightdata_password
export PROXY_COUNTRY=us
export PROXY_STICKY=true
```

Gateway defaults:

```text
Host: brd.superproxy.io
Port: 22225
```

The proxy manager adds country and sticky-session parameters automatically. Credentials must come from environment variables and must never be hardcoded.

[**View Bright Data residential proxy pricing**](https://get.brightdata.com/o1kpd2da8iv4)

## Responsible use

- Use this tool for public data and legitimate research workflows.
- Respect Instagram's terms, rate limits, privacy requirements, and applicable law.
- Do not use it to access private accounts, bypass access controls, or send unsolicited messages.
- Start with a small queue and validate the output before scaling.

## Troubleshooting

### Discovery returns no profiles

- Try a broader location or category.
- Confirm the Google Search Engine ID targets `instagram.com`.
- Remove Google credentials to use the DuckDuckGo fallback.
- Reduce the requested count and try again.

### Login fails

- Confirm `INSTAGRAM_USERNAME` and `INSTAGRAM_PASSWORD` are loaded from `.env`.
- Complete any verification challenge in the browser.
- Reuse the saved session instead of repeatedly logging in.
- Wait and reduce request volume if Instagram rate-limits the account.

### The browser is blocked or slow

- Start with a small queue.
- Increase delays in `config/scraper_config.json`.
- Enable Bright Data for longer runs.
- Check the proxy log before increasing concurrency.

## Changelog

### 1.0.11

- Rewrote the search summary around Instagram creator discovery, influencer research, lead generation, and JSON/CSV export.
- Added the `web-scraping` discovery tag.

### 1.0.10

- Removed unrelated feature metadata from the listing.

### 1.0.9

- Reworked the listing for faster installation and first successful run.
- Added clear use cases, requirements, output examples, and OpenClaw install links.
- Added research, browser, automation, data-extraction, and creator-marketing discovery tags.
- Added accurate environment metadata for OpenClaw and ClawHub security analysis.
- Standardized Bright Data as the only supported proxy provider.
- Added hosted Apify and managed-dataset conversion paths.
- Promoted the larger-dataset CTA to the top of the listing for better conversion visibility.

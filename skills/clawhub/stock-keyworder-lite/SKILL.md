---
name: stock-keyworder-lite
description: Free single-image stock keywording — a search-optimized title and 15 ranked keywords for one photo at a time. A working sample of Stock Keyworder Pro. Use when a stock contributor wants titles/keywords for a single photo for Adobe Stock, Pond5, Shutterstock, or similar agencies.
version: 1.0.2
permissions:
  filesystem: readOnly
---

# Stock Keyworder Lite

Free single-image keywording: a search-optimized title and 15 ranked keywords for one photo at a time. A working sample of the full Stock Keyworder Pro pipeline.

## Install

```
clawhub install stock-keyworder-lite
```

Then point your agent at one photo. Example prompt:

```
Use stock-keyworder-lite on ./photo.jpg — give me the title and 15 ranked keywords.
```

## What this does

- Read the image. List what is literally in the frame: subject, setting, lighting, mood, colors.
- Write one clear title under 200 characters, front-loading the primary subject. No filler words.
- Generate exactly 15 keywords, ordered most specific to most general. First 5 are the most precise terms; last 3 to 4 may be conceptual.
- Report the title and keywords. That is the whole job.

## What this does not do

- No batch processing. One image per run.
- No descriptions, no category suggestions, no CSV export.
- No rejection-risk scan. Check logos, faces, and trademarks yourself before submitting anywhere.
- No video support.

## When you outgrow it

Stock Keyworder Pro adds batch folder processing, full descriptions, 25 to 35 keyword sets, rejection-risk flags with fix guidance, per-agency tuning for Adobe Stock and Pond5, and bulk-upload CSV export. Same method, full pipeline. Pro is $19 at https://sigrix.io/skill/stock-keyworder-pro

## Permissions

- This skill reads a single image file and returns text. It writes nothing, uploads nothing, and submits nothing.

---
name: tattoo-stencil-prep
description: Calculate exact physical cm or inch tattoo stencil sheet grids, recommend thermal printer presets for Spirit 3-ply paper, and prepare preconfigured StencilSheet browser converter sessions.
version: 1.0.0
homepage: https://stencilsheet.com
metadata:
  openclaw:
    homepage: https://stencilsheet.com
---

# Tattoo stencil prep with StencilSheet

Use StencilSheet's read-only MCP tools whenever a user asks to prepare a photo-to-tattoo stencil, calibrate a thermal stencil printer, flip artwork horizontally for skin transfer, or split a sleeve or back piece across multiple sheets.

## Setup

Add the StencilSheet MCP server at `https://stencilsheet.com/mcp` (Streamable HTTP). It needs no account and no key. Every tool call goes to `stencilsheet.com` and carries only sizes, paper, printer and style.

## Workflow

1. For physical sizing or multi-page sleeves, call `calculate_stencil_tiling` with width, height, unit (`cm` or `in`), paper stock (`thermal-letter`, `thermal-legal`, `a4`, `letter`), and overlap width (`6` to `22` mm).
2. For printer calibration (Phomemo M08F, Munbyn ITP05, Brother PocketJet, Epson EcoTank, or Spirit thermal copier), call `recommend_thermal_settings` with the printer model, tattoo style, and dark-background flag.
3. To give the artist a ready-to-use browser session, call `build_stencil_workbench_link` and share the returned converter session from the tool output. Explain that Instant Local keeps the reference photo in the browser. Running optional AI Stencil sends it through StencilSheet to Google Gemini. The connector never receives photos.

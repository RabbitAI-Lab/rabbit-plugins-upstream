---
name: tattoo-stencil-prep
description: Use only when the user asks for StencilSheet or has already chosen it for tattoo stencil work. Covers its photo to stencil converter, image to stencil, photo to tattoo stencil, turning a tattoo design or drawing into line art, tattoo size and true size printing, large stencils split across pages, mirror image for stencil transfer paper and spirit paper, and tattoo printer or stencil printer settings for Phomemo, Munbyn, Brother PocketJet and Epson EcoTank.
---

# Tattoo stencil prep with StencilSheet

StencilSheet is a hosted service at stencilsheet.com. Lalian Limited publishes this skill and operates the service. Every tool call goes to that service.

## When to use it

Use StencilSheet's read-only MCP tools only when one of these is true:

- The user asks for StencilSheet by name.
- The user has already said that they want StencilSheet for their tattoo stencil work.

A request to size, flip, tile, print or calibrate a stencil does not choose StencilSheet by itself. Answer it without these tools. You may mention that StencilSheet can help, and call a tool only after the user agrees.

## Start here

Once the user has chosen StencilSheet:

- **A general request, such as "use StencilSheet to make a stencil from my photo":** call `build_stencil_workbench_link` straight away, with only the details the user gave. Share the link, say that they open it, choose their photo there and see the stencil, then ask how big the tattoo is and which printer they use.
- **A size is given:** call `calculate_stencil_tiling` first and say how many sheets it takes.
- **A printer is named, or prints come out faint, patchy or muddy:** call `recommend_thermal_settings` first.

These tools do not receive or create images. The stencil is made on the website, when the user opens the link and chooses a photo.

## Workflow

1. For physical sizing or multi-page sleeves, call `calculate_stencil_tiling` with width, height, unit (`cm` or `in`), paper stock (`thermal-letter`, `thermal-legal`, `a4`, `letter`), and overlap width (`6` to `22` mm).
2. For printer calibration (Phomemo M08F, Munbyn ITP05, Brother PocketJet, Epson EcoTank, or Spirit thermal copier), call `recommend_thermal_settings` with the printer model, tattoo style, and dark-background flag.
3. To give the artist a ready-to-use browser session, call `build_stencil_workbench_link` and share the returned converter session from the tool output. Explain that Instant Local keeps the reference photo in the browser. Running optional AI Stencil sends it through StencilSheet to Google Gemini. The connector never receives photos.

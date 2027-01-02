---
name: owndale-demo
description: Storyboard, capture, render, and visually QA distinctive, high-craft product demo videos (16:9 + native 9:16), covers, and screenshots for Owndale listings. Use whenever creating or upgrading demo media for any Owndale product.
metadata:
  version: "0.2.1"
  updated: "2026-12-27"
---

# Owndale Product Demo Skill (`owndale-demo`)

Create crisp, authentic product demos (`demo.mp4`, native portrait `social.mp4`, `cover.png`, and `screen-*.png`) locally on the creator's machine so every Owndale listing looks polished, distinctive, and conversion-ready.

**Core principle — High quality floor, wide creative personality:**
Every product, audience, and storefront is different. Avoid cookie-cutter demos that all look and sound identical. Match the pacing, visual palette, framing, and sound design to the product itself while holding strictly to the quality standards below.

## Step 1 — Plan a Tight Storyboard First (Before Recording)
Never hit record and click randomly. Plan a crisp **15–28 second** walkthrough tailored to the product's pace:
- **Hook / Opening:** Start directly in a realistic, populated "aha" state (cold open into action or a brief 1–2.5s title card — never an empty canvas or login wall).
- **Core Action:** Demonstrate the primary user task with natural pacing and smooth cursor/input movement (35–55 ms/char when typing).
- **Signature Moment:** Highlight what makes this product special (live URL-hash sync, instant PDF/chart output, keyboard shortcuts, game combos & score jumps, dark mode, before/after extension result, or real CLI/MCP output).
- **Payoff Hold & Close:** Let the finished result breathe for **1.0–1.4 seconds**, then close cleanly (if using an outro card, include the product URL `owndale.com/apps/<slug>` or creator handle).

**Copy & Evergreen Discipline:**
- Keep captions short (**4–8 words**) and outcome-focused — or keep captions minimal when the UI already speaks for itself.
- **Evergreen Video Rule:** Never bake price, "Free", or "Open-Source" into the intro, captions, or outro — those live on the listing page and may change.

## Step 2 — Seed Realistic, Domain-Authentic Data (Zero Placeholders)
- Never type `"test123"`, `"asdf"`, `"foo"`, or `"Lorem ipsum"`, and avoid recycled generic placeholders when real domain scenarios fit better.
- Use **zero real credentials, API keys, or personal data**.
- For AI apps demonstrated without live API keys, use a deterministic local mock provider and **clearly label simulated replies** in the UI or caption.

## Step 3 — Capture & Render (Owndale CLI Default or Custom Pipeline)
You have two supported paths — pick whichever produces the best result for the product and environment:

### Path A — Owndale Studio CLI (Recommended Fast Default)
Use `npx owndale demo record` + `npx owndale demo render` (or MCP `owndale_demo_record` / `owndale_demo_render`) for a fast, reliable studio pipeline:
```bash
npx owndale demo record <dir> --social --dark
npx owndale demo render <dir> \
  --input <raw-desktop.webm> \
  --social-input <raw-social.webm> \
  --timeline <timeline.json> \
  --backdrop auto \
  --social \
  --frame-screenshots
```
- **Clean raw input rule:** Always pass **clean, unedited footage** to `owndale demo render` — never feed a video that already has captions, keycaps, or intro/outro baked in (otherwise overlays will double up).
- **Consistent gallery:** Use the same `--chrome` and `--backdrop` with `npx owndale demo frame-screenshots <dir>` so screenshots match `cover.png`.

### Path B — Custom Playwright / VHS / FFmpeg Workflow (Allowed for Custom Craft or Sandboxes)
You may use a custom Playwright, VHS, or FFmpeg capture/render pipeline whenever the product benefits from bespoke choreography (e.g., seeded game replays, real touch swipes, app-synced sound effects, custom palette/typography) or when a cloud sandbox blocks the CLI renderer — as long as you deliver the complete media contract (`demo.mp4`, native 9:16 `social.mp4`, populated `cover.png`, and matching `screen-*.png`) and pass every check in Step 5.

### Creative Direction by Product Type
- **Visual palette & framing:** Complement the product's own brand and colors (e.g., browser chrome for web/SaaS apps, clean edge-to-edge or frameless board for games, dark terminal for CLI/MCP tools, window chrome for desktop/workflows).
- **Audio & sound design:** Match sound to the product — e.g. app-native or gameplay sound effects, subtle UI ticks, light music/narration when appropriate, or intentionally silent when quiet minimalism fits the tool (such as a distraction-free writer or CLI). Be deliberate rather than forgetting audio by accident.
- **Native Portrait Rule (9:16 `social.mp4`):** Always capture portrait natively (`viewport === recordVideo.size`) — never crop a 16:9 desktop capture into 9:16.

## Step 4 — Cover & Gallery Screenshots
- **Cover image (`cover.png`):** Must be an **unzoomed, fully populated "aha" frame** — never an intro title card, never an empty state, and never a byte-for-byte duplicate of any `screen-*.png`.
- **Aim for 3–5 distinct screenshots:** Main workspace, core workflow/result, settings/customization, dark mode (if supported), and mobile/responsive view.

## Step 5 — Mandatory Visual & Quality Self-Inspection Gate
Before showing media to the creator, inspect `cover.png`, every `screen-*.png`, and sampled frames from `demo.mp4` and `social.mp4` using your image-reading tool:
1. **No clipping:** Headings, toasts, modals, and controls stay fully inside the frame.
2. **No dead letterboxing or double overlays:** The app fills the stage cleanly with at most one caption/HUD layer.
3. **Framing & legibility:** Key interactions stay clearly visible and readable in both 16:9 and 9:16 (even at ~640px inline player width).
4. **Populated cover:** `cover.png` immediately communicates what the product does at a glance.
5. **Deliberate audio:** Confirm whether `demo.mp4` and `social.mp4` have the intended audio track (via `ffprobe`) or were intentionally exported silent for this product.
6. **Zero secrets/junk:** No API keys, personal emails, localhost stack traces, or placeholder text.
7. **Evergreen:** No hardcoded price or license claims baked into the video.

Fix any defect and re-render before presenting the finished media to the creator for approval.

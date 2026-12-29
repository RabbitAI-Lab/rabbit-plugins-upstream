---
name: app-store-screenshot-design
description: "Create App Store and Google Play screenshots and preview videos to exact platform specs. Covers iOS and Android sizes, gallery order, device mockups, preview videos. Use for: app store optimization, ASO, app screenshots, app preview, play store listing. Triggers: app store screenshots, aso, app store optimization, play store screenshots, app preview, app listing, ios screenshots, android screenshots, app store images, app mockup, device mockup, app gallery, store listing"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# App Store Screenshots

Make store screenshots and preview videos with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Use the exact platform sizes. Wrong sizes are rejected by the store.
2. Screenshots 1-3 MUST show the core value, the best outcome, and the difference from competitors. 80% of App Store impressions show only these 3.
3. Captions: max 2 lines, benefit-focused, font 30 pt or larger equivalent.
4. DO NOT use settings or onboarding screens. Show the app in use.
5. Vary composition and content between screenshots.
6. Update screenshots with each major release.

## Procedure

1. Log in: `belt login`
2. Plan the gallery order (see Reference).
3. Write benefit captions:
   ```
   Feature-focused (wrong):        Benefit-focused (correct):
   "Push Notification System"      "Never Miss a Deadline Again"
   "Calendar View with Filters"    "See Your Week at a Glance"
   "Data Export Functionality"     "Share Reports in One Tap"
   ```
4. Generate the images:
   ```bash
   # Hero (position 1): device mockup
   belt app run falai/flux-dev-lora --input '{"prompt": "modern iPhone with a fitness app, activity rings and workout summary, tilted over a soft purple gradient, clean product shot", "width": 1024, "height": 1536}'
   # Feature highlight with callouts
   belt app run bytedance/seedream-5-5 --input '{"prompt": "app store screenshot style, iPhone messaging app, AI writing suggestions highlighted, white background, UI callout arrows", "size": "2K"}'
   # Lifestyle context
   belt app run falai/flux-dev-lora --input '{"prompt": "over-the-shoulder view, person holding an iPhone with a recipe app, kitchen, warm natural light", "width": 1024, "height": 1536}'
   # Before/after
   belt app run infsh/stitch-images --input '{"image1": "before.png", "image2": "after.png", "orientation": "horizontal"}'
   ```
5. Generate preview video scenes:
   ```bash
   belt app run google/veo-3-1-fast --input '{"prompt": "screen recording style, finger tapping and swiping through a mobile app with charts, smooth UI transitions"}'
   ```
6. Localize (see Reference).
7. On Google Play, run a store listing experiment.
8. Verify with the checklist.

## Reference

### Apple App Store

| Device | Size (px) | Status |
|---|---|---|
| iPhone 6.7" (15 Pro Max) | 1290 x 2796 | Required |
| iPhone 6.5" (11 Pro Max) | 1284 x 2778 | Required |
| iPhone 5.5" (8 Plus) | 1242 x 2208 | Optional |
| iPad Pro 12.9" (6th gen) | 2048 x 2732 | If iPad app |
| iPad Pro 11" | 1668 x 2388 | If iPad app |

Max 10 screenshots per localization. The first 3 show without scrolling. PNG or JPEG; JPEG has no alpha.

### Google Play

| Spec | Value |
|---|---|
| Min side | 320 px |
| Max side | 3840 px |
| Aspect ratio | 16:9 or 9:16 |
| Max screenshots | 8 per device type |
| Format | PNG or JPEG, 24-bit, no alpha |
| Feature graphic | 1024 x 500 px, required for featuring |
| Promo video | YouTube URL, optional, recommended |

### Gallery order

| Position | Content | Purpose |
|---|---|---|
| 1 | Hero: core value, best feature | Stop the scroll, say what the app does |
| 2 | Key differentiator | Difference from competitors |
| 3 | Most popular feature | What users like most |
| 4 | Social proof or outcome | Ratings, results, testimonials |
| 5-8 | More features | Settings, integrations, support features |
| 9-10 | Edge cases | Niche features |

### Styles

| Style | Layout |
|---|---|
| Device frame with caption | Standard. Real app UI in a device mockup, benefit caption above or below |
| Full-bleed UI | App UI fills the image, no frame. For immersive apps |
| Lifestyle | Device in a real setting: in a hand, on a desk |
| Feature callouts | UI with arrows or circles on specific features |

### Preview videos

| Spec | Apple | Google Play |
|---|---|---|
| Source | H.264, .mov or .mp4 | YouTube URL |
| Duration | 15-30 s | 30 s - 2 min recommended |
| Orientation | Portrait or landscape, match the app | Landscape preferred |
| Audio | Optional; plays muted in a loop in the store | - |

| Segment | Time | Content |
|---|---|---|
| Hook | 0-3 s | Core outcome or high-impact moment |
| Feature 1 | 3-10 s | Top feature in use |
| Feature 2 | 10-18 s | Second key feature |
| Feature 3 | 18-25 s | Third feature or social proof |
| CTA | 25-30 s | End screen with app icon |

### Localization

Each language has its own screenshot set.

| Market | Level |
|---|---|
| Primary | New screenshots and translated captions |
| Secondary | Same screenshots, translated captions |
| Other | English defaults |

Key languages: English, Japanese, Korean, Chinese (Simplified), German, French, Spanish, Portuguese (Brazilian).

### A/B tests (Google Play Console store listing experiments)

Test screenshot order, device frames on or off, captions, color schemes. Run 7+ days with 50%+ traffic for significant results.

### Checklist

- [ ] Correct sizes for the target platform
- [ ] Screenshots 1-3 show the core value
- [ ] Captions benefit-focused, max 2 lines
- [ ] No onboarding or settings screens
- [ ] Preview video 15-30 s, hook in the first 3 s
- [ ] Localized for top markets
- [ ] Feature graphic (1024 x 500) for Google Play
- [ ] Screenshots match the current app version
- [ ] A/B test variant ready

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Store rejects images | Wrong sizes | Use exact platform specs |
| Users do not scroll | All screenshots look alike | Vary composition and content |
| App looks abandoned | Old UI | Update each major release |
| Weak first impression | No hero at position 1 | Put the best shot first |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@image-upscaling
npx skills add spirit-sh/superpowers@prompt-engineering
```

List all apps: `belt app list`

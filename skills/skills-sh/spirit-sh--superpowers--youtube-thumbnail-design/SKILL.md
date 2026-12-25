---
name: youtube-thumbnail-design
description: "Design YouTube thumbnails with AI image apps: exact dimensions, contrast rules, mobile preview check, safe zones, text placement, face expression, A/B testing. Use for: YouTube thumbnails, video cover images, click-through optimization. Triggers: youtube thumbnail, thumbnail design, video thumbnail, click through rate, ctr optimization, youtube cover, video cover image, thumbnail maker, thumbnail tips, youtube design, video preview image"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# YouTube Thumbnail Design

Create YouTube thumbnails with inference.sh image apps and check them against size, contrast and readability rules.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. The thumbnail MUST match the video content. A misleading thumbnail damages trust and retention.
2. Use one focal point.
3. Use max 3 colors, with high contrast.
4. If text does not stay readable at 120 px width, remove it.

## Procedure

1. Select the pattern for the content type (Reference).
2. Generate the image at 1280 x 720 or larger:
   ```bash
   belt app run falai/flux-dev-lora --input '{
     "prompt": "YouTube thumbnail style, close-up of a woman with an excited, surprised face looking at a glowing tablet, vibrant blue and orange colors, dramatic studio light, shallow depth of field, high contrast, cinematic",
     "width": 1280,
     "height": 720
   }'
   ```
   Alternative app: `belt app run bytedance/seedream-5-5 --input '{"prompt": "person amazed at a glowing holographic growth chart, blue and green light, right profile, dark background, tech look", "size": "2K"}'`
3. View the result at 120 px width. If it is a blur, redesign it. At 120 px the viewer must see:
   1. The mood (colors, expression).
   2. The subject (composition).
   3. The text, if any.
4. Keep key elements out of the bottom-right corner (duration timestamp), the bottom-left corner (chapter markers, progress bar) and the outer edges (device cropping).
5. For an A/B test, change one variable only. Run the variants in parallel:
   ```bash
   belt app run falai/flux-dev-lora --input '{"prompt": "..., bright yellow background, ...", "width": 1280, "height": 720}' --no-wait
   belt app run falai/flux-dev-lora --input '{"prompt": "..., dark navy background, ...", "width": 1280, "height": 720}' --no-wait
   ```
6. Run the checklist (Reference).

## Reference

### Specifications

| Spec | Value |
|---|---|
| Dimensions | min 1280 x 720 px, preferred 1920 x 1080 px |
| Aspect ratio | 16:9 |
| Max file size | 2 MB |
| Formats | JPG, GIF, PNG |

### Color pairs

| Pair | Mood | Use for |
|---|---|---|
| Yellow + Black | Urgency | Tech, business, lists |
| Red + White | Energy | Entertainment, reactions |
| Blue + Orange | Professional contrast | Education, tutorials |
| Green + White | Growth, money | Finance, success stories |
| Purple + Yellow | Premium, creative | Design, art |
| White + Dark | Clean, minimal | Luxury, minimalist channels |

- Make background and subject complementary or high-contrast.
- DO NOT let colors of the same temperature touch. Red on orange becomes mud.
- Saturate more than real life. Thumbnails compete with a bright UI.

### Text

Use text for lists ("7 Tips"), strong opinions ("STOP Doing This"), results ("$10K in 30 Days"), and "vs" comparisons. Omit it when the title says the same, when the image tells the story, or when it cannot be readable at 120 px.

| Rule | Reason |
|---|---|
| Max 6 words | Readable at thumbnail size |
| Min 60 pt equivalent | Legible at 120 px width |
| Bold sans-serif | Thin fonts disappear when small |
| Contrast stroke or shadow | Readable on any background |

### Faces

Thumbnails with faces get a higher CTR than thumbnails without faces.

| Expression | CTR effect | Use for |
|---|---|---|
| Surprise, shock | Highest | Reaction, reveal, discovery |
| Curiosity | High | Tutorial, how-to, tips |
| Excitement | High | Unboxing, reviews, announcements |
| Concern, worry | Medium-high | Warnings, mistakes, problems |
| Confidence | Medium | Expert advice, authority |
| Neutral | Lowest | Only for minimalist brands |

- The face fills 30-50% of the frame.
- Eyes toward the camera create connection. Eyes toward the text or object create curiosity and guide attention.
- Put the face on one side (usually left). Put the text or subject on the other side.

### Patterns by content type (prompt core; add `"width": 1280, "height": 720`)

| Type | Prompt core |
|---|---|
| Face | Close-up, surprised face, raised eyebrows, looking at camera, left of frame, vibrant teal background, rim light |
| Tutorial | Overhead flat lay of a tidy desk, laptop with code editor, sticky notes, coffee, bright background, warm light |
| Before/after | Split frame: dark messy desk left, bright minimal desk right, clear center line, high contrast |
| Review, comparison | Two products face to face, sparks between them, dark background, colored rim light, versus style |
| Listicle | 7 distinct colorful objects floating on a dark gradient, clearly separated, saturated colors, studio light |

### A/B variables

Face vs no face. Surprise vs curiosity. Warm vs cool palette. Text vs no text. Bright vs dark background. Subject facing left vs right.

### Checklist

- [ ] Min 1280 x 720 (1920 x 1080 preferred), under 2 MB
- [ ] Passes the 120 px test
- [ ] Nothing critical bottom-right (timestamp) or bottom-left (chapters)
- [ ] Max 3 colors, high contrast
- [ ] Text: max 6 words, bold, contrast stroke
- [ ] Expression matches the energy of the content
- [ ] Does not repeat the video title
- [ ] Stands out from other thumbnails in the niche
- [ ] Works on light and dark YouTube backgrounds

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Unreadable | Too much text | Max 6 words or no text |
| Disappears in the feed | Low contrast | Use complementary colors |
| No clear focus | Cluttered composition | One focal point |
| Skipped as generic | Stock-photo look | Real expressions, unusual angles |
| Details lost at 120 px | Small details | Bold, simple shapes |
| Viewer fatigue | Same style every video | Vary within the brand guidelines |
| Low retention, lost trust | Misleading thumbnail | Match the content |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@image-upscaling
npx skills add spirit-sh/superpowers@prompt-engineering
```

All apps: `belt app list`.

---
name: ai-book-cover-design
description: "Design book covers with genre conventions, typography rules and AI image generation via the belt CLI. Covers fiction and non-fiction genres, sizing, thumbnail testing, iteration. Use for: self-publishing, ebook covers, print covers, audiobook covers, cover mockups. Triggers: book cover, cover design, ebook cover, book art, novel cover, self publishing cover, kindle cover, audiobook cover, book jacket, cover illustration, fiction cover, nonfiction cover"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Book Cover Design

Generate genre-matched cover art with image apps on inference.sh, then add text in a design tool.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Match the genre conventions in Reference. Readers skip a cover that signals the wrong genre.
2. DO NOT let the image app render text. It garbles letters. Add all text in a design tool.
3. The title MUST be readable at 80 px wide.
4. Keep detail low. Use negative space. Busy art turns muddy at small sizes.
5. Use asymmetry on purpose. Do not center everything.
6. Prefer classic genre conventions to short-lived trends.

## Procedure

1. Generate 5+ concepts across apps. Use a portrait size (832 x 1248 or 2:3):
   ```bash
   belt app run falai/flux-dev-lora --input '{"prompt": "...", "width": 832, "height": 1248}' --no-wait
   belt app run bytedance/seedream-5-5 --input '{"prompt": "..."}' --no-wait
   belt app run xai/grok-imagine-image-2-0 --input '{"prompt": "...", "aspect_ratio": "2:3"}' --no-wait
   ```
   Seedream also takes `"size": "2K"`. Prompt examples by genre are in Reference.
2. Refine the best concept with image-to-image:
   ```bash
   belt app run bytedance/seedream-5-5 --input '{
     "prompt": "make the sky more dramatic with storm clouds, increase contrast",
     "images": ["path/to/best-concept.png"]
   }'
   ```
3. Upscale for print:
   ```bash
   belt app run falai/topaz-image-upscaler --input '{
     "image": "path/to/final-cover.png",
     "upscale_factor": 4
   }'
   ```
4. Add title, subtitle and author in a design tool:
   1. Title: largest, top 1/3.
   2. Subtitle: smaller, below the title or at the bottom.
   3. Author: bottom. Size depends on author recognition. It must not compete with the title.
5. Run the thumbnail test. Shrink the cover to 80 px wide. If the title is unreadable or the genre is unclear, redesign.
6. Check before delivery:
   - Genre is clear from color and composition.
   - No AI-generated text.
   - Works in color and greyscale.
   - Dimensions fit the target platform.
   - 300 DPI for print, 2500 px+ for digital.
   - Spine text readable (print).

## Reference

### Fiction conventions

| Genre | Palette | Imagery | Type | Mood |
|---|---|---|---|---|
| Thriller/Mystery | Black, navy, blood red | Lone figure, urban scenes, shadows | Bold sans-serif, all caps | Tense, ominous |
| Romance | Pink, red, gold, soft purple | Couples, flowers, scenic backdrops | Script/cursive, elegant serif | Passionate, dreamy |
| Sci-Fi | Blue, teal, purple, silver | Space, tech, geometric shapes | Clean futuristic sans-serif | Vast, technological |
| Fantasy | Saturated emerald, crimson, gold | Swords, magic, landscapes, creatures | Decorative ornamental serif | Epic, magical |
| Literary | Muted, sophisticated | Abstract, minimal, symbolic | Understated elegant serif | Thoughtful, artistic |
| Horror | Dark, high-contrast accents | Faces, shadows, isolation, decay | Distressed, bold, dripping | Dread, unease |
| Historical | Sepia, period-accurate muted | Period clothing, architecture, artifacts | Classical serif | Nostalgic, authentic |

### Non-fiction conventions

| Category | Style | Imagery | Type |
|---|---|---|---|
| Business/Self-help | Clean, bold, 2-3 colors | Minimal or none, optional icon | Large bold sans-serif |
| Memoir | Personal, warm | Author photo or atmospheric scene | Serif and sans mix |
| Science/Academic | Professional, structured | Diagrams, abstract visuals | Clean serif |
| Cookbook | Bright, appetizing | Hero food photo | Warm fonts |
| Travel | Vibrant, aspirational | Destination photo | Adventure-style fonts |

### Font pairs (title + author)

Thriller: bold sans-serif + condensed sans-serif. Romance: script + elegant serif. Sci-Fi: geometric sans-serif for both. Fantasy: decorative/medieval serif + clean serif. Business: heavy bold sans-serif + light sans-serif subtitle.

### Sizes

| Print format | Trim | Use |
|---|---|---|
| Mass market paperback | 4.25 x 6.87" | Genre fiction |
| Trade paperback | 5.5 x 8.5" | Most fiction/non-fiction |
| Standard | 6 x 9" | Non-fiction, textbooks |
| Large format | 7 x 10" | Coffee table, art books |

| Digital platform | Size | Ratio |
|---|---|---|
| Amazon Kindle | 2560 x 1600 px (min 1000 x 625) | 1.6:1 |
| Apple Books | min 1400 x 1873 px | ~3:4 |
| General ebook | 2500 x 3750 px | 2:3 |

Spine width (approx., depends on paper): pages / 400 = inches. 200 pages = ~0.5", 400 pages = ~1.0".

Thumbnail sizes: 80 x 120 px (Amazon), 60 x 90 px (search), ~40 x 60 px (mobile grids). At thumbnail size, genre, title and mood must be clear.

### Layout zones

| Zone | Content |
|---|---|
| Top 1/3 | Title, largest text. Shows in thumbnails. |
| Middle | Main image, the emotional hook |
| Bottom | Subtitle, author. Less critical at thumbnail size. |

### Prompt examples

| Genre | App | Prompt (+ fields) |
|---|---|---|
| Thriller | `falai/flux-dev-lora` | "dark cinematic book cover scene, silhouette of a person before a foggy bridge at night, single streetlamp, long shadows, noir, high contrast, desaturated blue tint" (`width` 832, `height` 1248) |
| Romance | `bytedance/seedream-5-5` | "romantic soft-focus scene, couple silhouetted against golden sunset on a beach, warm pink and gold tones, bokeh, dreamy" (`size` "2K") |
| Sci-Fi | `falai/flux-dev-lora` | "science fiction book cover art, massive space station orbiting a ringed planet, deep blue and teal palette, nebula, cinematic scale" (832 x 1248) |
| Fantasy | `xai/grok-imagine-image-2-0` | "epic fantasy book cover illustration, stone castle on a cliff over a misty valley, magical aurora, emerald and gold" (`aspect_ratio` "2:3") |
| Business | `falai/flux-dev-lora` | "minimal abstract book cover background, gradient from deep navy to white, subtle geometric pattern, negative space" (832 x 1248) |

List all apps: `belt app list`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@prompt-engineering
npx skills add spirit-sh/superpowers@image-upscaling
```

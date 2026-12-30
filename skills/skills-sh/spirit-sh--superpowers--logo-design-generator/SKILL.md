---
name: logo-design-generator
description: "Design rules and AI image prompting for logos with the inference.sh belt CLI. Covers logo types, prompt structure, scalability rules, color, iteration and file delivery. Use for: brand identity, startup logos, app icons, favicons, logo concepts. Triggers: logo design, create logo, brand logo, logo generation, ai logo, logo maker, icon design, brand mark, logo concept, startup logo, app icon logo"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Logo Design Guide

Create logo concepts with image apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Image apps do not render text reliably. Letters come out distorted or misspelled.
   Generate the symbol only. Add the name in Figma, Canva or Illustrator.
2. Use max 2-3 colors. The logo MUST also work in one color.
3. Image apps output PNG. For SVG, trace the output in a vector tool or use an AI-to-SVG converter.

## Procedure

1. Select a logo type from the Reference table.
2. Write the prompt in this form:
   ```
   flat vector logo of [subject], [style], [color constraint], [background], [additional detail]
   ```
3. Generate 5-10 broad concepts:
   ```bash
   for i in {1..5}; do
     belt app run falai/flux-dev-lora --input '{
       "prompt": "flat vector logo of a compass rose, minimal geometric, single color, white background"
     }' --no-wait
   done
   ```
   Set the size if needed: add `"width": 1024, "height": 1024`.
4. Refine the best concept:
   ```bash
   belt app run falai/flux-dev-lora --input '{"prompt": "flat vector logo of a geometric compass rose with a north star, minimal line art, navy blue, white background, negative space design"}'
   ```
5. Generate the final at high resolution:
   ```bash
   belt app run bytedance/seedream-5-5 --input '{"prompt": "flat vector logo of a geometric compass rose, minimal clean design, navy blue single color, pure white background", "size": "2K"}'
   ```
6. Upscale for production:
   ```bash
   belt app run falai/topaz-image-upscaler --input '{"image": "path/to/best-logo.png", "upscale_factor": 4}'
   ```
7. Check the result with the scalability checklist.
8. List all apps: `belt app list`

Alternative concept app: `belt app run xai/grok-imagine-image-2-0 --input '{"prompt": "minimal abstract logo mark, line art, single teal color, white background"}'`

## Reference

### Logo types

| Type | Form | Use when | Example |
|---|---|---|---|
| Wordmark | Styled company name | Short, strong name (< 10 chars) | Google, Coca-Cola |
| Lettermark | Initials | Long or formal name | IBM, HBO, CNN |
| Pictorial | Recognizable symbol | Brand works without text | Apple, Twitter bird |
| Abstract | Geometric, non-literal shape | Tech or conceptual brands | Nike swoosh, Pepsi |
| Mascot | Character illustration | Friendly, food or sports brands | KFC Colonel, Pringles |
| Combination | Icon plus wordmark | New brand that needs both | Burger King, Adidas |

### Prompt keywords

| Use | Do not use (reason) |
|---|---|
| flat vector logo, simple minimal icon, single color silhouette, geometric logo mark, clean lines, negative space design, line art logo, flat design icon, minimalist symbol | photorealistic logo (logos are not photos), 3D rendered logo (does not scale down), gradient logo (inconsistent), logo with text "Company Name" (text fails) |

### Sizes

| Context | Size | Requirement |
|---|---|---|
| Favicon | 16x16 px | Silhouette recognizable |
| App icon | 1024x1024 px | Full detail visible |
| Social avatar | 400x400 px | Clear at a glance |
| Business card | ~1 inch | Clean print |
| Billboard | 10+ feet | No pixelation, simple shape |

Scalability checklist: recognizable as a 16 px favicon (squint test); works black on white and inverted; no small details or thin lines that disappear when shrunk; clear silhouette without color.

### Color

- Blue: trust, professional (finance, tech, healthcare).
- Red: energy, urgency (food, entertainment, retail).
- Green: growth, nature (health, sustainability, finance).
- Orange: friendly, creative (startups, youth brands).
- Purple: luxury, wisdom (beauty, education).
- Black: premium, elegant (fashion, luxury, tech).

Test the logo on light and dark backgrounds.

### Delivery formats

| Format | Use |
|---|---|
| SVG | Scalable vector, web, editing |
| PNG, transparent | Digital, presentations |
| PNG, white background | Documents, email signatures |
| ICO / favicon | Website favicon (16, 32, 48 px) |
| High-res PNG (4096 px+) | Print, billboards |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Unclear when small | Too much detail | Simplify shapes |
| Fails in black and white | Design depends on color | Design in black first |
| Garbled letters | Text in the prompt | Generate icon only, add text manually |
| Looks dated | Glows, shadows | Use flat design |
| Expensive to print | Too many colors | Max 2-3 colors |
| Looks unfinished | Asymmetry without purpose | Use deliberate asymmetry or balance |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@prompt-engineering
```

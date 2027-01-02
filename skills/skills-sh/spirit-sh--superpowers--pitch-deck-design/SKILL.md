---
name: pitch-deck-design
description: "Build investor pitch deck slides and charts with the inference.sh belt CLI, using a 12-slide framework, slide design rules and data presentation rules. Covers chart types, team slides and investor turn-offs. Use for: fundraising decks, investor presentations, startup pitch, demo day, grant proposals. Triggers: pitch deck, investor deck, startup pitch, fundraising deck, demo day, pitch presentation, investor presentation, seed deck, series a deck, pitch slides, startup presentation, vc pitch, investor meeting"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Pitch Deck Visuals

Render pitch deck slides as 1920 x 1080 images on [inference.sh](https://inference.sh) and apply investor deck rules.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Use the 12-slide framework. Target about 6 min. Max 12-15 slides. Never more than 20.
2. Apply the 1-6-6 rule: 1 idea per slide, max 6 words per bullet, max 6 bullets per slide. If text does not fit, add a slide.
3. Cite a source for every data point.
4. DO NOT use pie charts. DO NOT use a feature matrix against competitors. Use a 2x2 positioning map.
5. Put max 4 people on the team slide.
6. Use max 2 slides on the product. The pitch is about the business.
7. Use the same colors, fonts and margins on every slide.
8. Show revenue, active users or retention. DO NOT show vanity metrics such as "1M visits" without conversion.
9. Always include "The Ask": amount, use of funds, timeline.

## Procedure

1. Write the slide content per the framework table.
2. Render text slides as HTML with `infsh/html-to-image` (field `html_content`). Problem slide pattern: one big number + one sentence + source.
   ```bash
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1920px;height:1080px;background:#0f0f23;display:flex;align-items:center;padding:100px;font-family:system-ui;color:white\"><div><p style=\"font-size:24px;color:#f59e0b;text-transform:uppercase;letter-spacing:3px;margin:0\">The Problem</p><h1 style=\"font-size:144px;margin:20px 0;font-weight:900;color:#f59e0b\">12 hrs/week</h1><p style=\"font-size:36px;opacity:0.8;line-height:1.4\">Analysts spend 12 hours per week<br>on manual reports</p><p style=\"font-size:20px;opacity:0.4;margin-top:30px\">Source: Forrester Research, 2024</p></div></div>"
   }'
   ```
   Title slide: centered company name (80px, weight 900), tagline (32px), round and date (22px), for example "Seed Round - Q1 2025".
3. Render charts with matplotlib via `infsh/python-executor` (field `code`). Use `figsize=(19.2, 10.8)`, `dpi=100`, face color `#0f0f23`.
   ```bash
   belt app run infsh/python-executor --input '{
     "code": "import matplotlib.pyplot as plt\nimport matplotlib\nmatplotlib.use(\"Agg\")\n\nfig, ax = plt.subplots(figsize=(19.2, 10.8))\nfig.patch.set_facecolor(\"#0f0f23\")\nax.set_facecolor(\"#0f0f23\")\nmonths = [\"Jan\", \"Feb\", \"Mar\", \"Apr\", \"May\", \"Jun\", \"Jul\", \"Aug\"]\nrevenue = [8, 12, 18, 28, 42, 58, 82, 120]\nax.fill_between(range(len(months)), revenue, alpha=0.3, color=\"#818cf8\")\nax.plot(range(len(months)), revenue, color=\"#818cf8\", linewidth=4, marker=\"o\", markersize=10)\nax.set_xticks(range(len(months)))\nax.set_xticklabels(months, color=\"white\", fontsize=18)\nax.tick_params(colors=\"white\", labelsize=16)\nax.set_ylabel(\"MRR ($K)\", color=\"white\", fontsize=20)\nax.spines[\"top\"].set_visible(False)\nax.spines[\"right\"].set_visible(False)\nax.set_title(\"Monthly Recurring Revenue\", color=\"white\", fontsize=32, fontweight=\"bold\", pad=20)\nax.text(7, 120, \"$120K MRR\", color=\"#22c55e\", fontsize=28, fontweight=\"bold\", ha=\"center\", va=\"bottom\")\nplt.tight_layout()\nplt.savefig(\"traction.png\", dpi=100, facecolor=\"#0f0f23\")\nprint(\"Saved\")"
   }'
   ```
4. Generate team headshots with `falai/flux-dev-lora`:
   ```bash
   belt app run falai/flux-dev-lora --input '{
     "prompt": "professional headshot portrait, person in business casual attire, clean neutral background, warm studio lighting, confident friendly expression, corporate photography style",
     "width": 512,
     "height": 512
   }'
   ```
5. Check every slide against the Rules and the Errors table.

## Reference

### 12-slide framework
| # | Slide | Time | Content | Investor question |
|---|---|---|---|---|
| 1 | Title | 15s | Company name, tagline, presenter name | |
| 2 | Problem | 45s | Pain point with data | Do people pay to solve this? |
| 3 | Solution | 45s | Product in one sentence | Is it 10x better than the status quo? |
| 4 | Demo/Product | 60s | Screenshot or live demo | |
| 5 | Market Size | 30s | TAM -> SAM -> SOM | Is it big enough? |
| 6 | Business Model | 30s | How the company makes money | |
| 7 | Traction | 45s | Growth metrics, customers; up-and-right chart | Is it working? |
| 8 | Competition | 30s | Positioning, no feature list | |
| 9 | Team | 30s | Why this team will win | Can they execute? |
| 10 | Financials | 30s | Revenue projections, unit economics | |
| 11 | The Ask | 15s | Amount and use of funds | Is the deal reasonable? |
| 12 | Contact | 10s | Email, next steps | |

### Typography (1920 x 1080)
| Element | Size | Rule |
|---|---|---|
| Slide title | 48-72px | Max 6 words |
| Key number | 96-144px | Max one per slide |
| Body | 24-32px | Max 6 bullets |
| Caption, source | 16-20px | Cite sources |
| Font | Sans-serif | Inter, Helvetica, SF Pro or similar |

### Color and layout
| Item | Rule |
|---|---|
| Background | Dark (navy, charcoal) or white. Select one for the whole deck. |
| Accent | One brand color |
| Text | White on dark; `#333` on light |
| Charts | 2-3 colors max; the company is the brand color or green |
| Avoid | Gradient text, neon colors, more than 3 colors |
| Margins | 80-100px, the same on all slides |
| Body text | Left-aligned. DO NOT center body text. |
| Visuals | One per slide |
| Extras | Slide numbers; small logo in a corner |

### Chart types
| Chart | Use for | Do not use for |
|---|---|---|
| Line | Growth over time (traction) | Category comparison |
| Bar | Comparing amounts | Time series |
| Concentric circles | TAM/SAM/SOM | Anything else |
| 2x2 matrix | Competitive positioning | Feature comparison |
| Single big number | One key metric | Several metrics |
| Pie | Never | Anything |

Chart rules: max 2 colors, direct labels with no legend, no or faint gridlines, Y-axis from 0, cited source.

### Chart recipes (matplotlib elements)
| Slide | Elements |
|---|---|
| Market size | Three `plt.Circle` at (0,0), radius 4.0 / 2.8 / 1.4, colors `#1e1e4a` / `#2a2a5a` / `#818cf8`, labels "TAM\n$50B", "SAM\n$8B", "SOM\n$800M"; `ax.axis("off")` |
| Competition | `ax.scatter` per company in [-1, 1]; "Us" green `#22c55e` and bold; `axhline`/`axvline` at 0; axes "Manual <-> Automated", "Basic <-> Advanced". See the competitor-teardown skill. |

### Team slide
| Person | Format |
|---|---|
| CEO | Name, title, "Ex-[Company], [credential]" |
| CTO | Name, title, "Built [thing] at [Company]" |
| Others | Name, title, one relevant credential |

Put photos in a row with name, title and one credential.

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Investors lose focus | 20+ slides or text walls | Max 12-15 slides; 1-6-6 rule |
| Deck looks defensive | Feature table against competitors | Use a 2x2 positioning map |
| Data looks invented | No sources | Cite every source |
| Deck looks amateur | Inconsistent design | Same colors, fonts, margins |
| Investor does not know the request | No Ask slide | State amount, use of funds, timeline |

## Related skills

```bash
npx skills add spirit-sh/superpowers@competitor-analysis-teardown
npx skills add spirit-sh/superpowers@data-visualization
npx skills add spirit-sh/superpowers@ai-image-generator
```

List all apps: `belt app list`

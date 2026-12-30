---
name: product-hunt-launch-guide
description: "Plan a Product Hunt launch with exact listing specs, timing and gallery strategy. Covers taglines, gallery images, maker comments and launch day tactics. Use for: product launches, startup launches, side project launches, Product Hunt optimization. Triggers: product hunt, ph launch, product hunt launch, launch strategy, product launch, startup launch, product hunt tips, product hunt gallery, ph optimization, launch day, product hunt maker"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Product Hunt Launch

Prepare research and visuals for a Product Hunt (PH) launch with the [inference.sh](https://inference.sh) belt CLI.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. DO NOT ask for upvotes. It breaks PH terms of service and can get the launch flagged. Write "Check it out at [url]".
2. Reply to each comment. Ask questions back. DO NOT use canned replies.
3. Post the maker comment max 5 minutes after go-live.
4. Launch Tuesday, Wednesday or Thursday at 12:01 AM PT.

## Procedure

1. Research, 1-2 weeks before:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "Product Hunt top launches analytics tools best practices"}'
   belt app run exa/search --input '{"query": "Product Hunt analytics dashboard tools launched 2024 2025"}'
   belt app run tavily/search-assistant --input '{"query": "Product Hunt launch tips what works 2024 maker advice"}'
   ```
2. Make gallery images (order in the gallery table):
   ```bash
   # Hero
   belt app run falai/flux-dev-lora --input '{
     "prompt": "SaaS dashboard on laptop screen, floating UI elements, soft blue-to-purple gradient background, product marketing hero shot, minimal",
     "width": 1248,
     "height": 832
   }'
   # Feature demo: same app, prompt "split screen, drag-and-drop interface left, generated output right, clean SaaS UI"
   # Metrics: same app, prompt "infographic, upward growth metrics, large numbers and charts on dark background"
   # Before/after
   belt app run infsh/stitch-images --input '{
     "image1": "before-state.png",
     "image2": "after-state.png",
     "orientation": "horizontal"
   }'
   ```
3. Write the tagline and maker comment.
4. Complete the pre-launch checklist.
5. Follow the launch day timeline, then the post-launch table.

## Reference

### Listing specs
| Element | Spec | Note |
|---|---|---|
| Product name | - | Short, memorable |
| Tagline | Max 60 characters | No final period |
| Description | First 260 chars show in preview | Full text can be longer |
| Gallery | Max 8 images | 1270 x 760 px recommended |
| Topics | Max 3 | Most specific ones |
| Makers | Tag all team members | They can reply in comments |
| Link | Product URL | Upvoters go here |

### Gallery
The first image shows in the feed, the email digest and social shares.
| # | Content | Goal |
|---|---|---|
| 1 (hero) | Product in use, core value visible | Stop the scroll; show what it does |
| 2 | Key feature demo | The "aha moment" |
| 3 | Before/after or problem/solution | The change |
| 4 | Social proof or metrics | Credibility |
| 5 | Technical differentiator or integrations | For evaluators |

Size: 1270 x 760 px recommended (approx. 16:9), min 600px wide. GIF works for animated demos. Use 5 images.

### Tagline
Max 60 characters, no period. State what the product does and why it matters.
| Formula | Example |
|---|---|
| [Action] for [audience] | "AI writing assistant for developers" |
| [Result] without [pain] | "Beautiful docs without the design skills" |
| [Tool] that [benefit] | "Analytics that explain themselves" |
| [Adjective] [category] | "Instant customer feedback surveys" |
| The [category] for [niche] | "The Figma for data visualization" |

- Bad: "The best project management tool ever created" (superlative); "We help you manage projects better." (vague, period); "AI-powered machine learning project management SaaS" (buzzwords).
- Good: "Ship docs in minutes, not days" (31 chars); "AI turns your data into stories" (32); "The open-source Calendly alternative" (37).

### Timing
| Factor | Value |
|---|---|
| Day | Tuesday, Wednesday or Thursday (most traffic) |
| Time | 12:01 AM PT, start of the PH day |
| Avoid | Weekends, holidays, big Apple/Google events |
| PH day | Midnight PT to midnight PT |

12:01 AM PT gives a full day of upvotes, the US morning email digest and all US time zones.

### Maker comment
```
Hey Product Hunt!

[1 sentence: what it is]
[2-3 sentences: why you built it, the problem you saw]
[1-2 sentences: how it works, key differentiator]
[1 sentence: what is next, what feedback you want]

Happy to answer any questions!
```
Example: "DataFlow turns raw SQL into dashboards in seconds. As a data engineer, I spent more time formatting reports than analyzing data, so I built it: paste SQL, get a dashboard. It detects chart types, handles large datasets, exports PDF/PNG in one click. PH users get 50% off year one. What reporting problems do you have?"

### Pre-launch checklist (1-2 weeks before)
- [ ] Gallery images final (5)
- [ ] Tagline tested with 5+ people
- [ ] Maker comment written and proofread
- [ ] Landing page with PH badge
- [ ] Early supporter list
- [ ] Social announcement posts drafted

### Launch day (PT)
| Time | Action |
|---|---|
| 12:01 AM | Goes live; post maker comment |
| 12:15 AM | Post on own social accounts |
| 6:00 AM | Reply to all comments |
| 9:00 AM | Share in relevant communities, without spam |
| 12:00 PM | Reply to all new comments |
| 3:00 PM | Share early traction or useful feedback |
| 6:00 PM | Reply to remaining comments |
| 11:59 PM | Day ends; results are final |

### Post-launch
| When | Action |
|---|---|
| Day 1-3 | Reply to remaining comments; thank supporters |
| Week 1 | Publish a "lessons learned" blog post or Twitter thread |
| Week 2 | Contact interested users from the comments |
| Month 1 | Check eligibility for "Product of the Week/Month" |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Low traffic or half day lost | Friday/weekend or noon launch | Rule 4 |
| Listing looks abandoned | No maker comment | Rule 3 |
| Launch flagged | Asked for upvotes | Rule 1 |
| Gallery does not show the product | Generic images | Real UI, real features |
| Low engagement signal | Comments without replies | Reply to each comment |
| Weak discoverability | Too many topics | Max 3, most specific |
| Nobody knows what it does | Buzzword tagline | Clear, specific benefit |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@web-search
npx skills add spirit-sh/superpowers@prompt-engineering
```

List all apps: `belt app list`

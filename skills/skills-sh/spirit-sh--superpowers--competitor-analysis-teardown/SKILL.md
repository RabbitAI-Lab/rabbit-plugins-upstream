---
name: competitor-analysis-teardown
description: "Run a structured competitor analysis with web research and screenshots through the inference.sh belt CLI: feature matrix, pricing comparison, SWOT, positioning map, UX review, review mining, visual deliverables. Use for: market research, competitive intelligence, investor decks, product strategy, sales enablement. Triggers: competitor analysis, competitive analysis, competitor teardown, market research, competitive intelligence, swot analysis, competitor comparison, market landscape, competitor review, competitive landscape, feature comparison, market positioning"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Competitor Teardown

Research competitors with inference.sh apps and build comparison deliverables.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Research the market and each company:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "top note-taking apps comparison 2024 market share"}'
   belt app run tavily/search-assistant --input '{"query": "RivalCo company overview funding team size 2024"}'
   belt app run exa/search --input '{"query": "RivalCo funding round series valuation investors"}'
   belt app run tavily/search-assistant --input '{"query": "RivalCo latest news announcements 2024"}'
   ```
2. Research the product and its price:
   ```bash
   belt app run exa/search --input '{"query": "RivalCo vs alternatives feature comparison review"}'
   belt app run tavily/extract --input '{"urls": ["https://rival.example.com/pricing"]}'
   ```
3. Mine reviews (sources in Reference):
   ```bash
   belt app run tavily/search-assistant --input '{"query": "RivalCo G2 Capterra reviews pros cons complaints 2024"}'
   belt app run exa/search --input '{"query": "reddit RivalCo alternative frustration switching"}'
   ```
4. Take UX screenshots of the homepage, `/pricing` and `/signup`:
   ```bash
   belt app run infsh/agent-browser --input '{"url": "https://rival.example.com/signup"}'
   ```
5. Build the feature matrix, pricing table and one SWOT per competitor (templates in Reference).
6. Draw the positioning map:
   ```bash
   belt app run infsh/python-executor --input '{
     "code": "import matplotlib\nmatplotlib.use(\"Agg\")\nimport matplotlib.pyplot as plt\nfig, ax = plt.subplots(figsize=(10, 10))\npts = {\"You\": (-0.3, -0.3), \"Competitor A\": (0.5, 0.6), \"Competitor B\": (0.6, -0.4), \"Competitor C\": (-0.4, 0.5)}\nfor n, (x, y) in pts.items():\n    ax.scatter(x, y, s=200 if n == \"You\" else 150, c=\"#22c55e\" if n == \"You\" else \"#6366f1\", zorder=5)\n    ax.annotate(n, (x, y), textcoords=\"offset points\", xytext=(10, 10), fontsize=12, fontweight=\"bold\")\nax.axhline(0, color=\"grey\", linewidth=0.5)\nax.axvline(0, color=\"grey\", linewidth=0.5)\nax.set_xlim(-1, 1)\nax.set_ylim(-1, 1)\nax.set_xlabel(\"Simple <-> Complex\", fontsize=14)\nax.set_ylabel(\"SMB <-> Enterprise\", fontsize=14)\nax.set_title(\"Competitive Positioning Map\", fontsize=16, fontweight=\"bold\")\nax.grid(True, alpha=0.3)\nplt.tight_layout()\nplt.savefig(\"positioning-map.png\", dpi=150)\nprint(\"Saved\")"
   }'
   ```
7. Put screenshots side by side. One run joins 2 images. To add a third, stitch the result with the next image:
   ```bash
   belt app run infsh/stitch-images --input '{"image1": "your-homepage.png", "image2": "competitorA-homepage.png", "orientation": "horizontal"}'
   ```
8. Write the deliverables (Reference).

## Reference

### 7-layer analysis

| Layer | Analyze | Source |
|---|---|---|
| 1. Product | Features, UX, quality | Screenshots, free trial |
| 2. Pricing | Plans, model, hidden costs | Pricing page, sales call |
| 3. Positioning | Messaging, tagline, ICP | Website, ads |
| 4. Traction | Users, revenue, growth | Web search, press, funding |
| 5. Reviews | User-reported strengths and weaknesses | G2, Capterra, App Store |
| 6. Content | Blog, social, SEO | Website, social profiles |
| 7. Team | Size, key hires, background | LinkedIn, About page |

### Feature matrix

```markdown
| Feature | Your Product | Competitor A | Competitor B | Competitor C |
|---------|:---:|:---:|:---:|:---:|
| Real-time collaboration | ✅ | ✅ | ❌ | ✅ |
| API access | ✅ | Paid only | ✅ | ❌ |
| SSO/SAML | ✅ | Enterprise | ✅ | Enterprise |
| Free tier | ✅ (unlimited) | ✅ (3 users) | ❌ | ✅ (1 project) |
| Integrations | 50+ | 100+ | 30+ | 20+ |
```
- Symbols: ✅ full support, ⚠️ or "Partial" limited, ❌ not available.
- Write conditions in the cell: "Paid only", "Enterprise tier", "Beta".
- Put the rows where the user's product wins first.

### Pricing table

```markdown
| | Your Product | Competitor A | Competitor B |
|---------|:---:|:---:|:---:|
| **Free tier** | Yes, 5 users | Yes, 3 users | No |
| **Starter** | $10/user/mo | $15/user/mo | $12/user/mo |
| **Enterprise** | Custom | Custom | $50/user/mo |
| **Billing** | Monthly/Annual | Annual only | Monthly/Annual |
| **Annual discount** | 20% | 15% | 25% |
| **Min seats** | 1 | 5 | 3 |
| **Hidden costs** | None | Setup fee $500 | API calls metered |
```
Check for: minimum seats, annual-only billing, feature gates between tiers, overage charges, setup or onboarding fees, contract lock-in.

### SWOT (one per competitor)

| Quadrant | Example items |
|---|---|
| Strengths | Brand recognition, large integration ecosystem, enterprise sales team |
| Weaknesses | Slow feature releases, onboarding over 30 min, no free tier |
| Opportunities | AI features not shipped, mid-market expansion, new countries |
| Threats | AI-native entrants, pricing complaints, key engineers leaving (LinkedIn) |

### Positioning map axes

| Use | Do not use |
|---|---|
| Simple <-> Complex | Good <-> Bad |
| SMB <-> Enterprise | Cheap <-> Expensive (too obvious) |
| Self-serve <-> Sales-led | Old <-> New |
| Specialized <-> General | Small <-> Large |
| Opinionated <-> Flexible | |

### Review sources

| Platform | Use for | URL pattern |
|---|---|---|
| G2 | B2B SaaS products | g2.com/products/[product]/reviews |
| Capterra | Business software | capterra.com/software/[id]/reviews |
| App Store | iOS apps | apps.apple.com |
| Google Play | Android apps | play.google.com |
| Product Hunt | Launches | producthunt.com/posts/[product] |
| Reddit | Candid opinions | reddit.com/r/[relevant-sub] |

Extract: most praised features, most frequent complaints (the user's opportunity), reasons for switching, feature requests, what users say when they compare.

### Deliverables

1. Executive summary, 1 page: market size and growth ($[X]B, [Y]% per year), key competitors (leader, challenger, niche), the user's position, one key insight, and a metrics table (users, starter price, G2 rating per company).
2. Detailed report per competitor: overview (size, funding, team), product and UX screenshots, pricing, SWOT, review analysis, position against the user, opportunity summary.

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Positioning, pricing, traction missing | Only features analyzed | Use the 7 layers |
| Low credibility | Biased analysis | State competitor strengths |
| Wrong conclusions | Old data | Date research, refresh each quarter |
| Analysis paralysis | Too many competitors | Keep the top 3-5 direct competitors |
| Data without insight | No "so what" | End each section with implications |

## Related skills

```bash
npx skills add spirit-sh/superpowers@web-search
npx skills add spirit-sh/superpowers@prompt-engineering
```

All apps: `belt app list`.

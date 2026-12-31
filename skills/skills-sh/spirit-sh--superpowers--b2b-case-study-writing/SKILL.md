---
name: b2b-case-study-writing
description: "Write B2B case studies with the STAR framework, research and charts made with the inference.sh belt CLI. Covers structure, customer quotes, metrics and distribution formats. Use for: customer success stories, portfolio pieces, sales enablement, marketing content. Triggers: case study, customer story, success story, b2b case study, client testimonial, customer case study, portfolio case study, use case, customer win, results story"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Case Study Writing

Write a B2B case study with research and charts from [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. The story is about the customer, not the product.
2. Quantify every claim. Example: "spending 40 hours/week on manual data entry", not "had data problems".
3. Always show the "before" state and a timeframe for the result.
4. Total length: 800-1200 words. Longer loses readers. Shorter lacks credibility.
5. Attribute every quote: full name, title, company.
6. Get customer approval of the final version before publication. Missing sign-off is a legal and relationship risk.

## Procedure

1. Research industry context and benchmarks:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "average e-commerce order processing time benchmark 2024"}'
   belt app run exa/search --input '{"query": "order management automation solutions market overview"}'
   belt app run exa/answer --input '{"query": "What share of e-commerce businesses still process orders manually?"}'
   ```
2. Write the headline. State the quantified result. Example: "How Company X Reduced Onboarding Time by 60% with [Product]". DO NOT use "Company X Case Study".
3. Add a snapshot box at the top: Company, Industry, Size, Challenge, Result, Product.
4. Write the STAR sections (Reference).
5. Make a before/after chart with `infsh/python-executor`:
   ```bash
   belt app run infsh/python-executor --input '{
     "code": "import matplotlib.pyplot as plt\nimport matplotlib\nmatplotlib.use(\"Agg\")\n\ncategories = [\"Processing Time\", \"Error Rate\", \"Cost per Order\"]\nbefore = [4, 12, 8.50]\nafter = [0.75, 1.5, 2.10]\nx = range(len(categories))\nw = 0.35\nfig, ax = plt.subplots(figsize=(10, 6))\nax.bar([i - w/2 for i in x], before, w, label=\"Before\", color=\"#ef4444\")\nax.bar([i + w/2 for i in x], after, w, label=\"After\", color=\"#22c55e\")\nax.set_xticks(x)\nax.set_xticklabels(categories)\nax.legend()\nax.set_title(\"Impact of Implementation\")\nplt.tight_layout()\nplt.savefig(\"results-chart.png\", dpi=150)\nprint(\"Chart saved\")"
   }'
   ```
6. Add quotes: 1 in the Challenge section (the pain), 1-2 in Results (the outcome).
7. Make the text easy to skim: headers, bold, bullets.
8. Run the checklist. Send the draft to the customer for approval.

## Reference

### STAR sections
| Section | Words | Content |
|---|---|---|
| Situation | 100-150 | Customer industry, size, location; context before the problem; 1-2 sentences of background |
| Task | 100-150 | The challenge, quantified; stakes if unsolved (lost revenue, churn, missed deadlines); a quote on the frustration |
| Action | 200-300 | What was implemented; timeline ("deployed in 2 weeks"); key decisions; why they chose it, in brief; 2-3 features that solved the challenge |
| Result | 100-200 | Before/after metrics; timeframe ("within 3 months"); unexpected benefits; a quote on the outcome |

### Metrics
Write the before value, the after value and the change. Examples:
- "Reduced processing time from 4 hours to 45 minutes (81% decrease)"
- "Increased conversion rate from 2.1% to 5.8% (176% improvement)"
- "Saved $240,000 annually in operational costs"

DO NOT write "improved efficiency" or "saved time".

| Category | Examples |
|---|---|
| Time | Hours saved, time-to-completion, deployment speed |
| Money | Revenue increase, cost reduction, ROI |
| Efficiency | Throughput, error rate, automation rate |
| Growth | Users gained, market expansion, feature adoption |
| Satisfaction | NPS change, retention, fewer support tickets |

### Quotes
A usable quote has a specific fact. "We love the product." is not usable. Format:
```markdown
> "We went from 50 orders a day to 200, without adding anyone to the team."
>
> — Sarah Chen, VP Operations, Acme Corp
```

### Distribution formats
| Format | Where | Notes |
|---|---|---|
| Web page | /customers/ or /case-studies/ | Full version, SEO-optimized |
| PDF | Sales team, email attachment | Designed, downloadable, optional gate |
| Slide deck | Sales calls | 5-8 slides, mostly visual |
| One-pager | Trade shows | Snapshot + key metrics + quote |
| Social post | LinkedIn, Twitter | Key stat + quote + link |
| Video | Website, YouTube | Customer interview or animation |

Social snippet order: headline stat, short context (before numbers), after numbers, customer quote, CTA with link.

### Checklist
- [ ] Headline states the quantified result
- [ ] Snapshot box at the top
- [ ] Challenge is quantified
- [ ] 2-3 specific, attributed quotes
- [ ] Before/after metrics with timeframe
- [ ] 800-1200 words
- [ ] Skimmable layout
- [ ] Min one chart or before/after visual
- [ ] Customer approved the final version

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Reads like marketing | No numbers | Quantify every claim |
| Reads like a sales pitch | Text is about the product | Center the customer |
| Quotes lack credibility | Generic quotes | Use specific, attributed quotes |
| Impact is not visible | No "before" state | Show the starting point |
| Readers stop reading | Too long | Max 1200 words |

## Related skills

```bash
npx skills add spirit-sh/superpowers@web-search
npx skills add spirit-sh/superpowers@prompt-engineering
```

List all apps: `belt app list`

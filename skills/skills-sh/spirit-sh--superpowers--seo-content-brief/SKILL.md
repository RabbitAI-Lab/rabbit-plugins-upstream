---
name: seo-content-brief
description: "Create SEO content briefs with keyword research, search intent analysis and content structure. Covers SERP analysis, heading hierarchy, word count targets, internal linking. Use for: content briefs, SEO writing, blog strategy, content planning, keyword targeting. Triggers: seo content brief, content brief, seo brief, keyword research, search intent, content strategy, blog brief, seo writing, content planning, keyword targeting, serp analysis, content outline, seo article, blog seo"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# SEO Content Brief

Research a keyword and write a content brief with [inference.sh](https://inference.sh) search apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Analyze the top 3-5 results before you write.
2. Match the format of the top results. If the top 10 are listicles, write a listicle. A format that fights the SERP loses.
3. DO NOT target navigational queries.
4. Make one page per keyword cluster. Separate pages for variations cause keyword cannibalization.
5. Cover every topic the top results cover. Add the topics they miss.
6. Match or exceed the average word count of the top 3. DO NOT pad.
7. Use keywords naturally. Max 1-2% density. Keyword stuffing is penalized.
8. Answer "People Also Ask" questions in the content.
9. Give each piece a unique angle (see Reference).
10. Add 3-5 internal links per article. Write a meta description with keyword and CTA; if missing, Google writes a poor one.

## Procedure

1. Log in: `belt login`
2. See what ranks now:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "[your target keyword]"}'
   ```
3. Extract the top pages:
   ```bash
   belt app run tavily/extract --input '{"urls": ["https://top-result-1.com/article", "https://top-result-2.com/article"]}'
   ```
4. Find related questions and content gaps:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "[keyword] questions people ask FAQ"}'
   belt app run exa/search --input '{"query": "[keyword] [subtopic competitors miss]"}'
   ```
5. Research keywords:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "project management software long tail keywords related searches"}'
   belt app run exa/search --input '{"query": "questions about project management tools for startups"}'
   belt app run tavily/search-assistant --input '{"query": "site:competitor.com/blog top performing pages topics"}'
   ```
6. Group keywords into one cluster per page.
7. Fill the brief template. Build the heading outline with the heading rules.
8. Optional: make a comparison graphic:
   ```bash
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1200px;height:800px;background:white;padding:40px;font-family:system-ui\"><h2 style=\"font-size:28px;color:#1e293b;text-align:center\">Project Management Tools Comparison</h2><table style=\"width:100%;border-collapse:collapse;font-size:16px\"><tr style=\"background:#f1f5f9\"><th style=\"padding:12px;text-align:left\">Feature</th><th>Tool A</th><th>Tool B</th><th>Tool C</th></tr><tr><td style=\"padding:12px\">Free tier</td><td>Yes</td><td>Yes</td><td>No</td></tr></table></div>"
   }'
   ```

## Reference

### Brief template

```markdown
# Content Brief: [Working Title]

## Target
- **Primary keyword:** [exact keyword]
- **Secondary keywords:** [3-5 related terms]
- **Search intent:** [informational / commercial / transactional / navigational]
- **Target word count:** [X,XXX words]
- **Target URL:** /blog/[slug]

## Search Intent Analysis
- What is the searcher trying to accomplish?
- What format do top results use? (listicle, guide, comparison, tutorial)
- What questions need answering?

## Outline
H1: [Title with primary keyword]
  H2: [Section 1]
    H3: [Subsection]
  H2: [Section 2]

## Competitors to Beat
1. [URL] - [word count] - [what they do well] - [gap/weakness]

## Unique Angle
What makes this piece different/better than what already ranks?

## Internal Links
- Link TO: [existing pages to link to from this article]
- Link FROM: [existing pages that should link to this new article]
```

### Search intent

| Intent | Searcher goal | Format | Example query |
|---|---|---|---|
| Informational | Learn | Guide, tutorial, explainer | "what is CI/CD" |
| Commercial | Compare before buying | Comparison, listicle, review | "best CI/CD tools 2024" |
| Transactional | Buy or sign up | Product page, pricing page | "GitHub Actions pricing" |
| Navigational | Find one page | Do not target | "GitHub login" |

### Data to extract from top results

- Word count: your minimum (match or exceed top 3).
- Heading structure: what Google treats as complete coverage.
- Topics covered (cover all) and topics missed (your chance).
- Format: listicle, guide, tutorial, comparison.
- Media: images, videos, tables, infographics.
- Internal/external links: reference quality signals.

### Keyword metrics

| Metric | Meaning | Target |
|---|---|---|
| Search volume | Monthly searches | Niche-dependent; 100+ for long-tail |
| Keyword difficulty | Competition | < 30 new sites, < 50 established |
| CPC | Advertiser price | Higher = more commercial value |
| Search intent | User goal | Must match the content type |

Cluster example:
```
Primary: "best project management tools for small teams"
Cluster: "project management software small business", "project management tools comparison",
  "simple project management app", "project management for startups", "affordable project management software"
```

### Heading rules

| Rule | Reason |
|---|---|
| One H1, with the primary keyword | SEO standard, direct ranking signal |
| H2 = main section, each targets a secondary keyword or question | Topical coverage |
| H3 splits long H2 sections | Readability |
| Some H2s as questions | Targets "People Also Ask" |
| No skipped levels (H1 -> H3 without H2) | Logical hierarchy |

```
H1: Best Project Management Tools for Small Teams (2025)
  H2: How We Evaluated These Tools
  H2: Top 10 Project Management Tools Compared
    H3: 1. Tool A - Best for [use case]
  H2: Feature Comparison Table
  H2: How to Choose the Right Tool for Your Team
    H3: Team Size Considerations
  H2: Frequently Asked Questions
    H3: What is the easiest project management tool?
  H2: Conclusion
```

### Word count

| Type | Words | Use for |
|---|---|---|
| Short blog | 800-1,200 | News, updates, opinions |
| Standard blog | 1,500-2,000 | How-tos, tutorials |
| Long guide | 2,500-4,000 | Full guides, comparisons |
| Pillar | 4,000-7,000 | Definitive guides, hub pages |
| Glossary | 300-800 | Term definitions |

### On-page checklist

| Element | Rule |
|---|---|
| Title tag | Primary keyword + hook, 50-60 chars |
| Meta description | Keyword, 150-160 chars, CTA |
| URL slug | Short, with keyword: `/best-project-management-tools` |
| H1 | Primary keyword, matches intent |
| First 100 words | Primary keyword, natural |
| Image alt text | Descriptive, keyword where natural |
| Internal links | 3-5 to related content |
| External links | 2-3 authoritative sources |
| Schema markup | FAQ, HowTo or Article where it applies |

### Unique angles

| Angle | Example |
|---|---|
| Original data | "We surveyed 500 PMs - here's what they use" |
| Expert quotes | Interviews with practitioners |
| Real examples | Screenshots, case studies |
| More complete | Subtopics competitors skip |
| More current | New data, new tools, recent changes |
| Better visuals | Comparison tables, infographics, decision trees |

### Internal links

| Type | Purpose |
|---|---|
| Hub -> Spoke | Pillar links to all subtopics |
| Spoke -> Hub | Subtopic links to the pillar |
| Spoke -> Spoke | Related articles cross-link |
| Contextual | In-text link where the topic appears |

Use descriptive anchor text, not "click here". Link only relevant pages. Update old articles to link to new ones. Give the most important pages the most internal links.

## Related skills

```bash
npx skills add spirit-sh/superpowers@seo
npx skills add spirit-sh/superpowers@technical-blog-writing
npx skills add spirit-sh/superpowers@web-search
```

List all apps: `belt app list`

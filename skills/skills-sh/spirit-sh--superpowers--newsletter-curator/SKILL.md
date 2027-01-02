---
name: newsletter-curator
description: "Curate newsletters: source content, structure issues, grow subscribers. Covers issue formatting, link roundups, commentary style and sending cadence. Use for: email newsletters, link roundups, weekly digests, curated content, creator newsletters. Triggers: newsletter, email newsletter, newsletter curation, weekly digest, link roundup, curated newsletter, newsletter writing, newsletter format, subscriber growth, newsletter strategy, content curation, newsletter template"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Newsletter Curation

Source, write and grow a curated newsletter with the [inference.sh](https://inference.sh) belt CLI.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Write commentary for each link. A bare link list is a bookmark file.
2. Max 5-10 curated picks per issue.
3. Keep 90% value, max 10% promotion.
4. If an issue is weak, skip it. Do not send it.
5. Send on the same day and time each week.

## Procedure

1. Find content:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "[your niche] news this week latest developments"}'
   belt app run exa/search --input '{"query": "[your niche] research report statistics 2024"}'
   belt app run tavily/search-assistant --input '{"query": "site:reddit.com [your niche] discussion this week"}'
   belt app run exa/search --input '{"query": "[your niche] analysis deep dive opinion"}'
   ```
2. Filter each item with the quality filter.
3. Select a format. Fill the issue template.
4. Write commentary: [what happened] + [why it matters to the reader] + [your take or prediction].
5. Write the subject line. Max 50 characters.
6. Make a header image:
   ```bash
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:600px;height:200px;background:linear-gradient(135deg,#1e293b,#334155);display:flex;align-items:center;padding:40px;font-family:system-ui;color:white\"><div><h1 style=\"font-size:32px;margin:0;font-weight:800\">The Weekly Signal</h1><p style=\"font-size:16px;opacity:0.7;margin-top:8px\">Issue #47 - January 15, 2025</p></div></div>"
   }'
   ```
7. Post a social teaser:
   ```bash
   belt app run x/post-create --input '{
     "text": "This week in The Weekly Signal:\n\n→ Why edge computing is eating the backend\n→ The database migration nobody talks about\n→ 5 tools I found this month\n\nJoin 2,000+ engineers: [link]\n\nIssue #47 drops tomorrow morning."
   }'
   ```

## Reference

### Formats
| Format | Content |
|---|---|
| Link roundup | 5-15 links, 1-3 sentences of commentary each |
| Deep dive + links | One 300-500 word analysis + 5-8 links |
| Original essay | One 500-1,000 word piece with a clear thesis + "What I'm Reading" links |
| Q&A / interview | Conversation with an expert or practitioner |
| Data/trends | Numbers, charts, trend analysis |

### Issue template
```markdown
# [Newsletter Name] - Issue #[N]

## Hello
[2-3 sentences: what is on your mind, what this issue covers, why now]

## The Big Story
[Deepest analysis, or the most important curated piece with commentary]

## Worth Reading
### [Title 1](url)
[2-3 sentence commentary with your take]

## Quick Hits
- [One-liner + link](url)

## Stat of the Week
[One data point with context]

## From the Community
[Reader reply, question or discussion point]

---
That's it for this week. If this was useful, forward it to a colleague.
[Your name]
```

### Sources
- News (TechCrunch, The Verge, industry press): breaking developments.
- Research (papers, reports, surveys): data-backed points.
- Blogs (engineering, personal): practitioner views.
- Social (Twitter threads, LinkedIn posts): hot takes, discussions.
- Tools (launches, updates): practical recommendations.
- Community (Reddit, HN, forums): ground-level sentiment.

### Quality filter
| Question | If no |
|---|---|
| Would I send it to one colleague directly? | Exclude |
| Is it actionable? | Consider skipping |
| Is the source credible? | Find a better source |
| Is it relevant this week? | Keep for later, or drop |
| Can my commentary add value? | A link alone is not enough |

### Commentary examples
```
Bad (describes): "This article talks about React Server Components."
Bad (repeats headline): "React Server Components are here."
Good (context): "First production RSC teardown: initial JS bundle -60%, build more complex."
Good (opinion): "I doubt the migration path. Most teams wait for better tooling."
Good (connects): "Pairs with Vercel's news last month. The ecosystem converges here."
```

### Cadence
| Frequency | Use for | Open rate effect |
|---|---|---|
| Weekly | Most newsletters | Highest; predictable |
| Bi-weekly | Deep analysis, essays | Good if content is substantial |
| Daily | News, short format | Needs a fixed habit; risky |
| Monthly | Research roundups | OK for depth; readers can forget |

Default: weekly. Send day by open rate: Tuesday (highest), Thursday, Wednesday, then Monday (inbox overload), Friday (weekend mode), weekend (lowest; some niches do well).

### Subject lines
Max 50 characters. Mobile cuts at approx. 35.
| Formula | Example |
|---|---|
| Issue # + teaser | "#47: The framework nobody's talking about" |
| Count + topic | "5 tools that changed my workflow this month" |
| Question form | "Is TypeScript dying?" |
| "This week" + category | "This week in AI: GPT-5 rumors, open source wins" |
| Plain value | "The SQL optimization guide I wish I had earlier" |

### Growth
- Cross-promotion: partner with related newsletters.
- Social: post key points on Twitter/LinkedIn with a subscribe CTA.
- Referrals: "Forward to 3 friends" or formal rewards.
- SEO archive: publish issues as blog posts.
- Lead magnet: "Subscribe and get [free resource]".
- Quality: be worth reading. This is the main growth driver.

### Metrics
| Metric | Good | Great | If low |
|---|---|---|---|
| Open rate | 30-40% | 40%+ | Improve subject lines |
| Click rate | 3-5% | 5%+ | Better curation, stronger CTAs |
| Unsubscribe rate | < 0.5% per issue | < 0.2% | Check quality and frequency |
| Reply rate | Any | Regular | Ask questions |
| Forward rate | Any | - | Make content worth sharing |
| Growth rate | 5-10% monthly | 10%+ | More distribution, referrals |

## Errors

Rules 1-5 cover schedule, bare links, 15+ links, promotion and weak issues. Other faults:
| Symptom | Cause | Action |
|---|---|---|
| Low open rate | Generic subject | Tease the best item; max 50 chars |
| Reads like an RSS feed | No personal voice | Intro, opinions, personality |
| One-way broadcast | No engagement CTA | Ask questions, invite replies and forwards |
| No search traffic | No archive | Publish issues as web pages |

## Related skills

```bash
npx skills add spirit-sh/superpowers@html-email-design
npx skills add spirit-sh/superpowers@content-repurposing-guide
npx skills add spirit-sh/superpowers@seo-brief-writer
```

List all apps: `belt app list`

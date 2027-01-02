---
name: linkedin-thought-leadership-posts
description: "Write LinkedIn posts with hook formulas, format rules and engagement patterns. Covers post types, algorithm signals, character limits, content pillars. Use for: LinkedIn posts, professional content, thought leadership, B2B content, personal branding. Triggers: linkedin post, linkedin content, linkedin writing, linkedin strategy, linkedin engagement, linkedin algorithm, linkedin hook, linkedin formatting, thought leadership, professional content, b2b content, linkedin growth"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# LinkedIn Content

Write engaging LinkedIn posts; research and make visuals with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. The hook MUST fit in the first ~210 characters. If the hook fails, nobody clicks "see more".
2. Put one sentence per line. Put a blank line between paragraphs. Max 1-2 sentences per paragraph.
3. Use 3-5 relevant hashtags, at the end.
4. DO NOT put links in the post body. LinkedIn cuts the reach.
5. End every post with a CTA.
6. Write like speech. No corporate jargon ("Leveraging synergies"), no generic lines ("Hard work pays off"). Use specific stories and data.
7. Keep 80% value, 20% promotion.
8. DO NOT reshare without adding content. Write original posts or quote.
9. DO NOT edit the post in the first hour.
10. Reply in the comments for 30-60 min after posting. This matters more than the post.
11. Post 3-5 times per week. Daily is fine. More than 1 per day hurts reach.

## Procedure

1. Log in: `belt login`
2. Optional: research current patterns:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "LinkedIn high engagement post patterns 2024 examples"}'
   ```
3. Select a post type and a content pillar (see Reference).
4. Write the hook with a hook formula.
5. Write the body with the format rules. Use bold for key phrases, sparingly. Use numbered lists for tips.
6. Add a CTA and 3-5 hashtags.
7. Optional: make a visual:
   ```bash
   # Quote card, 1080 x 1080
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1080px;height:1080px;background:#0f172a;display:flex;align-items:center;justify-content:center;padding:80px;font-family:system-ui;color:white;text-align:center\"><div><h1 style=\"font-size:56px;font-weight:900;line-height:1.2;margin:0\">The best code is the code you don&apos;t write</h1><p style=\"font-size:22px;opacity:0.5;margin-top:24px\">- Every senior engineer</p></div></div>"
   }'
   # Photo for a personal post
   belt app run falai/flux-dev-lora --input '{"prompt": "candid photo of a speaker at a conference podium, blurred audience, natural stage light, event photography", "width": 1200, "height": 900}'
   ```
8. Post at a time from the schedule table.
9. Optional: cross-post to X:
   ```bash
   belt app run x/post-create --input '{"text": "Cross-posted version of the post"}'
   ```

### If you must share a link

1. Comment method: post without the link. Add the link as the first comment. Edit the post to say "Link in comments".
2. No-link method: summarize the content in the post. Write "DM for link".
3. Last option: put the link at the very end, after strong standalone content.

## Reference

Post structure: hook (first 1-2 lines, before the "...see more" click gate), body (story or value, lists), CTA (last 1-2 lines), 3-5 hashtags.

### Limits

| Element | Limit |
|---|---|
| Post text | 3,000 chars |
| Visible before "see more" | ~210 chars (~2 lines on mobile) |
| Comment | 1,250 chars |
| Article title | 100 chars |
| Article body | 125,000 chars |

### Hook formulas

| Formula | Example |
|---|---|
| Contrarian opinion | "Unpopular opinion: code reviews are a waste of time." |
| Personal story | "I got fired on a Tuesday. Best thing that ever happened." |
| Surprising stat | "92% of startups fail. But not for the reason you think." |
| List promise | "I've hired 200+ engineers. Here are 5 red flags I look for." |
| Bold statement | "Your resume doesn't matter. Here's what does." |
| Before/after | "3 years ago I couldn't get a single interview. Yesterday I turned down a FAANG offer." |
| Pattern interrupt | "Stop. Before you send that cold email, read this." |

Hooks that fail: corporate speak ("Excited to announce that we are pleased to share..."), cliche ("In today's rapidly evolving landscape..."), slow openers ("I'd like to take a moment to..."), no value ("Just published a new blog post!"), a hashtag or emoji as first character.

### Format example

```
I learned something about leadership last week.

My team was struggling with a deadline.

Instead of pushing harder, I removed scope.

The result?

We shipped faster.
And the quality was BETTER.
```

### Post types, by engagement

| Type | Engagement | Use for |
|---|---|---|
| Personal story + lesson | Very high | Connection, authenticity |
| Contrarian take | High | Discussion, visibility |
| Carousel (document post) | High | Education, tips |
| Numbered list/tips | High | Actionable value, saves |
| Poll | Medium-high | Easy engagement, data |
| Photo + story | Medium | Human side, events |
| Native video | Medium | Demos, personality |
| Link post | Low | Traffic; the algorithm penalizes it |
| Reshare | Very low | Skip; write original |

### Content pillars

Rotate through 3-5 pillars.

| Pillar | Covers | Example |
|---|---|---|
| Expertise | Industry knowledge, how-tos | "5 database patterns every engineer should know" |
| Stories | Experiences, failures, wins | "The hardest feedback I ever received" |
| Opinions | Trends, contrarian views | "AI won't replace engineers. Bad managers will." |
| Behind the scenes | Building in public, process | "Here's our actual sprint retrospective format" |
| Curated insights | Trends, data, research | "I analyzed 500 job postings. Here's what changed." |

### Algorithm signals

| Signal | Effect | How to get it |
|---|---|---|
| Dwell time | Very high | Long posts read fully |
| Comments | Very high | Questions, discussion |
| Saves | High | Actionable reference content |
| "See more" clicks | High | Strong hook |
| Shares | Medium | Relatable, quotable content |
| Reactions | Medium | Easy; low weight |
| External links | Negative | Put links in comments |
| Edit after posting | Negative | No edits in the first hour |

### Schedule (audience time zone)

| Day | Time |
|---|---|
| Tuesday-Thursday | 7-8 AM, 12 PM, 5-6 PM |
| Monday | 8 AM (catch-up) |
| Friday | 7-8 AM (before checkout) |
| Weekend | Skip or light posts |

### CTA formulas

| Type | Example |
|---|---|
| Question | "What's the worst career advice you've received?" |
| Agreement check | "Agree or disagree?" |
| Share request | "Repost if this resonates" |
| Save prompt | "Save this for your next [situation]" |
| Additions | "What would you add to this list?" |
| Experience | "Has this happened to you?" |

## Related skills

```bash
npx skills add spirit-sh/superpowers@carousel-post-design
npx skills add spirit-sh/superpowers@content-repurposing-guide
npx skills add spirit-sh/superpowers@twitter-thread-writer
```

List all apps: `belt app list`

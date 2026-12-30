---
name: press-release-writing
description: "Write press releases in AP style with the inverted pyramid structure, and fact-check claims with inference.sh search apps. Covers format, datelines, quotes, boilerplate, fact-checking. Use for: product launches, funding announcements, partnerships, company news, events. Triggers: press release, pr writing, media release, news release, announcement, product launch announcement, funding announcement, company news, media advisory, ap style, press statement, news wire"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Press Release Writing

Write an AP-style press release and verify its facts with inference.sh search apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Verify every claim and statistic before you write it. Unverified claims damage credibility.
2. DO NOT use superlatives ("revolutionary", "groundbreaking", "best-in-class") or exclamation points.
3. Put the most important information first. Editors cut from the bottom.
4. Always include a media contact.
5. Write for a general reader. Avoid jargon.

## Procedure

1. Select the release type and its focus (Reference).
2. Research and verify facts:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "SaaS funding rounds Q1 2024 average series A size"}'
   belt app run tavily/search-assistant --input '{"query": "enterprise analytics market size 2024 2025 forecast"}'
   belt app run exa/search --input '{"query": "Company X competitors enterprise analytics market share"}'
   belt app run exa/answer --input '{"query": "How many hours per week do engineering teams spend on reporting?"}'
   ```
3. For the "why now" angle, search trends:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "AI automation enterprise reporting trends 2024"}'
   ```
4. Write the release in this order:
   ```
   HEADLINE IN TITLE CASE, PRESENT TENSE, NO PERIOD
   Optional Subheadline With More Detail

   CITY, STATE (Month Day, Year) — Lead: WHO, WHAT, WHEN, WHERE, WHY in the first 25 words.

   Second paragraph: supporting details, context, significance.

   "Executive quote with perspective," said [Full Name], [Title] at [Company]. "Second sentence, often forward-looking."

   Body paragraphs in descending order of importance.

   "Supporting quote from partner, customer or analyst," said [Full Name], [Title] at [Organization].

   Final paragraph: availability, pricing or next steps.

   About [Company]
   [Company] is a [description]. Founded in [year], the company [background]. For more information, visit [website].

   Media Contact:
   [Name]
   [Email]
   [Phone]
   ```
5. Check the length (Reference). Read the text aloud for flow.
6. Check the draft against Rules, the AP style table and Errors.

## Reference

### Headline

- Title case, present tense, active voice. No period.
- State the key news. No superlatives, no exclamation points.

```
❌ Company X Announces Revolutionary New Product That Will Change Everything!
❌ Press Release: Company X
✅ Company X Launches AI-Powered Analytics Platform for Enterprise Teams
✅ Company X Raises $25 Million Series B to Expand Global Operations
✅ Company X Partners With Acme Corp to Accelerate Cloud Migration
```

### Dateline

```
SAN FRANCISCO, Jan. 15, 2026 —
NEW YORK, March 3, 2026 —
```
AP abbreviates Jan., Feb., Aug., Sept., Oct., Nov., Dec. It spells out March, April, May, June, July.

### Lead

Answer WHO, WHAT, WHEN, WHERE, WHY in 25-35 words. No emotion, no filler.
```
✅ "Company X, a developer tools startup, today launched DataFlow, an AI-powered analytics platform that automates reporting for enterprise engineering teams."
```

### Quotes

1. Max 2 quotes: CEO or founder, plus partner or customer.
2. DO NOT start a quote with "I".
3. Format: "Quote," said Full Name, Title at Company.
4. Add perspective. DO NOT repeat body facts. Forward-looking lines work: "We believe this will..."

```
❌ "I am so excited about this launch," said John Smith.
✅ "Enterprise teams spend an average of 15 hours per week on manual reporting," said Sarah Chen, CEO of Company X. "DataFlow eliminates that burden entirely."
```

### Boilerplate and contact

- Boilerplate: 3-4 sentences (category, what, for whom, founding year, HQ, customers, website). Use the same text in every release.
- Contact: name, role, email, phone. Example: Jane Doe, PR Manager, Company X, jane@companyx.com, (555) 123-4567.

### Inverted pyramid (top to bottom)

1. Lead: who, what, when, where, why.
2. Important details: how, stats, quotes.
3. Background: industry context, trends.
4. Additional information: availability, pricing.
5. Boilerplate and contact.

### Release types

| Type | Focus | Quote |
|---|---|---|
| Product launch | What it does, for whom, why it matters, availability | CEO or product lead on the vision |
| Funding | Amount, round, lead investor, use of funds | CEO on growth plans + lead investor on why |
| Partnership | What it enables, customer benefit | One from each company |
| Milestone | The metric, growth, meaning | CEO on the journey and next steps |
| Executive hire | Who, background, area of leadership | CEO on why + new executive on why they joined |

### Length

| Element | Length |
|---|---|
| Headline | 10-15 words |
| Subheadline (optional) | 15-25 words |
| Body | 400-600 words |
| Quotes | 2-3 sentences each, max 2 |
| Boilerplate | 3-4 sentences |
| Total | 500-800 words |

Above 800 words, editors do not read it. Below 400 words, it has too little substance.

### AP style

| Rule | Example |
|---|---|
| Spell out 1-9, digits for 10+ | "nine employees", "10 employees" |
| "percent" as one word in body text | "15 percent", not "15%" |
| Title before name: capitalized | "CEO Sarah Chen" |
| Title after name: lowercase | "Sarah Chen, chief executive officer" |
| No Inc./Corp. in body | "Company X" |
| Date: month day, year | "Jan. 15, 2026" |
| State abbreviated in dateline | "SAN FRANCISCO, Calif." |
| No serial comma | "fast, simple and effective" |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Editors ignore it | Superlatives | State facts only |
| Looks unprofessional | Exclamation points | Remove them |
| Weak quote | Quote starts with "I" | Start with a fact or insight |
| Key news in paragraph 3 | Buried lead | Move it to the first paragraph |
| Not read | Too long | Max 800 words |
| Readers lost | Jargon | Write for a general audience |
| Journalists cannot follow up | No contact | Add the media contact |

## Related skills

```bash
npx skills add spirit-sh/superpowers@web-search
npx skills add spirit-sh/superpowers@prompt-engineering
```

All apps: `belt app list`.

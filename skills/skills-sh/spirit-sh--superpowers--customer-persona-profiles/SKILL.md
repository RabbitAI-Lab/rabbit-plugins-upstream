---
name: customer-persona-profiles
description: "Build research-based customer personas with market data and avatar images. Covers demographics, psychographics, jobs-to-be-done, journey mapping, anti-personas. Use for: marketing strategy, product development, UX research, sales enablement, content strategy. Triggers: customer persona, buyer persona, user persona, target audience, ideal customer, customer profile, audience research, user research, icp, ideal customer profile, target market, customer avatar, audience persona"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Customer Persona

Build customer personas from research, with search and avatar apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Start from data. A persona built on assumptions is fiction.
2. Use ranges for demographics. A persona is a segment, not one person.
3. Quantify every pain point. A vague pain gives a vague persona.
4. Add psychographics and JTBD, not only demographics.
5. Define 2-4 personas, ranked primary, secondary, tertiary. More than 4 is too many to serve.
6. Define at least one anti-persona.
7. Validate each persona (see Validation). Review personas every quarter; old personas go stale.

## Procedure

1. Log in: `belt login`
2. Research the segment:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "product manager salary demographics 2024 survey report"}'
   belt app run exa/search --input '{"query": "top challenges for product managers at SaaS companies"}'
   belt app run tavily/search-assistant --input '{"query": "most used product manager tools 2024 survey"}'
   belt app run exa/answer --input '{"query": "Where do product managers get industry news and professional development?"}'
   ```
3. Fill the demographics as ranges (see Reference).
4. Answer the psychographics questions.
5. List professional and personal goals.
6. List quantified pain points.
7. Write one functional, one emotional and one social job (JTBD).
8. Map the buying process.
9. Generate the avatar. Match age, gender, ethnicity and work context:
   ```bash
   belt app run falai/flux-dev-lora --input '{
     "prompt": "professional headshot photograph of a 34-year-old Asian American woman, product manager, warm confident smile, modern tech office behind her, natural light, smart casual blouse, realistic portrait photography, sharp focus",
     "width": 1024,
     "height": 1024
   }'
   ```
   - Start the prompt with "professional headshot photograph" for realism.
   - Use a friendly expression, not a stiff stock-photo look.
   - Show the work environment in the background. Use business casual or industry clothing.
10. Write the anti-persona.
11. Assemble the persona card (template below).

## Reference

### Persona card

```
[Avatar Photo]
SARAH CHEN, 34 - Product Manager at a Series B SaaS startup
"I spend more time making reports than making decisions."

DEMOGRAPHICS                 PSYCHOGRAPHICS
Age: 30-38                   Values: efficiency, data
Income: $120-160K            Personality: analytical, organized, collaborative
Education: BS/MBA            Interests: productivity, leadership, AI tools
Location: Urban US
Role: Product/PM

GOALS                        PAIN POINTS
- Ship features faster       - Too many meetings
- Data-driven decisions      - Manual reporting (15 hrs/week)
- Team alignment             - Stakeholder alignment is slow
- Career growth to Director  - Tool sprawl (8+ apps)
                             - No single source of truth

CHANNELS                     BUYING TRIGGERS
- LinkedIn (daily)           - Peer recommendation
- Product Hunt               - Free trial experience
- Podcasts (commute)         - Integration with Jira
- Lenny's Newsletter         - Team plan pricing
- Twitter/X                  - ROI calculator
```

### Demographics

| Field | Format | Example |
|---|---|---|
| Age | X-Y | 30-38 |
| Income | $X-$Y | $120,000-$160,000 |
| Education | Common degrees | BS Computer Science, MBA |
| Location | Region or type | Urban US, major tech hubs |
| Job title | Role level | Senior PM, Product Lead |
| Company size | Range | 50-500 employees |
| Industry | Sector | B2B SaaS |

### Psychographics

| Category | Question |
|---|---|
| Values | What matters most at work? |
| Attitudes | What do they think of the industry direction? |
| Motivations | What drives them at work? |
| Personality | Analytical or intuitive? Leader or collaborator? |
| Interests | What do they read, watch, hear for work? |
| Lifestyle | Work-life balance? Remote, hybrid or office? |

### Goals example

```
Professional:
- Ship features faster with fewer meetings
- Make data-driven decisions (not gut feelings)
- Get promoted to Director of Product within 2 years
- Build a more autonomous product team

Personal:
- Leave work by 6pm more often
- Be seen as a strategic leader, not a ticket manager
- Stay current with industry trends without information overload
```

### Pain points: vague vs quantified

| Vague (wrong) | Quantified (correct) |
|---|---|
| Has trouble with reporting | Spends 15 hours per week on manual reports for 4 different stakeholders |
| Too many tools | Uses 8 tools daily (Jira, Slack, Notion, Figma, Analytics, Sheets, Docs, Email) with no unified view |
| Meetings are a problem | Averages 6 hours of meetings per day, 2 hours left for deep work |

### Jobs-to-be-done

| Job | Meaning | Example |
|---|---|---|
| Functional | Task to complete | "Prioritize the product backlog based on customer impact data" |
| Emotional | Desired feeling | "Feel confident presenting to the exec team" |
| Social | Desired image | "Be seen as the person who makes data-driven decisions" |

### Buying process

| Stage | Behavior |
|---|---|
| Awareness | Reads blog posts, sees peer recommendations on LinkedIn |
| Consideration | Compares 3-4 tools, reads G2/Capterra reviews, asks in Slack communities |
| Decision | Requests demo, needs IT/security approval, evaluates team pricing |
| Influencers | Engineering lead, VP of Product, CFO (budget) |
| Objections | "Will my team actually adopt it?", "Does it integrate with Jira?" |
| Trigger event | New quarter with aggressive goals, new VP who wants better reporting |

### Anti-persona example

```
ANTI-PERSONA: "Enterprise Earl"
- CTO at a 5,000+ person enterprise
- Needs SOC 2, HIPAA, on-premise deployment
- 18-month procurement cycles
- Wants white-glove onboarding and dedicated CSM
- WHY NOT: Our product is self-serve SaaS for SMB/mid-market.
  Enterprise needs would require 2+ years of product investment.
```

An anti-persona stops work on customers you cannot serve.

### Persona priority

| Priority | Persona | Role |
|---|---|---|
| Primary | Main user and buyer | You optimize for them |
| Secondary | Influences the purchase | You must convince them |
| Tertiary | Occasional user | You support them, not target them |

### Validation

| Method | Result |
|---|---|
| Customer interviews (5-10) | Real language, real pain points |
| Support ticket analysis | Actual problems |
| Analytics data | Actual behavior, not reported behavior |
| Survey (50+ responses) | Quantified patterns per segment |
| Sales call recordings | Objections, buying triggers, language |

## Related skills

```bash
npx skills add spirit-sh/superpowers@web-search
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@prompt-engineering
```

List all apps: `belt app list`

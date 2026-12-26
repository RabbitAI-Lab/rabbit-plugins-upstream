---
name: landing-page-design
description: "Design landing pages for conversion: layout rules, hero section, CTA design. Covers the above-the-fold formula, social proof placement, mobile design and F-pattern reading. Use for: startup landing pages, product pages, SaaS marketing, conversion optimization. Triggers: landing page, hero section, above the fold, conversion optimization, landing page design, cta button, hero image, landing page layout, saas landing page, product page design, conversion rate, landing page best practices"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Landing Page Design

Design landing pages and make their images with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. The area above the fold MUST state the value within 5 seconds.
2. The hero image shows the outcome, not the product UI.
3. Use one primary CTA. Max one secondary CTA, as a text link below ("or watch a demo").
4. Signup forms: max name + email. Each field cuts conversion by about 11%.
5. Design for mobile first. More than 60% of traffic is mobile.

## Procedure

1. Research examples:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "best SaaS landing page examples 2024 conversion rate"}'
   ```
2. Build the hero (above the fold):
   - Top bar: logo, nav, CTA button.
   - Left: headline (6-12 words), subheadline (15-25 words), primary CTA ("Start Free Trial").
   - Right: hero image of the outcome.
   - Below: social proof line ("Trusted by 10,000+ teams") and a row of logos.
3. Write the headline with a formula from Reference.
4. Make the hero image:
   ```bash
   # Outcome
   belt app run falai/flux-dev-lora --input '{"prompt": "smiling professional at a laptop with a clean dashboard, bright modern office, natural light, warm productive mood, lifestyle marketing photo", "width": 1248, "height": 832}'

   # Product in context
   belt app run bytedance/seedream-5-5 --input '{"prompt": "modern laptop on a minimal desk with an analytics dashboard, UI elements floating out of the screen, soft gradient background, product marketing style", "size": "2K"}'
   ```
5. Add sections in the order in Reference.
6. Get social proof data:
   ```bash
   belt app run exa/answer --input '{"query": "What is the average conversion rate for SaaS landing pages with social proof vs without?"}'
   ```
7. Make the OG image:
   ```bash
   belt app run falai/flux-dev-lora --input '{"prompt": "professional social card, product name and tagline on modern gradient background, minimal, corporate tech style, 1200x630 aspect ratio equivalent", "width": 1200, "height": 630}'

   # Template alternative
   belt app run infsh/html-to-image --input '{"html_content": "<div style=\"width:1200px;height:630px;background:linear-gradient(135deg,#667eea,#764ba2);display:flex;align-items:center;justify-content:center;font-family:sans-serif;color:white\"><div style=\"text-align:center\"><h1 style=\"font-size:48px;margin:0\">DataFlow</h1><p style=\"font-size:24px;opacity:0.9\">Docs in minutes, not days</p></div></div>"}'
   ```
8. Check page speed and mobile rules in Reference.

## Reference

### Hero elements
| Element | Rule | Example |
|---|---|---|
| Headline | 6-12 words, the outcome | "Docs shipped in minutes, not days" |
| Subheadline | 15-25 words, how it works | "AI writes your documentation from your codebase. No templates." |
| Hero image | Outcome | A satisfied person looking at results, not a UI screenshot |
| Primary CTA | Action verb + value | "Start Free Trial", not "Submit" or "Learn More" |
| Social proof | Logos, count or short testimonial | "Trusted by 10,000+ teams at [logos]" |

### Headline formulas
| Formula | Example |
|---|---|
| [Outcome] without [pain] | "Good-looking docs with no design skills" |
| [Outcome] in [timeframe] | "Your site live in 5 minutes" |
| The [better way] to [common task] | "The quicker way to build APIs" |
| Stop [pain]. Start [outcome]. | "Stop guessing. Start knowing." |
| [Number] [things] to [outcome] | "One tool for all your data" |

- Bad: "Welcome to Our Platform" (no value), "The World's Most Advanced AI-Powered Solution" (buzzwords), "We Help Businesses Grow" (vague), "Next-Generation Enterprise Software" (no function).
- Good: "Turn customer feedback into product features, automatically", "The spreadsheet that thinks like a database", "Find and fix bugs before your users do".

### Hero image
- Bad: UI screenshot (slow to read), abstract shapes (no message), handshake stock photo (cliche).
- Good: satisfied person with clear results on screen, before/after change, end result of the product.

### CTA
| Good | Bad |
|---|---|
| "Start Free Trial" | "Submit" |
| "Get Started Free" | "Click Here" |
| "See It in Action" | "Learn More" (weak commitment) |
| "Create Your First Report" | "Sign Up" (not specific) |
| "Try Free for 14 Days" | "Register" |

Formula: action verb + value or outcome + optional risk reducer.

| Item | Rule |
|---|---|
| Color | High contrast; the most visible element on the page |
| Size | Min 44px high (tap target); fits text + padding |
| Position | Above the fold; repeat after each major section |
| Whitespace | Large padding around the button |

### Section order
| # | Section | Purpose | Content |
|---|---|---|---|
| 1 | Hero | Core value, primary CTA | Headline + image + CTA |
| 2 | Social proof | Trust | Logos, numbers, badges |
| 3 | Problem | Empathy | A known pain point |
| 4 | Solution/Features | How you solve it | 3 key features with visuals |
| 5 | How it works | Less complexity | 3 steps: sign up, configure, benefit |
| 6 | Testimonials | Proof | 2-3 specific customer quotes |
| 7 | Pricing | Decision | Clear tiers; mark the recommended one |
| 8 | FAQ | Objections | 5-7 common questions |
| 9 | Final CTA | Remaining visitors | Primary CTA again, with urgency ("Start your free 14-day trial") |

### Social proof
| Type | Effect | Position |
|---|---|---|
| Company logos | Fastest to read, high trust | Below hero |
| User count | Scale | Hero or proof bar |
| Star rating | Quality | Near CTA |
| Testimonials | Detail | Own section |
| Case study stats | Specific proof | Feature sections |
| Trust badges | Security/compliance | Near forms, pricing, footer |

### Forms
- Do not ask for phone, company or role.
- Use one column.
- Validate inline. Show errors at once, not on submit.
- Write clear errors: "Email is required", not "Error in field 3".
- Button text is the action: "Create Account", not "Submit".

### Mobile
- Full-width CTA (thumb tap). Sticky CTA on scroll.
- No horizontal scroll. Responsive images that stay inside the viewport.
- Min font 16px: iOS zooms inputs below 16px.
- Min tap target 48x48px (Apple HIG, Google Material).
- Show headline + CTA first; keep the top area simple.

### Page speed
| Item | Target |
|---|---|
| Hero image | < 200 KB |
| Total page | < 2 MB |
| Below-fold content | Always lazy load |
| JavaScript | < 200 KB; it blocks rendering |
| LCP (Largest Contentful Paint) | < 2.5 s (Google Core Web Vitals) |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Visitor does not know what you do | Unclear headline | 6-12 words, outcome first |
| No trust | No social proof | Logos, counts, testimonials |
| Visitors leave and forget | No urgency in final CTA | Add urgency |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@web-search
npx skills add spirit-sh/superpowers@prompt-engineering
```

All apps: `belt app list`

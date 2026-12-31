---
name: html-email-design
description: "Design marketing emails: layout patterns, subject line formulas and deliverability rules. Covers welcome sequences, promotional emails, transactional templates and mobile layout. Use for: email marketing, newsletter design, drip campaigns, email templates, transactional emails. Triggers: email design, email template, email marketing, newsletter design, email layout, email campaign, drip campaign, welcome email, promotional email, transactional email, email subject line, email header image, email banner"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Email Design

Design marketing emails and make their header images with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Use one primary CTA per email.
2. Keep max 40% images, min 60% text. Spam filters flag image-heavy emails.
3. Give every image alt text. Many clients block images by default.
4. Put an unsubscribe link in the footer. CAN-SPAM and GDPR require it.
5. DO NOT use ALL CAPS in the subject. It triggers spam filters.
6. Use only real deadlines. Fake urgency erodes trust.
7. Use a real reply-to address. `no-reply@` hurts deliverability.
8. Use simple layouts and inline styles. Clients render CSS differently.

## Procedure

1. Use the inverted pyramid layout, top to bottom:
   1. Header image, 600 x 200-300 (brand or visual hook).
   2. Headline, one line (topic).
   3. Body, 2-3 sentences (value to the reader).
   4. One CTA button (one clear action).
   5. Footer with unsubscribe link.
2. Write the subject (30-50 characters) and the preview text. See Reference.
3. Make the header image:
   ```bash
   # Sale banner
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:600px;height:250px;background:linear-gradient(135deg,#667eea,#764ba2);display:flex;align-items:center;justify-content:center;font-family:system-ui;color:white;text-align:center\"><div><h1 style=\"font-size:36px;margin:0\">Spring Sale - 30% Off</h1><p style=\"font-size:18px;opacity:0.9\">This weekend only</p></div></div>"
   }'

   # Welcome header
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:600px;height:250px;background:linear-gradient(135deg,#2d3436,#636e72);display:flex;align-items:center;padding:40px;font-family:system-ui;color:white\"><div><p style=\"font-size:14px;text-transform:uppercase;letter-spacing:2px;opacity:0.7;margin:0\">Welcome to</p><h1 style=\"font-size:42px;margin:8px 0 0;font-weight:800\">DataFlow</h1><p style=\"font-size:18px;opacity:0.8;margin-top:4px\">Your data, automated</p></div></div>"
   }'

   # Feature announcement, AI visual
   belt app run falai/flux-dev-lora --input '{
     "prompt": "minimal email header banner, abstract data flow lines, dark blue gradient, soft glowing nodes, tech style, no text, 600x250 equivalent",
     "width": 1200,
     "height": 500
   }'
   ```
4. Build the CTA as a bulletproof button (table-based HTML; VML for Outlook):
   ```html
   <table cellpadding="0" cellspacing="0" border="0">
     <tr>
       <td align="center" bgcolor="#22c55e" style="border-radius:6px;">
         <a href="https://yoursite.com/action" target="_blank"
            style="font-size:16px;font-family:sans-serif;color:#ffffff;
                   text-decoration:none;padding:12px 24px;display:inline-block;
                   font-weight:bold;">
           Start Free Trial
         </a>
       </td>
     </tr>
   </table>
   ```
5. Test on the Gmail app, Apple Mail and Outlook. More than 60% of emails open on mobile. Design for mobile first.

## Reference

### Layout
| Item | Value |
|---|---|
| Max width | 600px (Gmail, Outlook standard) |
| Mobile width | 320-414px |
| Columns | Single column preferred; two columns rarely (they break in many clients) |
| Image width | Max 600px, 300px in 2 columns; supply 2x (1200px) for retina |
| Body font | 14-16px; below 14px is hard to read on mobile |
| Heading font | 22-28px |
| Line height | 1.5 |
| Mobile | Images at 100% width, elements stacked vertically |

### Subject line
| Formula | Example | Open rate effect |
|---|---|---|
| Number + benefit | "5 ways to halve your build time" | High |
| Question | "Do you still deploy on Fridays?" | High |
| How-to | "Automate your reports in 3 steps" | Medium-High |
| Real urgency | "Last day: 30% off annual plans" | High, if real |
| Personalized | "[Name], your weekly report is here" | Very High |
| Curiosity gap | "The feature our users keep talking about" | Medium-High |

| Item | Rule |
|---|---|
| Length | 30-50 characters; mobile cuts at about 35 |
| Preview text | First 40-100 characters after the subject. Write it on purpose. |
| Emoji | Max 1, at start or end; test with your audience |
| Spam words | Avoid "free", "act now", "limited time", "click here" in the subject |
| Personalization | First name in subject: open rate +20% or more |

Preview text examples:
- Bad: "View this email in your browser", "Having trouble viewing this?"
- Good: subject "5 ways to cut build time", preview "Number 3 saved us 6 hours per week".
- Good: subject "Your monthly report is ready", preview "Revenue up 23% - here is the cause".

### Email types
| Type | Subject | Header | Body | CTA |
|---|---|---|---|---|
| Welcome (automated, day 0, send at signup) | "Welcome to [Product] - here's what's next" | Brand image or product screenshot | 3-4 sentences: what they signed up for, what comes next, one quick win | "Complete your setup", "Try your first [action]" |
| Promotional | Benefit first; urgency only if real | Hero image of the offer or outcome | Problem -> solution -> offer -> deadline | "Get 30% Off", "Start Free Trial" |
| Product update | "New: [Feature name] is here" | Feature screenshot or visual | What is new, why it matters, how to use it | "Try [feature]" |

Transactional (receipts, confirmations):
- State the purpose in the subject: "Your order #1234 is confirmed".
- Keep the design minimal, so it is not mistaken for marketing.
- Put order number, amount and date above the fold.
- Keep promotional content minimal. CAN-SPAM allows some.

### CTA button
| Item | Value |
|---|---|
| Width | 200-300px, not full width |
| Height | Min 44-50px (tap target) |
| Color | High contrast with background |
| Text | Action verb + outcome: "Start Free Trial" |
| Shape | 4-8px border-radius |
| Placement | Above the fold; repeat at the bottom of long emails |

### Deliverability
| Factor | Rule |
|---|---|
| From name | A known person or brand |
| List hygiene | Remove bounces; clean inactive subscribers each quarter |
| SPF/DKIM/DMARC | Set up once; critical for inbox placement |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Inbox shows "View in browser" or code | No preview text | Set preview text |
| Blank email, spam risk | Image-only email | 60%+ text, alt text |
| Low click rate | Many CTAs | One primary CTA |
| Unreadable on mobile | Small text | Min 14px body, 22px headings |
| Broken layout for 60%+ of readers | No mobile test | Test on Gmail app and Apple Mail |
| Spam complaints, legal risk | No unsubscribe link | Clear link in footer |

## Related skills

```bash
npx skills add spirit-sh/superpowers@landing-page-design
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@prompt-engineering
```

All apps: `belt app list`

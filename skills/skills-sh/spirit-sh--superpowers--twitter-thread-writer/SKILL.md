---
name: twitter-thread-writer
description: "Write and post Twitter/X threads with the belt CLI: hook tweets, thread structure, formatting, character limits, media attachments, posting timing. Use for: Twitter threads, X posts, tweet storms, Twitter content, social media writing. Triggers: twitter thread, tweet thread, x thread, twitter post, tweet writing, thread creation, tweet storm, twitter content, x post, twitter writing, twitter hook, tweet formatting, thread structure"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Twitter/X Thread Creation

Write a Twitter/X thread and post it with apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. The hook tweet MUST work alone in the timeline, without the rest of the thread.
2. Write one idea per tweet. Each tweet must make sense when shared alone.
3. Number content tweets: `1/`, `2/`, `3/`.
4. Put the insight first in each tweet. Follow it with an example.
5. Use short sentences, line breaks and list symbols. DO NOT post dense text blocks.
6. Keep the thread at 8-12 tweets. Readers drop off after 10-12. Avoid 20+.
7. End with a CTA: retweet, follow, bookmark.

## Procedure

1. Pick a thread type and hook (see Reference).
2. Optional: research source material:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "latest statistics on remote work productivity 2024"}'
   ```
3. Write the thread in this order:
   | Tweet | Content |
   |---|---|
   | 1 | Hook: bold claim + "thread" marker |
   | 2 | Context, why it matters |
   | 3-9 | One numbered point each |
   | 10 | Summary or main takeaway |
   | 11 | CTA |
4. Make a header image (1200 x 675) from HTML:
   ```bash
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1200px;height:675px;background:#0f172a;display:flex;align-items:center;justify-content:center;padding:60px;font-family:system-ui;color:white;text-align:center\"><h1 style=\"font-size:48px;font-weight:900\">10 Onboarding Mistakes<br>That Lose Users</h1></div>"
   }'
   ```
5. For evidence screenshots: `belt app run infsh/agent-browser --input '{"url": "https://example.com/pricing"}'`
6. Post each tweet. Use `\n` for line breaks:
   ```bash
   belt app run x/post-create --input '{
     "text": "I reviewed 500 onboarding flows.\n\n80% lose users at the same 4 steps.\n\nHere is how to fix each one:"
   }'
   ```
   Content tweet example: `"3/ Your pricing page is the second most visited page.\n\nThe fix:\n→ Show 3 tiers\n→ Highlight the middle one"`.
   CTA example: `"11/ TL;DR:\n• Validate first\n• Talk to users weekly\n\n→ Retweet the first tweet\n→ Follow @username\n→ Bookmark this thread"`.
7. Follow the posting schedule in Reference.

## Reference

### Limits

| Element | Limit |
|---|---|
| Tweet text | 280 chars (free), 25,000 (Premium) |
| Thread length | No limit; 10-15 tweets is optimal |
| Image alt text | 1,000 chars |
| Quote tweet addition, reply | 280 chars |
| Display name | 50 chars |

### Hooks

| Type | Template |
|---|---|
| I did X + result | "I analyzed 1,000 [things]. Here's what I found:" |
| Number + list | "10 [topic] tips that [benefit]:" |
| Contrarian | "Unpopular opinion: [bold take]" |
| Story | "In 2019, I [dramatic event]. Here's what happened:" |
| How-to | "How to [achieve outcome] (step by step):" |
| Surprising fact | "[Stat that seems wrong]. Let me explain:" |

### Thread types

| Type | Sequence |
|---|---|
| Educational | 1 topic explained simply, 2 what is it, 3 why it matters, 4-8 principles, 9 common mistakes, 10 resources, 11 CTA |
| Story | 1 dramatic opener, 2 background, 3-7 events in order, 8 turning point, 9 lesson, 10 how to apply, 11 CTA |
| Curation | 1 "[Number] [things] every [audience] needs:", 2-10 one item each with a short explanation, 11 CTA |
| Teardown | 1 "I analyzed [thing]. Here's what I found:", 2 setup, 3-8 findings with evidence, 9 biggest surprise, 10 takeaways, 11 CTA |

### Symbols

| Symbol | Use |
|---|---|
| `→` | Steps, actions |
| `•` | Bullet lists |
| `—` | Asides, attributions |
| check mark / cross mark emoji | Do / don't |
| `1/ 2/ 3/` | Tweet numbers |

Put a blank line between short sentences. Line breaks set reading speed and emphasis.

### Media

| Position | Image | Purpose |
|---|---|---|
| Hook | Strong graphic | Stop the scroll |
| Key points | Screenshots, examples | Evidence |
| Summary | Infographic | Shareable recap |

Threads with images get 2x engagement.

| Format | Dimensions | Max size |
|---|---|---|
| Single image | 1200 x 675 (16:9) recommended | 5 MB |
| Two images | 700 x 800 each | 5 MB each |
| Four images | 600 x 600 each | 5 MB each |
| GIF | max 1280 x 1080 | 15 MB |

### Posting schedule

| Action | Time | Reason |
|---|---|---|
| Post hook | Audience peak hours (8-10 AM, 12-1 PM, audience TZ) | Initial visibility |
| Reply-chain the rest | Directly after the hook | Complete the thread |
| Pin the thread | Directly after posting | Profile visitors see it |
| Answer replies | First 60 min | Algorithm boost |
| Quote-tweet a highlight | Next day | Second wave |
| Repost the hook | 1-2 weeks later | Reach new followers |

Also post standalone tweets. Threads alone miss the non-thread audience.

List all apps: `belt app list`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@linkedin-thought-leadership-posts
npx skills add spirit-sh/superpowers@content-repurposing-guide
npx skills add spirit-sh/superpowers@carousel-post-design
```

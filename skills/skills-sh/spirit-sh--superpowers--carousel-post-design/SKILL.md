---
name: carousel-post-design
description: "Design multi-slide carousel posts for Instagram, LinkedIn and Twitter/X with the inference.sh belt CLI. Covers slide structure, hooks, text hierarchy, swipe psychology and platform specs. Use for: carousel posts, Instagram carousels, LinkedIn carousels, slide posts, educational content. Triggers: carousel, instagram carousel, linkedin carousel, slide post, carousel design, swipe post, multi-image post, carousel template, educational carousel, carousel content, instagram slides, linkedin slides"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Social Media Carousel

Plan carousel slides and render each slide from HTML to an image with apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Slide 1 is the hook. If it fails, nobody swipes. Use a bold claim, a question, or a number plus a promise.
2. Put one point on each slide. Max 30-40 words and 4-5 body lines per slide.
3. Put a swipe cue ("Swipe ->" or an arrow) on slide 1.
4. End with a CTA slide: save, follow, share, comment or visit a link.
5. Keep these the same on every slide: palette, font, alignment, margins, accent color, number format (01, 02 or 1., 2.).
6. On Instagram and LinkedIn, use 1080 x 1350 (4:5). It fills more of the feed than square.
7. Put the best tip last. Show progress, for example "3/7".

## Procedure

1. Pick a structure from Reference. Default: the 7-slide structure.
2. Render the hook slide with `infsh/html-to-image`. Set the HTML size to the slide size:
   ```bash
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1080px;height:1350px;background:linear-gradient(180deg,#1e1b4b,#312e81);display:flex;align-items:center;justify-content:center;padding:80px;font-family:system-ui;color:white;text-align:center\"><div><h1 style=\"font-size:72px;font-weight:900;line-height:1.15;margin:0\">90% of Landing Pages Make This Mistake</h1><p style=\"font-size:28px;opacity:0.6;margin-top:32px\">Swipe to find out -></p></div></div>"
   }'
   ```
3. Render each content slide: big number, heading, short body.
   ```bash
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1080px;height:1350px;background:#1e1b4b;padding:80px;font-family:system-ui;color:white;display:flex;flex-direction:column;justify-content:center\"><div><p style=\"font-size:120px;font-weight:900;color:#818cf8;margin:0;line-height:1\">01</p><h2 style=\"font-size:48px;margin:24px 0 16px;font-weight:800;line-height:1.2\">Your headline is too vague</h2><p style=\"font-size:26px;opacity:0.8;line-height:1.6\">Lead with the outcome the visitor gets.</p></div></div>"
   }'
   ```
4. Render the CTA slide with the same template: heading "Found this useful?", lines "Save this post for later" and "Follow for more tips", and the handle.
5. To render all slides without waiting, loop with `--no-wait`:
   ```bash
   for i in 1 2 3 4 5 6 7; do
     belt app run infsh/html-to-image --input "{
       \"html_content\": \"<div style='width:1080px;height:1350px;background:#1e1b4b;display:flex;align-items:center;justify-content:center;padding:80px;font-family:system-ui;color:white'><div style='text-align:center'><p style='font-size:28px;opacity:0.5'>Slide $i of 7</p></div></div>\"
     }" --no-wait
   done
   ```
6. For illustrations, generate images and place them in the slides:
   ```bash
   belt app run falai/flux-dev-lora --input '{
     "prompt": "minimal flat illustration, person at desk with laptop, simple shapes, purple and blue palette, white background, icon style",
     "width": 1080,
     "height": 1080
   }'
   ```

## Reference

| Platform | Size | Max slides | Aspect ratios |
|---|---|---|---|
| Instagram | 1080 x 1080 px | 20 | 1:1 (default), 4:5, 16:9 |
| LinkedIn | 1080 x 1080 or 1080 x 1350 px | 20 | 1:1, 4:5 |
| Twitter/X | 1080 x 1080 px | 4 | 1:1, 16:9 |
| Facebook | 1080 x 1080 px | 10 | 1:1, 4:5 |

7-slide structure:

| Slide | Role | Content |
|---|---|---|
| 1 | Hook | Bold claim, question or promise |
| 2 | Context | Why it matters; the problem |
| 3-6 | Value | One numbered point per slide |
| 7 | CTA | Follow, save, share, comment, visit link |

| Hook type | Example |
|---|---|
| Bold claim | "90% of landing pages make this mistake" |
| Question | "Why do your ads get clicks but no conversions?" |
| Number + promise | "7 Python tricks I wish I learned sooner" |
| Contrarian | "Stop writing blog posts (do this instead)" |
| Before/after | Show the change |

| Element (at 1080 px) | Size | Weight |
|---|---|---|
| Slide number | 96-120 px | 900 |
| Heading | 48-64 px | 700-800 |
| Body | 24-28 px | 400 |
| Caption/tag | 18-22 px | 500 |

Readability: line height 1.5-1.6; sans-serif font (Inter, Montserrat, Poppins); text contrast min 4.5:1 (WCAG AA).

| Carousel type | Slides |
|---|---|
| Educational/tips | Title ("5 CSS tricks"), one trick with code per slide, "Follow for more" |
| Story/case study | Title ("0 to $1M ARR"), start, challenge, failed attempt, what worked, result in numbers, takeaway + CTA |
| Before/after | Title, before screenshot, annotated problem, after screenshot, improvement, results, "DM me" |
| Listicle/tools | Title ("10 tools for designers"), 2 tools per slide with logo and one line, "Save this" |

Swipe drivers: curiosity gap on slide 1, numbered progress, visual continuity, rising value, swipe cue.

All apps: `belt app list`.

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Nobody swipes | Weak hook | Bold claim, question or number + promise |
| Readers stop | Too much text | Max 30-40 words per slide |
| Slides look like separate posts | No visual consistency | Same colors, fonts, margins |
| Readers miss later slides | No swipe cue | Add "Swipe ->" on slide 1 |
| Low engagement | No CTA | Ask to save, follow, share or comment |
| Feels disorganized | Mixed number formats | One format on every content slide |
| Hard to digest | 2+ ideas per slide | One point per slide |
| Small in Instagram feed | Square format | Use 1080 x 1350 (4:5) |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@content-repurposing-guide
npx skills add spirit-sh/superpowers@linkedin-thought-leadership-posts
```

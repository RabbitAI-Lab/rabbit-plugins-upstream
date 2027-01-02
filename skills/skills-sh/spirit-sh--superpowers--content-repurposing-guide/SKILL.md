---
name: content-repurposing-guide
description: "Turn one long-form source into many platform-specific formats (content atomization) with inference.sh apps: blog-to-thread, blog-to-carousel, podcast-to-blog, video-to-quotes, and more. Use for: content marketing, social media, multi-platform distribution, content strategy. Triggers: content repurposing, repurpose content, content atomization, content recycling, one to many content, multi platform content, cross post, adapt content, reformat content, blog to thread, blog to video, podcast to blog, content multiplication"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Content Repurposing

Convert one long-form source into derived assets for each platform with inference.sh apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. DO NOT copy text unchanged between formats. Rewrite for each platform (Reference: platform table).
2. Repurpose only strong source content. Weak content gets amplified.
3. Find the one key insight before you make derived assets.
4. Link each derived asset to the original.
5. Stagger posts across days or weeks. Same-day posting shows duplicates to the same audience.

## Procedure

1. Select a source: blog post, podcast, video or whitepaper. One source gives 10+ assets: medium formats (newsletter, LinkedIn, email), then small formats (tweets, quotes, audiograms, short clips, infographic tiles).
2. Apply the recipes below.
3. Make visuals for each visual platform. Text-only posts fail there.
4. Complete the checklist in Reference.

### Blog -> X thread
1. Extract 5-8 insights. Put one in each tweet, max 280 characters.
2. Open with a hook: listicle, contrarian or promise.
3. Add an image every 3-4 tweets.
4. End with a CTA and "RT the first tweet if useful".
5. Remove nuance and caveats. Add numbers. Use conversational words.
```bash
belt app run falai/flux-dev-lora --input '{"prompt": "clean infographic tile, single statistic 60% in large bold text, minimal dark background, data visualization style", "width": 1024, "height": 1024}'
belt app run x/post-create --input '{"text": "I reviewed 500 pricing pages.\n\nHere are 7 patterns the best ones share:\n\n🧵 Thread:"}'
```

### Blog -> LinkedIn carousel
1. Make 8-12 slides, one per section. Size: 1080 x 1080 or 1080 x 1350 (4:5).
2. Slide 1: bold claim or question. Slides 2-9: one point each, large text, a visual. Slide 10: summary. Slide 11: CTA ("Follow for more", "Save this", "Comment your thoughts").
```bash
for i in {1..10}; do
  belt app run falai/flux-dev-lora --input "{
    \"prompt\": \"clean minimal presentation slide, dark gradient background, large text area, slide $i of 10, consistent style\",
    \"width\": 1024,
    \"height\": 1024
  }" --no-wait
done
```

### Blog -> newsletter section
Write a heading with the title, a 1-2 sentence summary, one "Why it matters" sentence, and a link to the full post.

### Blog -> short video script (under 60 s)
| Part | Time | Content |
|---|---|---|
| Hook | 3 s | "Most people get [topic] wrong." |
| Problem | 10 s | The common mistake |
| Insight | 25 s | The key finding or advice |
| Proof | 10 s | One stat or example |
| CTA | 5 s | "Follow for more", "Link in bio" |
```bash
belt app run falai/dia-tts --input '{"text": "[S1] Most pricing pages make one mistake. They list features first. The best pages show the result first. Try it."}'
belt app run google/veo-3-1-fast --input '{"prompt": "Screen recording style, scrolling through a well-designed landing page, clean modern UI, smooth scroll"}'
```

### Blog -> audiogram
Take the best quote, make the audio, then add a waveform visual.
```bash
belt app run falai/dia-tts --input '{"text": "[S1] The biggest mistake I see... is features above the fold. The best pages show the outcome."}'
```

### Podcast -> blog post
1. Transcribe: `belt app run openai/gpt-transcribe --input '{"audio": "episode-42.mp3"}'`
2. Remove fillers (um, uh, like, you know). Add headers at topic changes. Split into paragraphs. Add intro, conclusion and the links from the episode.

### Podcast -> quote cards
Select the 3-5 best quotes, with speaker names. Make backgrounds:
```bash
belt app run falai/flux-dev-lora --input '{"prompt": "minimal quote card background, dark blue to black gradient, large quotation mark watermark, clean modern design, square social format", "width": 1080, "height": 1080}'
```

### Video -> GIF
Use 3-5 s of one key moment, under 5 MB: reaction shots, before/after reveals, key demo steps, funny or surprising moments.

### Long video -> short clips
Cut 15-60 s segments for Reels, TikTok and Shorts. Each clip must make sense alone: one tip, one surprising stat, one feature demo, or one strong opinion.

## Reference

### Platforms

| Platform | Attention | Tone | Format |
|---|---|---|---|
| Blog | 5-10 min | Thorough | Long paragraphs OK |
| X | 5-30 s per tweet | Punchy, declarative | 280 characters, fragments |
| LinkedIn | 1-3 min | Professional | Short paragraphs, line breaks |
| Newsletter | 5-7 min | Personal, curated | Header per section |
| TikTok, Reels | 15-60 s | Energetic, direct | Hook in 1 s |
| Podcast | 20-60 min | Conversational, deep | Stories and tangents OK |

### Checklist per source

- [ ] X thread (5-8 tweets)
- [ ] LinkedIn post or carousel
- [ ] Newsletter section (3 lines)
- [ ] 2-3 quote cards
- [ ] Short video script (30-60 s)
- [ ] Email snippet for a nurture sequence
- [ ] Slide for an internal presentation

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Wrong format, looks lazy | Text copied between platforms | Rewrite per platform |
| Mediocre results | Weak source | Use only the best pieces |
| Audience sees duplicates | Same-day posting | Stagger posts |
| Derived asset misses the point | Core message lost | Find the key insight first |
| Weak reach on visual platforms | Text only | Make platform-specific graphics |
| Self-plagiarism | No attribution | Link to the original |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-social-media-post-generator
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@x-twitter-automation
```

All apps: `belt app list`.

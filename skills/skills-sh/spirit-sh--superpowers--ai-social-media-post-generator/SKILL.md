---
name: ai-social-media-post-generator
description: "Make social media content for TikTok, Instagram, YouTube and Twitter/X with the inference.sh belt CLI: images, videos, reels, shorts, thumbnails, captions, hashtags. Apps: FLUX, Veo, Seedance, Wan, Kokoro TTS, Claude Sonnet 5.5 and Haiku 5.5 for copy. Use for: content creators, social media managers, influencers, brands. Triggers: social media content, tiktok, instagram reels, youtube shorts, twitter post, content creator, ai influencer, social content, reels, shorts, viral content, thumbnail generator, caption generator, hashtag generator, ugc content"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Social Media Content

Make platform-sized videos, images and copy for social media with apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Put the hook in the first 3 s.
2. Make video vertical (9:16) for TikTok, Reels and Shorts. Write the ratio in the prompt.
3. Keep one look per brand: same colors, same style words.
4. Leave text-safe zones clear of platform UI.
5. Add trending audio in a separate step.
6. Make many pieces in one batch.

## Procedure

### Short vertical video
```bash
belt app run google/veo-3-1-fast --input '{
  "prompt": "POV walking through a neon-lit Tokyo street at night, vertical format 9:16, cinematic"
}'
```
For product clips with sound, use Seedance with `ratio` and `generate_audio`:
```bash
belt app run bytedance/seedance-2-5 --input '{
  "prompt": "Product unboxing, sleek packaging reveal, soft lighting, premium feel",
  "ratio": "9:16",
  "generate_audio": true
}'
```
Use `google/veo-3-1` for higher quality.

### Images (carousel, thumbnail, post)
```bash
for i in 1 2 3 4 5; do
  belt app run pruna/flux-dev --input "{
    \"prompt\": \"Minimal flat lay photo $i/5, morning coffee routine, neutral tones, consistent style\"
  }" > "carousel_$i.json"
done
belt app run pruna/flux-dev --input '{"prompt": "YouTube thumbnail, surprised face, bright yellow background, bold text area on right, high contrast"}'
```

### Post to Twitter/X
```bash
belt app run x/post-create --input '{"text": "Top 5 AI trends this year. A thread:", "media": ["<image-url>"]}'
```

### Talking head
1. Write the script:
   ```bash
   belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Write a 30-second TikTok script on productivity tips. Hook in the first 3 seconds."}' > script.json
   ```
2. Make the voiceover:
   ```bash
   belt app run falai/kokoro-tts --input '{"prompt": "<script>", "voice": "af_sarah"}' > voice.json
   ```
3. Animate the avatar:
   ```bash
   belt app run bytedance/omnihuman-1-5 --input '{"image": "https://your-avatar.jpg", "audio": "<voice-url>"}'
   ```

### Captions, hashtags, hooks
```bash
belt app run anthropic/claude-haiku-5-5 --input '{"text": "Write an Instagram caption for a sunset beach photo: hook, value, call to action, 10 hashtags."}'
belt app run anthropic/claude-haiku-5-5 --input '{"text": "Write 5 TikTok hooks about morning routines. Patterns: curiosity gap, bold claim, relatable struggle, before/after, tutorial."}'
```

### One concept, many formats
```bash
CONCEPT="productivity hack: 2-minute rule"
belt app run google/veo-3-1-fast --input "{\"prompt\": \"$CONCEPT visualization, vertical 9:16, quick cuts\"}"
belt app run pruna/flux-dev --input "{\"prompt\": \"$CONCEPT infographic, square format, minimal\"}"
belt app run pruna/flux-dev --input "{\"prompt\": \"$CONCEPT thumbnail, surprised person, bold text space, 16:9\"}"
```

### A week of content
```bash
TOPICS=("morning routine" "productivity tips" "coffee aesthetic" "workspace tour" "night routine")
for topic in "${TOPICS[@]}"; do
  belt app run google/veo-3-1-fast --input "{\"prompt\": \"$topic content for social media, vertical 9:16\"}" > "content_${topic// /_}.json"
done
```

## Reference

| Platform | Aspect ratio | Duration | Resolution |
|---|---|---|---|
| TikTok | 9:16 | 15-60 s | 1080x1920 |
| Instagram Reels | 9:16 | 15-90 s | 1080x1920 |
| Instagram Feed | 1:1 or 4:5 | - | 1080x1080 |
| YouTube Shorts | 9:16 | <60 s | 1080x1920 |
| YouTube Thumbnail | 16:9 | - | 1280x720 |
| Twitter/X | 16:9 or 1:1 | <140 s | 1920x1080 |

| Platform | Tips |
|---|---|
| TikTok | Fast cuts, trending sounds, text overlays, immediate hook |
| Instagram | High visual quality, carousels for engagement, consistent look |
| YouTube Shorts | Clear value, subscribe CTAs, repurpose long videos |
| Twitter/X | One strong image, controversial hooks, thread potential |

Prompt styles: trending (oddly satisfying, smooth transitions, ASMR), tutorial (overhead hands, clean workspace, step-by-step), lifestyle (day in my life, golden hour, cozy), behind the scenes (candid, documentary style).

All apps: `belt app list`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@x-twitter-automation
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@inference-cli
```

---
name: ai-marketing-video-maker
description: "Make AI marketing videos for ads, promos, product launches and brand content. Apps: Veo, Seedance, Wan, FLUX for visuals, Kokoro for voiceover. Types: product demos, testimonials, explainers, social ads, brand videos. Use for: Facebook ads, YouTube ads, product launches, brand awareness. Triggers: marketing video, ad video, promo video, commercial, brand video, product video, explainer video, ad creative, video ad, facebook ad video, youtube ad, instagram ad, tiktok ad, promotional video, launch video"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Marketing Videos

Make video ads and promos from generated clips, voiceover and music with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Put the hook in the first 3 s.
2. The ad MUST work without sound. Use captions or on-screen text.
3. Show the product clearly. Show benefits; do not only state them.
4. Use one clear CTA. Leave space for a text overlay.
5. Use the correct aspect ratio for each platform. Optimize for mobile. Keep the brand consistent.

## Procedure

### Single clip
```bash
belt app run google/veo-3-1-fast --input '{"prompt": "premium phone reveal, device forms out of light particles, high-end tech look, commercial quality"}'
```
Use the prompt hints in Reference for the ad type and platform.

### 30 s product ad
1. Make one clip per segment. Save each output:
   ```bash
   belt app run google/veo-3-1-fast --input '{"prompt": "strong opening, product silhouette in dramatic light, rising anticipation"}' > hook.json            # 0-3 s
   belt app run google/veo-3-1-fast --input '{"prompt": "annoyed person with a common everyday problem, documentary style"}' > problem.json               # 3-8 s
   belt app run google/veo-3-1-fast --input '{"prompt": "product reveal, features shown, clean demo that solves the earlier problem"}' > solution.json    # 8-15 s
   belt app run google/veo-3-1-fast --input '{"prompt": "happy customer uses the product, lifestyle, fast cuts of benefits"}' > benefits.json             # 15-25 s
   belt app run google/veo-3-1-fast --input '{"prompt": "product hero shot, space for text overlay, pro lighting, commercial end"}' > cta.json            # 25-30 s
   ```
2. Make the voiceover:
   ```bash
   belt app run falai/kokoro-tts --input '{"prompt": "Tired of [problem]? Meet [Product]. [Benefit 1]. [Benefit 2]. [Benefit 3]. Get yours today.", "voice": "af_nicole"}' > voiceover.json
   ```
3. Join the clips, then add the audio:
   ```bash
   belt app run infsh/media-merger --input '{"media_files": [{"file": "<hook>", "transition_type": "crossfade"}, {"file": "<problem>", "transition_type": "crossfade"}, {"file": "<solution>", "transition_type": "crossfade"}, {"file": "<benefits>", "transition_type": "crossfade"}, {"file": "<cta>", "transition_type": "crossfade"}]}' > merged.json
   belt app run infsh/video-audio-merger --input '{"video_file": "<merged-url>", "audio_file": "<voiceover>"}'
   ```

### Explainer (60 s)
1. Write the script:
   ```bash
   belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Write a 60-second explainer script for a SaaS product: hook, problem, solution, 3 key features, social proof, CTA. Conversational tone."}' > script.json
   ```
2. Make one clip per section:
   ```bash
   SECTIONS=("hook" "problem" "solution" "feature1" "feature2" "feature3" "social_proof" "cta")
   for section in "${SECTIONS[@]}"; do
     belt app run google/veo-3-1-fast --input "{\"prompt\": \"Explainer scene for $section, motion graphics style, clean modern look, SaaS product\"}" > "$section.json"
   done
   ```
3. Voiceover: `belt app run falai/kokoro-tts --input '{"prompt": "<full-script>", "voice": "am_michael"}' > voiceover.json`
4. Join with `infsh/media-merger` and add audio with `infsh/video-audio-merger`, as in the 30 s ad.

### Music
```bash
belt app run minimax/music-3-0 --input '{"prompt": "upbeat modern commercial background music, energetic, 30 seconds", "is_instrumental": true}' > music.json
belt app run infsh/video-audio-merger --input '{"video_file": "<ad-video>", "audio_file": "<music>"}'
```
For a 15 s Instagram/TikTok ad, give a music track URL as `audio_file` (for example `https://trending-music.mp3`).

### A/B variants
```bash
HOOKS=("Problem-focused opening" "Product reveal opening" "Testimonial opening" "Statistic opening")
for hook in "${HOOKS[@]}"; do
  belt app run google/veo-3-1-fast --input "{\"prompt\": \"Marketing video with $hook, professional commercial quality\"}" > "variant_${hook// /_}.json"
done
```

## Reference

### Ad lengths
| Type | Length | Platform |
|---|---|---|
| Bumper | 6 s | YouTube |
| Short | 15 s | Instagram, Facebook |
| Standard | 30 s | YouTube, TV |
| Explainer | 60-90 s | Website, YouTube |
| Product demo | 30-60 s | All |

### Prompt hints by ad type
| Type | App | Prompt content |
|---|---|---|
| Product launch | `google/veo-3-1` | Cinematic, device floating in space, dramatic light, particles, Apple-style reveal |
| Brand story | `google/veo-3-1` | Diverse people connected by technology, warm grade, lifestyle montage, emotional |
| Feature highlight | `bytedance/seedance-2-5`, `"generate_audio": true` | Close-up, hands using the device, clean background, tech commercial |
| Testimonial | `google/veo-3-1-fast` | Person speaks to camera, neutral office, pro lighting, authentic |
| Before/after | `google/veo-3-1-fast` | Split-screen transition, dramatic reveal, satisfying comparison |

### Prompt hints by platform (`google/veo-3-1-fast`)
| Platform | Prompt content |
|---|---|
| Facebook/Instagram feed | Square 1:1, works without sound, room for text, stops the scroll |
| Instagram/TikTok 15 s | Vertical 9:16, fast cuts, hook in first 2 s, Gen-Z look |
| YouTube pre-roll | 16:9, hook within 5 s (skip button), commercial quality |
| LinkedIn | B2B, corporate, clean, subtle motion |
| TikTok/Reels | Vertical 9:16, raw and authentic, not polished, UGC look |

### Hook options (first 3 s)
Surprising visual change, bold text animation, relatable problem, curiosity gap, satisfying action.

### Visual priority
1. Product hero: clear, prominent.
2. Benefits: shown in images.
3. Social proof: visible testimonials or numbers.
4. CTA: clear space for text.

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-image-generator      # thumbnails
npx skills add spirit-sh/superpowers@text-to-speech           # voiceover
npx skills add spirit-sh/superpowers@ai-social-media-post-generator
npx skills add spirit-sh/superpowers@inference-cli                # all apps
```

All apps: `belt app list`

---
name: video-ad-size-specs
description: "Make video ads to exact platform specs for TikTok, Instagram, YouTube, Facebook and LinkedIn with the inference.sh belt CLI. Covers dimensions, duration limits, the AIDA structure and captions. Use for: video ads, social media ads, paid media creative, video marketing, ad production. Triggers: video ad, social media ad, tiktok ad, instagram ad, youtube ad, facebook ad, linkedin ad, video creative, ad specs, paid media, video marketing, ad production, reels ad, stories ad, pre roll, bumper ad"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Video Ad Specs

Make a video ad that fits one platform's specs, with apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Make one version per platform. Match its aspect ratio, duration and tone.
2. Put the hook in the first 1-3 s. Put the logo at the end, not in the first 3 s.
3. Always add captions. Most viewers watch muted: 85% on Facebook, 40%+ on Instagram.
4. Put the CTA in the final 5 s.
5. Keep text out of each platform's unsafe zones.
6. Design audio for sound-on and sound-off viewing.

## Procedure

### Vertical ad (TikTok, Reels, Stories, Shorts)
1. Hook scene, 0-3 s:
   ```bash
   belt app run google/veo-3-1-fast --input '{
     "prompt": "vertical 9:16 video, close-up of hands struggling with tangled cables on a messy desk, shaky handheld camera, authentic social media style"
   }'
   ```
2. Solution scene, 3-15 s:
   ```bash
   belt app run bytedance/seedance-2-5 --input '{
     "prompt": "vertical video, smooth product reveal, wireless charging station on minimalist desk, bright modern room, social media ad style",
     "ratio": "9:16",
     "generate_audio": true
   }'
   ```
3. Voiceover. Mark the speaker with `[S1]`:
   ```bash
   belt app run falai/dia-tts --input '{"text": "[S1] Stop wasting time with this mess. Everything charges. Everything is organized. Link in bio."}'
   ```
4. Merge video and audio:
   ```bash
   belt app run infsh/video-audio-merger --input '{"video_file": "solution-reveal.mp4", "audio_file": "voiceover.mp3"}'
   ```
5. Burn in captions. The app takes timed `segments`, not an SRT file. Build them from the script:
   ```bash
   belt app run infsh/caption-videos --input '{
     "video_file": "ad-with-audio.mp4",
     "segments": [
       {"start": 0.0, "end": 2.5, "text": "Tired of the old way?"},
       {"start": 2.5, "end": 5.0, "text": "Meet the fix."}
     ],
     "font_size": 36,
     "position": "center-bottom"
   }'
   ```

### Square ad (Facebook, LinkedIn feed)
```bash
belt app run google/veo-3-1-fast --input '{
  "prompt": "square 1:1 video, professional at desk discovering a software tool, laptop showing a clean dashboard, natural office light, corporate commercial style"
}'
```

### YouTube bumper (6 s)
Use one message, one visual, one CTA.
```bash
belt app run google/veo-3-1-fast --input '{
  "prompt": "6 second product ad, fast montage of an app used on a phone, quick cuts, energetic, logo reveal at end, wide 16:9"
}'
belt app run falai/dia-tts --input '{"text": "[S1] Your reports. Automated. Try DataFlow free."}'
```

## Reference

### Platform specs

| Platform | Ratio | Resolution | Duration | Notes |
|---|---|---|---|---|
| TikTok | 9:16 | 1080 x 1920 | 5-60 s (15-30 s advised) | Max 500 MB; MP4, MOV; sound on by default; text safe zone 150 px from every edge; hook window 1 s |
| Instagram Reels | 9:16 | 1080 x 1920 | Max 90 s (15-30 s for ads) | Cover image is a separate upload shown in the grid; sound on; bottom 20% kept for text overlay |
| Instagram Stories | 9:16 | 1080 x 1920 | Max 15 s per segment | Swipe-up/link for ads; top 14% and bottom 20% unsafe for key content |
| Facebook Feed | 1:1 or 4:5 (4:5 advised for mobile) | 1080 x 1080 or 1080 x 1350 | Max 240 min (15-30 s advised) | Silent autoplay; 85% watched without sound |
| LinkedIn | 1:1 or 16:9 | 1080 x 1080 or 1920 x 1080 | 3 s to 10 min (15-30 s for ads) | Professional tone; silent autoplay in feed |

| YouTube format | Ratio | Duration | Skip |
|---|---|---|---|
| Bumper | 16:9 | Exactly 6 s | Non-skippable |
| Non-skippable | 16:9 | 15 s | Non-skippable |
| Skippable (TrueView) | 16:9 | Any | Skip after 5 s |
| Shorts | 9:16 | Max 60 s | N/A |

YouTube resolution: 1920 x 1080 (16:9) or 1080 x 1920 (Shorts).

### AIDA timing

| Phase | Time | Goal | Technique |
|---|---|---|---|
| Attention | 0-3 s | Stop the scroll | Pattern interrupt, bold visual, question |
| Interest | 3-10 s | Keep watching | State the problem, show relevance |
| Desire | 10-20 s | Want the solution | Show product or outcome, social proof |
| Action | Final 3-5 s | Click, buy, sign up | Clear CTA, urgency, offer |

| Hook | Example |
|---|---|
| Bold statement | "This tool replaced my entire marketing team" |
| Question | "Why are you still doing this manually?" |
| Surprising visual | Unexpected change, before/after reveal |
| Pattern interrupt | Start mid-action, odd angle, bright color |
| Social proof | "2 million people switched to this" |
| Pain point | "If you hate [common frustration], watch this" |

### Captions
Use a large font and high contrast (white text, dark outline or background). Place them centered or in the bottom third. Show max 2 lines at a time. Mark key words in bold or color.

### Ad templates

| Template | Timeline |
|---|---|
| Testimonial (15-30 s) | 0-3 s problem in the customer's words; 3-15 s discovery and trial; 15-25 s specific result; 25-30 s product name + CTA |
| Demo (15-30 s) | 0-3 s problem; 3-20 s product demo; 20-25 s key result; 25-30 s CTA + offer |
| Before/after (15 s) | 0-3 s "before" state; 3-5 s transition, product intro; 5-12 s "after" state; 12-15 s CTA |

All apps: `belt app list`.

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Viewers scroll past | No hook in first 1-3 s | Open with a pattern interrupt |
| Letterboxed on TikTok/Reels | Landscape video | Use 9:16 |
| Message lost on mute | No captions | Add captions |
| Viewers gone before CTA | CTA too late | CTA in final 5 s |
| Forced skip or dropout | Too long for platform | Match platform duration |
| Wrong specs or tone | One ad for all platforms | One version per platform |
| Ad gets skipped | Logo in first 3 s | Move branding to the end |
| Text cut off | Text in unsafe zone | Check the platform safe zone |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@video-prompting-guide
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@prompt-engineering
```

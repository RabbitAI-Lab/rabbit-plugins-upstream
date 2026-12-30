---
name: explainer-video-script-and-visuals
description: "Produce explainer videos with the inference.sh belt CLI: script, voiceover, visuals and assembly. Covers script formulas, pacing rules, scene planning and multi-app pipelines. Use for: product demos, how-it-works videos, onboarding videos, social explainers. Triggers: explainer video, how to make explainer, product video, demo video, video production, video script, animated explainer, product demo video, tutorial video, onboarding video, walkthrough video, video pipeline"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Explainer Video Guide

Produce an explainer video from script to final cut with apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Put a hook in the first 3 s: the problem or a surprising stat.
2. Use one core message per video and one scene per key message.
3. Max 150 wpm for standard narration.
4. Visuals match the words or come slightly before them.
5. Keep music 6-12 dB under the voice. Use instrumental music only.
6. Always add captions. 85% of social video is watched without sound.

## Procedure

1. Select a script formula and a length (Reference).
2. Write the script. Max 15 words per sentence. Active voice ("You can track your data"). One idea per sentence, one sentence per visual beat. Read it aloud and rewrite stiff lines.
3. Generate the voiceover. Control pacing with punctuation (Reference).
   ```bash
   belt app run falai/dia-tts --input '{
     "text": "[S1] Tired of reports nobody reads? There is a better way. Meet DataFlow. Connect a source, pick a template, and share... in seconds."
   }'
   ```
4. Generate scenes in parallel with `--no-wait`:
   ```bash
   belt app run google/veo-3-1-fast --input '{"prompt": "Clean motion graphics, abstract data flowing between connected nodes, blue and white, corporate style"}' --no-wait
   belt app run bytedance/seedance-2-5 --input '{"prompt": "Abstract motion graphics, data streams between floating geometric shapes, dark background, glowing elements", "generate_audio": true}' --no-wait
   ```
   Scene types: product in context, abstract concept, lifestyle outcome, before/after split screen (still image with `falai/flux-dev-lora`).
5. Optional: animate a still frame:
   ```bash
   belt app run falai/flux-dev-lora --input '{"prompt": "Workspace with glowing holographic interface, blue accent lighting"}'
   belt app run alibaba/wan-2-7-i2v --input '{
     "prompt": "Gentle camera push in, holographic elements slowly floating",
     "first_frame": "path/to/workspace-still.png"
   }'
   ```
6. Optional: generate background music:
   ```bash
   belt app run <music-gen-app> --input '{
     "prompt": "upbeat corporate background music, modern electronic, 90 BPM, no vocals, for a product explainer"
   }'
   ```
7. Merge the scenes:
   ```bash
   belt app run infsh/media-merger --input '{
     "media_files": [
       {"file": "scene1.mp4", "transition_type": "crossfade"},
       {"file": "scene2.mp4", "transition_type": "crossfade"},
       {"file": "scene3.mp4"}
     ]
   }'
   ```
8. Add the voiceover:
   ```bash
   belt app run infsh/video-audio-merger --input '{"video_file": "merged-scenes.mp4", "audio_file": "voiceover.mp3"}'
   ```
9. Add captions. `segments` is timed text. DO NOT pass an SRT file.
   ```bash
   belt app run infsh/caption-videos --input '{
     "video_file": "final-with-audio.mp4",
     "segments": [
       {"start": 0.0, "end": 2.5, "text": "First caption line"},
       {"start": 2.5, "end": 5.0, "text": "Second caption line"}
     ]
   }'
   ```

## Reference

### Script formulas
| Formula | Sections (duration) |
|---|---|
| Problem-Agitate-Solve, 60 s | Problem 10s (~25 words), Agitate: why it is worse 10s (~25), Solution 15s (~35), How It Works: 3 steps 20s (~50), CTA: one action 5s (~12) |
| Before-After-Bridge, 90 s | Before: current state 15s, After: ideal outcome 15s, Bridge: how the product gets there 40s, Social Proof: stat or testimonial 10s, CTA 10s |
| Feature Spotlight, 30 s (social) | Hook: fact or question 3s, Feature: one feature, one problem 15s, Result 7s, CTA 5s |

### Narration speed
| Content | wpm |
|---|---|
| Standard | 150 |
| Complex/technical | 120 |
| Energetic/social | 170 |
| Children | 100 |

### Scene duration
| Scene | Duration |
|---|---|
| Establishing shot | 3-5 s |
| Feature demo | 5-8 s |
| Text or stat on screen | 3-4 s (must be readable) |
| Transition | 0.5-1 s |
| CTA screen | 3-5 s |

### TTS pacing
| Mark | Effect | Example |
|---|---|---|
| `.` | Medium pause | "This changes everything. Here's how." |
| `...` | Long pause | "And the result... was incredible." |
| `,` | Short pause | "Fast, simple, powerful." |
| `!` | Emphasis | "Start building today!" |
| `?` | Rising intonation | "What if there was a better way?" |

### Music
- Volume 20-30% under narration. Duck 6-12 dB while the voice plays.
- Match brand tone: corporate = ambient electronic, startup = upbeat indie.
- Structure: swell in the first 3 s, quiet loop under narration, swell at the CTA.

### Length by format
| Format | Length | Platform |
|---|---|---|
| Social teaser | 15-30s | TikTok, Instagram Reels, YouTube Shorts |
| Product demo | 60-90s | Website, landing page |
| Feature explainer | 90-120s | YouTube, email |
| Tutorial/walkthrough | 2-5min | YouTube, help center |
| Investor pitch video | 2-3min | Pitch deck supplement |

### Transitions
| Transition | Use when |
|---|---|
| Cut | Default between related scenes |
| Dissolve/Crossfade | Time passes or mood changes |
| Wipe | New topic or section |
| Zoom/Push | Moving into detail |
| Match cut | Two scenes look similar |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Voiceover sounds rushed | Script too long | Cut to max 150 wpm |
| Viewers leave at once | No hook in first 3 s | Open with the problem or a stat |
| Picture and words disagree | Visuals lag narration | Align or lead the words |
| Narration not audible | Music too loud | Duck music 6-12 dB |
| Viewer retains nothing | Too many ideas | One core message |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@video-prompting-guide
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@prompt-engineering
```

List all apps: `belt app list`

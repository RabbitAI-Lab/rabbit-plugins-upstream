---
name: elevenlabs-sfx-generator
description: "Generate sound effects from text with ElevenLabs through the inference.sh belt CLI. Capabilities: text-to-sound-effect, set duration, royalty-free audio. Use for: video production, game audio, podcasts, films, presentations, social media. Triggers: sound effects, sfx, sound generation, ai sound effects, generate sound, foley, audio effects, sound design, text to sound, elevenlabs sound, eleven labs sfx, ambient sound, cinematic sound, game sound effects"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# ElevenLabs Sound Effects

Make a sound effect from a text description with `elevenlabs/sound-effects` on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Log in: `belt login`
2. Write a specific `text` prompt (see Prompt rules). Run the app:
   ```bash
   belt app run elevenlabs/sound-effects --input '{"text": "Distant thunder rolling"}'
   ```
3. Optional: set `duration_seconds` and `prompt_influence`:
   ```bash
   belt app run elevenlabs/sound-effects --input '{"text": "One pistol shot, indoor range", "prompt_influence": 0.8}'
   ```

### Add the effect to a video

1. Generate the effect and save the result:
   ```bash
   belt app run elevenlabs/sound-effects --input '{
     "text": "Dramatic reveal swoosh with bass drop",
     "duration_seconds": 2
   }' > sfx.json
   ```
2. Merge the audio URL from `sfx.json`:
   ```bash
   belt app run infsh/video-audio-merger --input '{
     "video_file": "video.mp4",
     "audio_file": "<sfx-url>",
     "preserve_original_audio": true
   }'
   ```

## Prompt rules

| Rule | Weak | Strong |
|---|---|---|
| Be specific | "rain sound" | "Heavy rain on metal roof" |
| Add context | "footsteps" | "Footsteps on gravel, slow walking pace" |
| State the mood | "wind" | "Eerie wind howling through abandoned building" |
| Name the material | "breaking glass" | "Glass shattering on concrete floor" |

## Reference

### Inputs

| Field | Type | Value |
|---|---|---|
| `text` | string | Effect description, max 1000 chars |
| `duration_seconds` | number | 0.5-22 s. Optional; automatic if omitted |
| `prompt_influence` | number | 0-1. How literal the app reads the prompt. Default 0.3 |

### `prompt_influence` values

| Value | Result | Use for |
|---|---|---|
| 0.0 | Very loose | Creative output |
| 0.3 | Balanced (default) | General use |
| 0.7 | Near the description | Specific sounds |
| 1.0 | Very literal | Exact sound reproduction |

### Sample prompts

| `text` | `duration_seconds` |
|---|---|
| "Cinematic braam, deep bass impact" | auto |
| "Fast cinematic whoosh transition" | 1.5 |
| "Dark atmospheric drone, tension building, horror" | 10 |
| "Heavy rain on a tin roof with occasional thunder" | 15 |
| "Forest ambience with birds chirping and gentle wind" | 20 |
| "Ocean waves crashing on a beach, calming" | 15 |
| "Retro game power-up sound, ascending tones" | 1 |
| "Sci-fi laser explosion, futuristic" | 3 |
| "Soft UI button click, subtle and clean" | 0.5 |
| "Classic doorbell ring" | auto |
| "Mechanical keyboard typing, fast, clicky" | 5 |
| "Pleasant notification chime, positive" | 1 |
| "Magical fairy dust sparkle", `prompt_influence` 0.1 | auto |

Use cases: video (transitions, impacts, ambience), games (UI sounds, effects, environments), podcasts (stingers, transitions, atmosphere), film and animation (foley, ambience, scoring elements), presentations (attention cues), social media (short-form audio).

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-music-generator
npx skills add spirit-sh/superpowers@elevenlabs-tts        # voice plus effects
npx skills add spirit-sh/superpowers@ai-music-track-generator   # Diffrythm, Tencent
npx skills add spirit-sh/superpowers@inference-cli
```

List audio apps: `belt app list --category audio`

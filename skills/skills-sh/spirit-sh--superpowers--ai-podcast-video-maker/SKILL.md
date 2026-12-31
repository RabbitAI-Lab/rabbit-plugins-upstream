---
name: ai-podcast-video-maker
description: "Generate multi-person talking head podcast videos from nothing with AI apps: character creation, TTS, avatar animation, video stitching. Use when the user wants a podcast, a talking head video, or a multi-speaker conversation video."
allowed-tools: Bash, Read, Write, Agent, Glob, Grep
---

# AI Podcast

Build a multi-speaker talking head video with inference.sh apps: portraits, then TTS audio, then avatar clips, then one merged video.

Use for podcasts, talking head videos, demo reels, promotional conversations and other multi-speaker videos. Casts can be real humans (via Phota), 3D mascots, illustrated characters, or a mix.

```
Characters (images) -> TTS (audio per turn) -> Avatar (video per turn) -> Merge (final video)
```

## Rules

1. DO NOT use Gemini for new angles of a real human. It returns a different face. Use Phota with a trained `profile_id`, or generate all angles in one batch.
2. DO NOT run `pruna/p-video-avatar` clips in parallel. They share GPU memory and fail with CUDA OOM (2 of 3 parallel runs failed). Run them one at a time.
3. DO NOT set `speaking_rate` below 1.0. Users rated 0.9 as weird and disengaging. Default: 1.05.
4. Inspect all frames before video generation. Video is the most expensive step. A fix at image stage is cheap; a fix after video means a full re-render.
5. Frame each speaker tight (waist or chest up). Wide shots show empty chairs.
6. For branded characters, pass the logo file as a reference image. A text description of a logo gives wrong results.
7. Get user approval of voices before full production. Render one line in 5-8 candidate voices first.
8. Write the script as a conversation, not as ad copy read in turns.

## Procedure

### 1. Create characters
| Character | App | Notes |
|---|---|---|
| Real human, new | `pruna/p-image` | 16:9, `prompt_upsampling: true`. Fast, no training. Identity changes between generations. |
| Real human, consistent identity | `phota/generate` with `[[profile_id]]` in the prompt | Needs a trained Phota profile. |
| Brand mascot, logo character | `google/gemini-3-pro-image` | Pass logo and character sheet as reference images. |
| Illustrated, stylized | `google/gemini-3-pro-image` | Pass a style reference image. |

Train a Phota profile (optional, recommended for humans who appear in several shots or angles):
```bash
belt app run phota/train --input '{
  "images": ["face01.jpg", "face02.jpg", ...],
  "wait": true
}' --save profile.json
```
- Needs 30-50 face images. Takes a few minutes with `wait: true`.
- Returns a `profile_id`. Train once; reuse it for any number of shots.
- If one angle is enough (for example a single speaker), use `pruna/p-image`. It is simpler and costs less.

Order of work:
1. Make a character sheet per character: plain white background, several angles.
2. Place each character in the studio. Use the sheet as reference.
3. For a logo on clothing: generate a plain garment first. Then add the logo with `phota/edit`, logo as second reference image. Pass the logo again for every new angle.

### 2. Make alternate angles
Make min 2 angles per character: front/medium (opening, closing, establishing) and close-up (reactions, emotional or punchy lines).
- For close-ups, prompt "tight framing, chest up, shallow depth of field". DO NOT prompt "turned to the side"; the speaker then looks away.
- Real human with Phota profile: use `phota/generate` or `phota/edit`.
- Real human without profile: generate all angles in one `pruna/p-image` run, or train a profile if many shots are needed.
- Mascot or illustration: `google/gemini-3-pro-image` with the existing frame as reference.

### 3. Inspect frames
Reject and fix frames with: extra people in the background, more than one microphone, wrong or distorted logos, identity drift between angles, artifacts (extra limbs, merged objects).

### 4. Write the script
- Add reactions ("wait, hold on", "that is wild"), interruptions and follow-up questions.
- Mix 1-sentence reactions with 2-3 sentence explanations.
- The host asks real questions and has personality. The host does not only set up talking points.
- Speech rate: ~2.5 words/s at 1.05x. 15 s = ~38 words, 30 s = ~75 words, 60 s = ~150 words.

### 5. Generate TTS per turn
```bash
belt app run inworld/text-to-speech-2 --input '{
  "text": "...",
  "voice_id": "...",
  "speaking_rate": 1.05,
  "audio_encoding": "MP3"
}' --save output.json
```
- Voices that work for podcasts (EN_US): Tyler, Nate, Lauren, Kelsey, Naomi, Anjali. List all: `inworld/text-to-speech-2:voices`.
- `speaking_rate`: 1.05 default, 1.1 for short reactions. Keep one rate per character.
- TTS turns can run in parallel (~2-8 s each, low cost).

### 6. Generate avatar clips, one at a time
```bash
belt app run pruna/p-video-avatar --input '{
  "image": "<character_frame_url>",
  "audio": "<tts_audio_url>",
  "resolution": "720p",
  "video_prompt": "..."
}' --save output.json
```
- Each clip takes 15-90 s, depending on audio length.
- Alternate front and close-up between turns. Example for 6 turns: A front, B front, C front (or close-up), A close-up, B close-up, A front.

### 7. Merge
Write `merger_input.json`:
```json
{
  "media_files": [
    {"file": "<clip1_url>"},
    {"file": "<clip2_url>"}
  ],
  "fps": 24,
  "output_format": "mp4"
}
```
Run: `belt app run infsh/media-merger --input merger_input.json --save final.json`. The merger is free and takes 2-6 min, depending on total duration.

## Reference

| App | Purpose |
|---|---|
| `pruna/p-image` | Portraits from text |
| `phota/train` | Train an identity profile (30-50 face images) |
| `phota/generate` | Images with trained identity via `[[profile_id]]` |
| `phota/edit` | Edit images, keep identity of known subjects |
| `google/gemini-3-pro-image` | Image generation/edit, mascots, style transfer |
| `inworld/text-to-speech-2` | TTS, 100+ languages, voice steering |
| `pruna/p-video-avatar` | Portrait + audio -> talking head video |
| `infsh/media-merger` | Join video clips into one video |

Cost of one task: `belt task cost <task-id>`.

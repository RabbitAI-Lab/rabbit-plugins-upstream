---
name: dialogue-audio-generator
description: "Create two-speaker dialogue audio with Dia TTS and ElevenLabs: speaker tags, emotion control, pacing, conversation structure, post-production. Use for: podcasts, audiobooks, explainers, character dialogue, conversational content. Triggers: dialogue audio, multi speaker, conversation audio, dia tts, two speakers, podcast audio, character voices, voice acting, dialogue generation, conversation tts, multi voice, speaker tags, dialogue recording, elevenlabs dialogue, eleven labs conversation"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Dialogue Audio

Create two-speaker dialogue audio with the Dia TTS app (`falai/dia-tts`) on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.
- ffmpeg on the local machine, for mixing and joining audio.

## Rules

1. Start every speaker turn with a tag: `[S1]` or `[S2]`.
2. Write tags in uppercase. `[s1]` is wrong.
3. Max 2 speakers per call. The voice of each speaker stays the same within a session.
4. If the dialogue is longer than approx. 30 s, make it in segments and join them.

## Procedure

1. Write the script. Follow the script rules in Reference.
2. Run it:
   ```bash
   belt app run falai/dia-tts --input '{
     "text": "[S1] Did you try the new export yet? [S2] Not yet. Is it quick? [S1] Very. It took me two minutes. [S2] (laughs) Then I will try it today."
   }'
   ```
3. For long dialogue, run one call per segment (intro, main part, close). Then join locally. No inference.sh app joins audio:
   ```bash
   ffmpeg -i segment1.mp3 -i segment2.mp3 -i segment3.mp3 -filter_complex \
     "[0][1][2]concat=n=3:v=0:a=1" conversation.mp3
   ```
4. To add background music, mix locally. No inference.sh app mixes audio:
   ```bash
   ffmpeg -i dialogue.mp3 -stream_loop -1 -i background-music.mp3 -filter_complex \
     "[1]volume=0.15[bg];[0][bg]amix=inputs=2:duration=first" mixed.mp3
   ```
5. To put the dialogue on a video, merge it:
   ```bash
   belt app run infsh/video-audio-merger --input '{"video_file": "talking-head.mp4", "audio_file": "dialogue.mp3"}'
   ```
6. Keep both speakers at the same volume.

### Script patterns

```bash
# Interview
belt app run falai/dia-tts --input '{"text": "[S1] Welcome to the show. Who are you? [S2] Thanks! I am a product designer. I build tools for creators. [S1] How did you start? [S2] Honestly? I was bad at coding. (laughs) So I chose design."}'
# Tutorial
belt app run falai/dia-tts --input '{"text": "[S1] How do I set it up? [S2] Step one, install the CLI. It takes thirty seconds. [S1] And then? [S2] Step two, run the login command. [S1] Simple. [S2] It is! Now you can run your first app."}'
# Debate
belt app run falai/dia-tts --input '{"text": "[S1] Option A is faster to build. [S2] But option B scales better. [S1] We must ship this quarter. [S2] Fair... A now, with a path to B? [S1] That could work."}'
# Fast pace
belt app run falai/dia-tts --input '{"text": "[S1] Ready? [S2] Ready. [S1] Go! Three features. Five minutes. [S2] Hit it!"}'
# Slow pace
belt app run falai/dia-tts --input '{"text": "[S1] I thought about this for weeks... and we must change direction. [S2] What do you mean? [S1] The market moved. What worked last year... does not work now."}'
```

## Reference

### Speaker tags

| Tag | Voice |
|---|---|
| `[S1]` | Voice A, assigned automatically |
| `[S2]` | Voice B, assigned automatically |

### Punctuation and pauses

| Mark | Effect | Pause |
|---|---|---|
| `,` | Short breath | approx. 0.3 s |
| `.` | Neutral statement | approx. 0.5 s |
| `!` | Emphasis, energy | - |
| `?` | Rising tone | - |
| `...` | Hesitation, thinking, drama | approx. 1.0 s |
| `—` or `--` | Interruption or change of direction | - |
| New speaker tag | Turn gap | approx. 0.3 s |

Pace: short sentences sound fast. Long sentences with commas sound slow. Question-and-answer pairs give a back-and-forth rhythm.

### Non-speech sounds

| Cue | Effect |
|---|---|
| `(laughs)` | Laughter |
| `(sighs)` | Frustration or relief |
| `(clears throat)` | Pause before a point |
| `(whispers)` | Softer delivery |
| `(gasps)` | Surprise |

### Script rules

| Do | Do not |
|---|---|
| Write as people speak | Write as people write |
| Sentences under 15 words | Long academic sentences |
| Contractions ("can't") | Formal forms ("cannot") |
| Fillers ("So,", "Well,") | Perfect sentences only |
| Mixed sentence lengths | One sentence length |
| Reactions ("Exactly!", "Hmm.") | One-sided monologues |
| Read the script aloud first | Assume it sounds correct |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Sounds like a lecture | Turns longer than 3 sentences | Split into exchanges |
| Flat, robotic delivery | No emotional variation | Add punctuation and non-speech cues |
| Voices do not alternate | Speaker tags missing | Start every turn with `[S1]` or `[S2]` |
| Unnatural speech | Formal written language | Use contractions and short sentences |
| Feels rushed | No pause between topics | Add `...` or a segment break |
| Monotonous | Same energy throughout | Alternate high and low energy |

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-dialogue-generator # 22+ voices, voice direction
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@ai-podcast-producer
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
```

All apps: `belt app list`.

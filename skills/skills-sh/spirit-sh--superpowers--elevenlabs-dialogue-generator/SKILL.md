---
name: elevenlabs-dialogue-generator
description: "Generate ElevenLabs multi-speaker dialogue: a conversation with different voices in one audio file, with the inference.sh belt CLI. Functions: multi-voice dialogue, script-based generation, voice direction, conversation audio. Use for: podcasts, audiobooks, explainers, tutorials, character dialogue, video scripts. Triggers: elevenlabs dialogue, eleven labs dialogue, multi speaker, conversation audio, dialogue generation, text to dialogue, multi voice, voice acting, podcast dialogue, character voices, script to audio, elevenlabs conversation, two speakers"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# ElevenLabs Dialogue

Make one audio file of a multi-speaker conversation with the `elevenlabs/text-to-dialogue` app on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.
- For mixing with music: local `ffmpeg` and `curl`. No inference.sh app mixes audio.

## Rules

1. Give each speaker a distinct, contrasting voice.
2. Keep each turn under 3 sentences.
3. Mix short reactions ("Exactly!", "Interesting.", "Hmm.") with longer explanations.
4. Use max 1-2 directions per exchange, not one on each line.
5. Write for speech: contractions, informal words.

## Procedure

1. Write the script as a `segments` list. Each segment has `text` and `voice`.
2. Select voices from Reference.
3. Optional: put a direction in square brackets at the start of `text`.
4. Run:
   ```bash
   belt app run elevenlabs/text-to-dialogue --input '{
     "segments": [
       {"text": "Did you try the new feature yet?", "voice": "george"},
       {"text": "Not yet, but people say it is great.", "voice": "aria"},
       {"text": "Try it today.", "voice": "george"}
     ]
   }'
   ```

### Examples with directions
```bash
# Announcement
belt app run elevenlabs/text-to-dialogue --input '{"segments": [
  {"text": "[excitedly] You will not believe today!", "voice": "aria"},
  {"text": "[curiously] What? Tell me!", "voice": "george"},
  {"text": "[proudly] We reached ten thousand users!", "voice": "aria"},
  {"text": "[surprised] No way, that is incredible!", "voice": "george"}]}'

# Audiobook scene
belt app run elevenlabs/text-to-dialogue --input '{"segments": [
  {"text": "[whispering] Can you hear that?", "voice": "lily"},
  {"text": "[nervously] Hear what? I hear nothing.", "voice": "harry"},
  {"text": "Exactly. The forest is totally silent.", "voice": "lily"},
  {"text": "[worried] That is bad, right?", "voice": "harry"},
  {"text": "[firmly] We move. Now.", "voice": "lily"}]}'

# Support training
belt app run elevenlabs/text-to-dialogue --input '{"segments": [
  {"text": "[frustrated] Twenty minutes waiting and my issue is still open.", "voice": "adam"},
  {"text": "[empathetically] I understand, and I am sorry for the wait. I will check now.", "voice": "sarah"},
  {"text": "[cheerfully] Done! Your access is back. Anything else?", "voice": "sarah"}]}'
```
Other script types: podcast interview (`george` host, `aria` guest), tutorial steps (`jessica` asks, `daniel` explains), product demo (`brian` doubts, `alice` answers with `[confidently]`).

### Dialogue with background music
```bash
belt app run elevenlabs/text-to-dialogue --input '{"segments": [{"text": "Welcome to the show.", "voice": "george"}, {"text": "Glad to be here.", "voice": "aria"}]}' > dialogue.json
belt app run elevenlabs/music --input '{"prompt": "soft podcast background music, unobtrusive", "duration_seconds": 30}' > music.json
curl -L -o dialogue.mp3 "<dialogue-url>"
curl -L -o music.mp3 "<music-url>"
ffmpeg -i dialogue.mp3 -stream_loop -1 -i music.mp3 -filter_complex \
  "[1]volume=0.15[bg];[0][bg]amix=inputs=2:duration=first" mixed.mp3
```

## Reference

### Voices (22+)
- Female voices: `aria`, `alice`, `bella`, `jessica`, `laura`, `lily`, `sarah`, `matilda`
- Male voices: `george`, `adam`, `bill`, `brian`, `callum`, `charlie`, `chris`, `daniel`, `eric`, `harry`, `liam`, `river`, `roger`, `will`

| Pair | Voices | Use |
|---|---|---|
| Interview | `george` + `aria` | Formal Q&A |
| Casual chat | `brian` + `sarah` | Relaxed talk |
| Tutorial | `daniel` + `jessica` | Instruction |
| Debate | `adam` + `alice` | Opposite views |
| Podcast | `charlie` + `bella` | Entertainment shows |

### Directions
| Direction | Delivery |
|---|---|
| `[excitedly]` | Energetic, upbeat |
| `[sadly]` | Somber, emotional |
| `[whispering]` | Soft, quiet |
| `[angrily]` | Intense, forceful |
| `[sarcastically]` | Ironic |
| `[curiously]` | Questioning |
| `[proudly]` | Confident |
| `[nervously]` | Hesitant |
| `[cheerfully]` | Happy, bright |

### Use cases
Podcasts (multi-host, interviews), audiobooks (character scenes), e-learning (instructor and student), explainers (Q&A), training (customer service), video scripts (pre-production tests).

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-tts      # single-voice narration
npx skills add spirit-sh/superpowers@elevenlabs-music-generator    # background music
npx skills add spirit-sh/superpowers@dialogue-audio-generator      # Dia TTS, free, S1/S2 tags
npx skills add spirit-sh/superpowers@inference-cli           # all apps
```

Audio apps: `belt app list --category audio`

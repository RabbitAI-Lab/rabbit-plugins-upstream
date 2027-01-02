---
name: elevenlabs-video-dubbing
description: "ElevenLabs automatic dubbing on inference.sh: translate and dub audio or video into 29 languages and keep the speaker voice. Capabilities: auto speaker detection, voice-preserving translation, video dubbing, audio localization. Use for: content localization, video translation, multilingual content, international distribution. Triggers: dubbing, dub video, translate audio, video translation, audio translation, localize content, elevenlabs dubbing, eleven labs dub, multilingual dub, voice translation, auto dub, language dub, content localization"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# ElevenLabs Dubbing

Dub audio or video into one of 29 languages with `elevenlabs/dubbing` on [inference.sh](https://inference.sh).

![Dubbing](https://cloud.inference.sh/u/4mg21r6ta37mpaz6ktzwtt8krr/01jz00krptarq4bwm89g539aea.png)

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.
- Input file: MP3, MP4, WAV or MOV.

## Procedure

1. Dub the file. Pass video or audio in `audio`:
   ```bash
   belt app run elevenlabs/dubbing --input '{"audio": "https://video.mp4", "target_lang": "es"}'
   ```
2. Optional: set `source_lang` to skip auto-detection:
   ```bash
   belt app run elevenlabs/dubbing --input '{"audio": "https://german-video.mp4", "source_lang": "de", "target_lang": "en"}'
   ```
3. For several languages, loop:
   ```bash
   for lang in es fr de ja ko; do
     belt app run elevenlabs/dubbing --input "{\"audio\": \"https://video.mp4\", \"target_lang\": \"$lang\"}" > "dubbed_${lang}.json"
   done
   ```
4. Optional: add subtitles in the target language:
   ```bash
   belt app run elevenlabs/stt --input '{"audio": "<dubbed-audio-url>", "language_code": "spa"}' > transcript.json
   belt app run infsh/caption-videos --input '{
     "video_file": "<dubbed-video-url>",
     "segments": [{"start": 0.0, "end": 2.5, "text": "<text-from-transcript>"}]
   }'
   ```

## Reference

The app detects multiple speakers, keeps each speaker voice, and matches the original timing and pacing.

| Code | Language | Code | Language | Code | Language |
|---|---|---|---|---|---|
| `en` | English | `zh` | Chinese | `da` | Danish |
| `es` | Spanish | `ja` | Japanese | `fi` | Finnish |
| `fr` | French | `ko` | Korean | `no` | Norwegian |
| `de` | German | `ru` | Russian | `cs` | Czech |
| `it` | Italian | `tr` | Turkish | `el` | Greek |
| `pt` | Portuguese | `nl` | Dutch | `he` | Hebrew |
| `pl` | Polish | `sv` | Swedish | `hu` | Hungarian |
| `hi` | Hindi | `id` | Indonesian | `ms` | Malay |
| `ar` | Arabic | `ro` | Romanian | `th` | Thai |
| `uk` | Ukrainian | `vi` | Vietnamese | | |

Use cases: creators, e-learning, marketing, podcasts, corporate training, film/TV.

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-tts            # speech in any language
npx skills add spirit-sh/superpowers@elevenlabs-stt            # transcribe dubbed content
npx skills add spirit-sh/superpowers@elevenlabs-voice-changer
npx skills add spirit-sh/superpowers@inference-cli
```

List audio apps: `belt app list --category audio`

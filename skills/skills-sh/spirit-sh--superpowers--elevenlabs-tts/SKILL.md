---
name: elevenlabs-tts
description: "ElevenLabs text-to-speech on inference.sh. Eleven v4 and v4 Turbo (audio tags, realtime streaming), Eleven v3, Multilingual v2 and Flash v2.5, one app per model, 22+ voices. Capabilities: text-to-speech, realtime text-to-speech streaming, audio tags for emotion and delivery, voice selection, stability control, custom and cloned voices. Use for: voiceovers, audiobooks, video narration, podcasts, voice agents, accessibility, IVR. Triggers: elevenlabs, eleven labs, eleven v4, eleven v4 turbo, eleven v3, elevenlabs tts, premium tts, realtime tts, streaming tts, professional voice, ai voice, high quality tts, multilingual tts, voice generation, natural speech, realistic voice, voice over, speech synthesis"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# ElevenLabs Text-to-Speech

Convert text to speech on [inference.sh](https://inference.sh). Each ElevenLabs model is one app with one price.

![ElevenLabs TTS](https://cloud.inference.sh/u/4mg21r6ta37mpaz6ktzwtt8krr/01jz00krptarq4bwm89g539aea.png)

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Use audio tags only with v4 and v3. Other models read the tags aloud.
2. Use the per-model apps. `elevenlabs/tts` (older, model as input) still works.
3. DO NOT call `realtime` with `belt app run`. It runs over a socket. Use the SDK or the app page.

## Procedure

1. Select the app in the Reference table.
2. Run it. The result contains an `audio` URL.
   ```bash
   belt app run elevenlabs/eleven-v4 --input '{"text": "Hello, welcome to the demo.", "voice": "aria"}'
   ```
3. Optional: add audio tags (v4, v3). Tags in square brackets are performed, not spoken. They are free-form: emotion, delivery, accent, sounds.
   ```bash
   belt app run elevenlabs/eleven-v4 --input '{
     "text": "[excited] We did it! [whispers] Nobody saw this coming. [laughs] What a day.",
     "voice": "jessica"
   }'
   ```
   Common tags: `[laughs]`, `[whispers]`, `[sighs]`, `[excited]`, `[sad]`, `[shouts]`, `[slow]`, `[fast]`.
4. Optional: tune the voice (parameters in Reference):
   ```bash
   belt app run elevenlabs/eleven-v3 --input '{
     "text": "Adjust the voice settings for this case.",
     "voice": "bella",
     "stability": 0.3,
     "similarity_boost": 0.9,
     "style": 0.4
   }'
   ```
5. Optional: set `output_format`, for example `"output_format": "mp3_44100_192"`.
6. For a custom voice, pass `voice_id`. It overrides `voice`. Get the id from `elevenlabs/voice-clone` or `elevenlabs/voice-design`.
   ```bash
   belt app run elevenlabs/eleven-v4 --input '{"text": "This is my own voice.", "voice_id": "YOUR_VOICE_ID"}'
   ```
7. For other languages, write the text in that language.

### Dialogue
`dialogue` (on `elevenlabs/eleven-v4` and `elevenlabs/eleven-v3`) speaks a conversation in one take. It returns one file. Each segment has its own voice.
```bash
belt app run elevenlabs/eleven-v4 --function dialogue --input '{
  "segments": [
    {"text": "[excited] The release went out last night.", "voice": "jessica"},
    {"text": "[surprised] Already? I expected next week.", "voice": "george"}
  ]
}'
```
Max 10 voices. Keep one dialogue under about 2,000 characters. Split longer scripts into scenes. Price: the app rate per character, all lines counted.

### Realtime
`realtime` on `elevenlabs/eleven-v4-turbo` and `elevenlabs/eleven-v4` takes streamed text (for example LLM tokens) and streams speech back.
```python
# pip install "inferencesh[async]"
import asyncio
from inferencesh import async_inference

async def main():
    client = async_inference(api_key="...")
    task, session = await client.live({
        "app": "elevenlabs/eleven-v4-turbo",
        "function": "realtime",
        "input": {"voice": "george"},
    })

    async def speak():
        for piece in ["Hello there. ", "This is spoken ", "while it is being written. "]:
            await session.send({"events": {"type": "text", "text": piece}})
        await session.send({"events": {"type": "end"}})   # finish speaking, then end

    asyncio.create_task(speak())
    async for frame in session:
        if isinstance(frame, bytes):
            play(frame)   # raw PCM, 16-bit mono, 24 kHz
        else:
            print(frame)  # {"characters": 54, "seconds": 3.9}

asyncio.run(main())
```

| Event (inside `{"events": {...}}`) | Effect |
|---|---|
| `{"type": "text", "text": "..."}` | Text to speak. Send pieces as they arrive. |
| `{"type": "flush"}` | Speak the text sent so far now |
| `{"type": "end"}` | Finish speaking, then end the session |

- Speech starts after about 40 characters and 8 words. For a short line, send `flush`.
- Closing the socket ends the session at once. Send `end` first to hear the rest.
- Set `voice` or `voice_id`, `stability` and `language_code` when the session opens.
- The session ends after `idle_minutes` (default 2) with no text.
- Billing: characters sent, at the app rate.

### Voice + video
```bash
belt app run elevenlabs/eleven-v4 --input '{"text": "Introducing our app.", "voice": "george"}' > voiceover.json
belt app run bytedance/omnihuman-1-5 --input '{"image": "https://portrait.jpg", "audio": "<audio-url-from-step-1>"}'
```

## Reference

### Apps
| App | Use for | Text limit | Price / 1K chars |
|---|---|---:|---:|
| `elevenlabs/eleven-v4` | Newest, most expressive; 90+ languages; audio tags | 10,000 | $0.08 |
| `elevenlabs/eleven-v4-turbo` | Low-latency v4; realtime voice agents | 10,000 | $0.04 |
| `elevenlabs/eleven-v3` | Previous generation; 70+ languages; audio tags | 5,000 | $0.08 |
| `elevenlabs/eleven-multilingual-v2` | Stable long-form narration | 10,000 | $0.08 |
| `elevenlabs/eleven-flash-v2-5` | Fastest, cheapest; long texts, high volume | 40,000 | $0.04 |

Functions: all apps have `run` (text in, file out). Both v4 apps have `realtime`. v4 and v3 have `dialogue`. Current price: `belt app pricing elevenlabs/eleven-v4`.

### Voice parameters
| Parameter | Range | Effect | Apps |
|---|---|---|---|
| `stability` | 0-1 | Higher = more consistent; lower = more expressive | all |
| `similarity_boost` | 0-1 | Higher = closer to the original voice | all |
| `style` | 0-1 | Higher = more style exaggeration | v3, Multilingual v2, Flash v2.5 |
| `use_speaker_boost` | true/false | Speaker clarity | v3, Multilingual v2, Flash v2.5 |

v4 and v4 Turbo accept only `stability` and `similarity_boost`. Control their delivery with audio tags.

### Output formats
`mp3_44100_128` (default, 128kbps), `mp3_44100_192` (192kbps), `pcm_16000`, `pcm_22050`, `pcm_24000`, `pcm_44100` (raw PCM at 16 / 22.05 / 24 / 44.1 kHz).

### Voices
| Group | Voice: style |
|---|---|
| Female | `aria` American conversational; `alice` British confident; `bella` American warm; `jessica` American expressive; `laura` American professional; `lily` British soft; `sarah` American friendly |
| Male | `george` British authoritative; `adam` American deep; `bill` American mature; `brian` American conversational; `callum` Transatlantic intense; `charlie` Australian natural; `chris` American casual; `daniel` British commanding; `eric` American friendly; `harry` American young; `liam` American articulate; `matilda` American warm; `river` American confident; `roger` American authoritative; `will` American bright |

## Related skills

```bash
npx skills add spirit-sh/superpowers@elevenlabs-dialogue-generator       # multi-speaker dialogue
npx skills add spirit-sh/superpowers@elevenlabs-voice-changer
npx skills add spirit-sh/superpowers@elevenlabs-sfx-generator
npx skills add spirit-sh/superpowers@text-to-speech            # Kokoro, DIA, Chatterbox, Inworld TTS and more
npx skills add spirit-sh/superpowers@inference-cli                 # all apps
```

List audio apps: `belt app list --category audio`

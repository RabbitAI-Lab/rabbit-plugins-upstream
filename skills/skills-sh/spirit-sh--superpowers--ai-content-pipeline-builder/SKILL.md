---
name: ai-content-pipeline-builder
description: "Chain image, video, audio and text apps into multi-step content pipelines with the inference.sh belt CLI. Example: generate image -> animate -> add voiceover -> merge with music. Apps: FLUX, Veo, Kokoro TTS, OmniHuman, media merger, upscaling. Use for: YouTube videos, social media content, marketing materials, automated content. Triggers: content pipeline, ai workflow, content creation, multi-step ai, content automation, ai video workflow, generate and edit, ai content factory, automated content creation, ai production pipeline, media pipeline, content at scale"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Content Pipeline

Chain apps on [inference.sh](https://inference.sh) so the output of one step is the input of the next.

![AI Content Pipeline](https://cloud.inference.sh/app/files/u/4mg21r6ta37mpaz6ktzwtt8krr/01kg06qgcg105rh6y1kvxm4wvm.png)

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Plan all steps before the first run.
2. Save each step output to a file (`> step.json`). Reuse it for iteration.
3. Check each output before you start the next step.
4. Use fast apps for drafts and quality apps for the final version.
5. Keep one aspect ratio and resolution through the pipeline.

## Procedure

1. Select a pattern:
   | Pattern | Steps |
   |---|---|
   | Image -> Video -> Audio | FLUX image -> Wan 2.7 video -> Foley sound |
   | Script -> Speech -> Avatar | LLM script -> Kokoro TTS -> OmniHuman avatar |
   | Research -> Content -> Distribution | Tavily search -> Claude summary -> FLUX visual -> Twitter post |
2. Select an app for each step (Reference).
3. Run the steps. Put the URL from the previous output into the next input.

### Short video (YouTube Short, product demo)
```bash
belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Write a 30-second conversational script about the future of AI. Script only, no stage directions."}' > script.json
belt app run falai/kokoro-tts --input '{"prompt": "<script-text>", "voice": "af_sarah"}' > voice.json
belt app run pruna/flux-dev --input '{"prompt": "Futuristic city skyline at sunset, cyberpunk, 4K wallpaper"}' > background.json
belt app run alibaba/wan-2-7-i2v --input '{"first_frame": "<background-url>", "prompt": "slow camera pan across cityscape"}' > video.json
belt app run falai/topaz-video-upscaler --input '{"video": "<video-url>"}' > upscaled.json   # optional
belt app run infsh/video-audio-merger --input '{"video_file": "<video-url>", "audio_file": "<voice-url>"}'
```
Add captions manually or with `infsh/caption-videos`. For a product demo, use a product photo prompt and "slow 360 rotation" as the motion prompt. Use a music URL as `audio_file`.

### Talking head
```bash
belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Write a 1-minute beginner explainer script on quantum computing."}' > script.json
belt app run falai/kokoro-tts --input '{"prompt": "<script>", "voice": "am_michael"}' > speech.json
belt app run pruna/flux-dev --input '{"prompt": "Professional headshot of a tech presenter, neutral background, looking at camera"}' > portrait.json
belt app run bytedance/omnihuman-1-5 --input '{"image": "<portrait-url>", "audio": "<speech-url>"}' > talking_head.json
```

### Blog to video
```bash
belt app run anthropic/claude-haiku-5-5 --input '{"text": "Summarize this blog post into 5 key points for a video script: <blog-content>"}' > summary.json
for i in 1 2 3 4 5; do
  belt app run pruna/flux-dev --input "{\"prompt\": \"Visual for point $i: <point-text>\"}" > "image_$i.json"
  belt app run alibaba/wan-2-7-i2v --input "{\"first_frame\": \"<image-$i-url>\", \"prompt\": \"subtle camera motion\"}" > "video_$i.json"
done
belt app run falai/kokoro-tts --input '{"prompt": "<full-script>", "voice": "bf_emma", "language": "british-english"}' > narration.json
belt app run infsh/media-merger --input '{
  "media_files": [
    {"file": "<video1>", "transition_type": "crossfade"},
    {"file": "<video2>", "transition_type": "crossfade"},
    {"file": "<video5>", "transition_type": "crossfade"}
  ]
}' > merged.json
belt app run infsh/video-audio-merger --input '{"video_file": "<merged-url>", "audio_file": "<narration-url>"}'
```
List all 5 clips in `media_files`.

## Reference

| Stage | Step | App |
|---|---|---|
| Content | Script | `anthropic/claude-sonnet-5-5` |
| Content | Research | `tavily/search-assistant` |
| Content | Summary | `anthropic/claude-haiku-5-5` |
| Visual | Image | `pruna/flux-dev` |
| Visual | Image (Nano Banana 2.1) | `google/gemini-nano-banana-2-1` |
| Visual | Image upscale | `falai/topaz-image-upscaler` |
| Animation | Image-to-video | `alibaba/wan-2-7-i2v` |
| Animation | Text-to-video | `google/veo-3-1-fast` |
| Animation | Talking head | `bytedance/omnihuman-1-5` |
| Audio | TTS | `falai/kokoro-tts` |
| Audio | Music | `elevenlabs/music` |
| Audio | Foley | `infsh/mmaudio` |
| Post | Video upscale | `falai/topaz-video-upscaler` |
| Post | Merge | `infsh/media-merger` |
| Post | Captions | `infsh/caption-videos` |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@llm-model-guide
npx skills add spirit-sh/superpowers@inference-cli
```

List all apps: `belt app list`

Docs: [Content Pipeline Example](https://inference.sh/docs/examples/content-pipeline), [Building Workflows](https://inference.sh/blog/guides/ai-workflows).

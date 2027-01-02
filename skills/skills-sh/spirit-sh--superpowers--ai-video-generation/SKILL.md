---
name: ai-video-generation
description: "Generate AI videos with 40+ apps via the inference.sh belt CLI. Models: Google Veo 3.1, Seedance 2.5, Kling v4, Runway Gen-4.5, FLUX 3 Video, HappyHorse 1.0, Wan 2.7, Grok Imagine Video 1.5, P-Video 2, OmniHuman, Fabric. Capabilities: text-to-video, image-to-video, reference-to-video, video editing, lipsync, avatar animation, video upscaling, foley sound. Use for: social, marketing and explainer videos, product demos, AI avatars. Triggers: video generation, ai video, text to video, image to video, veo, animate image, video from image, ai animation, video generator, generate video, t2v, i2v, ai video maker, create video with ai, runway, pika alternative, sora alternative, kling, seedance, happyhorse"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Video Generation

Generate videos with 40+ apps via the [inference.sh](https://inference.sh) belt CLI.

![AI Video Generation](https://cloud.inference.sh/app/files/u/4mg21r6ta37mpaz6ktzwtt8krr/01kg2c0egyg243mnyth4y6g51q.jpeg)

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Select the app (Reference). List all video apps: `belt app list --category video`.
2. Run it:
   ```bash
   belt app run google/veo-3-1-fast --input '{"prompt": "time-lapse of a flower opening in a garden"}'
   belt app run alibaba/wan-2-7-i2v --input '{"first_frame": "https://your-image.jpg", "prompt": "slow camera push-in"}'
   belt app run alibaba/happyhorse-1-0-t2v --input '{"prompt": "a dog in autumn leaves", "duration": 10, "resolution": "1080P"}'
   ```
3. Seedance 2.5 (text, image or reference input, synced audio):
   ```bash
   belt app run bytedance/seedance-2-5 --input '{"prompt": "a jazz band in a dim club", "generate_audio": true, "duration": 10}'
   belt app run bytedance/seedance-2-5 --input '{"image": "https://your-image.jpg", "prompt": "gentle camera move", "generate_audio": true}'
   belt app run bytedance/seedance-2-5 --input '{"prompt": "The person in @Image1 walking through a garden", "reference_images": ["https://portrait.jpg"], "generate_audio": true}'
   ```
4. Avatar and lipsync:
   ```bash
   belt app run bytedance/omnihuman-1-5 --input '{"image": "https://portrait.jpg", "audio": "https://speech.mp3"}'
   belt app run falai/fabric-1-0 --input '{"image": "https://face.jpg", "audio": "https://audio.mp3"}'
   belt app run falai/pixverse-lipsync --input '{"video": "https://talking-head.mp4", "audio": "https://speech.mp3"}'
   ```
   `falai/pixverse-lipsync` needs a video input. For built-in TTS, give `text` (optional `voice_id`) in place of `audio`.
5. Edit and post-process:
   ```bash
   belt app run alibaba/happyhorse-1-0-video-edit --input '{"video": "https://your-video.mp4", "prompt": "change the background to snowy mountains"}'
   belt app run falai/topaz-video-upscaler --input '{"video": "https://..."}'
   belt app run infsh/mmaudio --input '{"video_input": "https://silent-video.mp4", "prompt": "footsteps on gravel"}'
   belt app run infsh/media-merger --input '{"media_files": [{"file": "https://clip1.mp4", "transition_type": "crossfade"}, {"file": "https://clip2.mp4"}]}'
   ```

## Reference

### Text-to-video
- `google/veo-3-1-fast` (Veo 3.1 Fast): Fast; optional audio
- `google/veo-3-1` (Veo 3.1): Top quality, frame interpolation
- `pruna/p-video-2` (P-Video 2): Fast, low cost, audio, max 20 s
- `pruna/wan-t2v` (WAN-T2V): Low cost, 480p/720p
- `alibaba/wan-2-7-t2v` (Wan 2.7 T2V): 720P/1080P, 2-15 s
- `xai/grok-imagine-video-1-5` (Grok Imagine Video 1.5): xAI, 1-15 s, audio
- `bytedance/seedance-2-5` (Seedance 2.5): Text/image/ref-to-video, synced audio, max 1080p, 4-30 s
- `klingai/video-v4` (Kling v4): Cinematic, max 1080p, max 30 s
- `runway/gen-4-5` (Runway Gen-4.5): Runway latest, 2-10 s
- `bfl/flux-3-video` (FLUX 3 Video): BFL, keyframes, audio
- `alibaba/happyhorse-1-0-t2v` (HappyHorse T2V): Physically realistic, max 15 s

### Image-to-video
- `alibaba/wan-2-7-i2v` (Wan 2.7 I2V): High quality, first + last frame
- `pruna/wan-i2v` (WAN-I2V): Low cost, 480p/720p
- Also: `pruna/p-video-2` (fast, audio), `bytedance/seedance-2-5` (synced audio, max 1080p)
- `alibaba/happyhorse-1-0-i2v` (HappyHorse I2V): Max 1080P / 15 s
- `alibaba/happyhorse-1-0-r2v` (HappyHorse R2V): Keeps characters from references

### Avatar, editing, utilities
- `bytedance/omnihuman-1-5` (OmniHuman 1.5): Multi-character avatar
- `bytedance/omnihuman-1-0` (OmniHuman 1.0): Single character
- `falai/fabric-1-0` (Fabric 1.0): Talking image with lipsync
- `falai/pixverse-lipsync` (PixVerse Lipsync): Lipsync on video
- `alibaba/happyhorse-1-0-video-edit` (HappyHorse Edit): Natural language video edit
- `infsh/mmaudio` (MMAudio): Sound effects (foley)
- `falai/topaz-video-upscaler` (Topaz Upscaler): Upscale video
- `infsh/media-merger` (Media Merger): Join videos with transitions

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@p-video
npx skills add spirit-sh/superpowers@google-veo-video
npx skills add spirit-sh/superpowers@seedance
npx skills add spirit-sh/superpowers@happyhorse-video-generator
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
npx skills add spirit-sh/superpowers@text-to-speech
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@x-twitter-automation
```

List all apps: `belt app list`

Docs: https://inference.sh/docs/apps/running, https://inference.sh/docs/api/sdk/streaming, https://inference.sh/docs/examples/content-pipeline

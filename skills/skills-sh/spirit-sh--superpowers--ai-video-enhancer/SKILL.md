---
name: ai-video-enhancer
description: "Upscale, restore, denoise, interpolate and edit video with the belt CLI. Apps: Topaz Proteus, Starlight, Astra, Nyx denoise, Apollo/Chronos/Aion interpolation, Themis deblur, colorization, Hyperion SDR to HDR, RIFE, Bria upscale, background removal, green screen, background replacement, video eraser, Pruna P-Video-Upscale. Use for: 1080p/4K/8K upscale, old footage, grain, slow motion, background edits. Triggers: video upscale, upscale video, video upscaler, 4k video, enhance video, video enhancement, restore video, topaz video, topaz video ai, proteus, starlight, astra, denoise video, video noise reduction, deinterlace, frame interpolation, slow motion, increase fps, 60fps, rife, colorize video, sdr to hdr, deblur video, video background removal, green screen video, replace video background, video eraser"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Video Enhancement

Improve existing video with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Before a paid run, check price: `belt app pricing <app-id>`. Estimate: `belt app run <app-id> --estimate --input '{...}'`.
2. Topaz apps cost $0.0714 per Topaz credit.
3. For transparent output from `bria/video-rmbg`, the app says to use an alpha-capable `output_container_and_codec` preset.

## Procedure

1. Log in: `belt login`
2. Select the app (see Reference) and run it:
   ```bash
   belt app run pruna/p-video-upscale --input '{"video": "https://your-video.mp4", "target": "4k"}'
   ```

### Upscale

```bash
belt app run topaz/proteus --input '{"video": "https://old-footage.mp4", "model": "proteus", "scale": 2, "compression": 0.3, "noise": 0.2, "output_container": "mp4"}'
belt app run topaz/astra --input '{"video": "https://clip.mp4", "scale": 2, "prompt": "crisp details, natural skin texture, sharp foliage", "creativity": 0.4, "sharpness": 0.6}'
# Topaz Video Upscale: model codes prob-4 (default), pnat-1, rhea-1, ahq-12, gcg-5, iris-3, ...
belt app run topaz/video-upscale --input '{"video": "https://clip.mp4", "model": "prob-4", "scale": 2}'
# fal Topaz: target_fps 16-60; output is H265 unless H264_output is true
belt app run falai/topaz-video-upscaler --input '{"video": "https://clip.mp4", "upscale_factor": 2, "target_fps": 60, "H264_output": true}'
# Bria: desired_increase 2 or 4 (required), max 60 s input, output max 8K
belt app run bria/video-increase-resolution --input '{"video_url": "https://clip.mp4", "desired_increase": 4}'
```

Enums of `topaz/video-upscale` start with a capital (`video_type`: `Progressive`; `focus_fix_level`: `None`). For readable model names, use `topaz/proteus`.

### Restore

```bash
# model: themis-2 (motion deblur), colorization (b&w to color), hyperion-2 (SDR to HDR)
belt app run topaz/video-utilities --input '{"video": "https://shaky.mp4", "model": "themis-2"}'
```

### Frame interpolation

```bash
belt app run topaz/frame-interpolation --input '{"video": "https://24fps.mp4", "model": "apollo", "target_fps": 60}'
belt app run infsh/rife-video-interpolation --input '{"video": "https://clip.mp4", "target_fps": 60, "fast_mode": false}'
```

### Background and objects

```bash
belt app run bria/video-rmbg --input '{"video_url": "https://talking.mp4", "background_color": "Transparent"}'
belt app run bria/video-green-screen --input '{"video_url": "https://talking.mp4", "green_shade": "chroma_green"}'
belt app run bria/video-replace-background --input '{"video_url": "https://talking.mp4", "background_url": "https://office-background.jpg"}'
belt app run bria/video-eraser --input '{"video_url": "https://clip-5s.mp4", "mask_url": "https://mask-video.mp4"}'
```

### Workflow: restore old footage

```bash
belt app run topaz/denoise --input '{"video": "https://vhs-transfer.mp4", "model": "nyx-high-fidelity"}' -o step1.json
belt app run topaz/proteus --input '{"video": "<video-url-from-step-1>", "model": "dione-tv", "video_type": "interlaced", "scale": 2}' -o step2.json
belt app run topaz/frame-interpolation --input '{"video": "<video-url-from-step-2>", "target_fps": 60}'
```

### Workflow: upscale AI-generated video

Generate a 720p clip (ai-video-generation skill), then upscale. `fps` (16-60) above the source rate interpolates; billing uses the higher rate. `turbo: true`: faster, same price.
```bash
belt app run pruna/p-video-upscale --input '{"video": "<generated-video-url>", "target": "4k", "fps": 60}'
```

## Reference

### Apps

| App ID | Method | Price |
|---|---|---|
| `pruna/p-video-upscale` | 720p/1080p/2k/4k target, keeps aspect and audio, optional 60fps | $0.01/s 720p, $0.02/s 1080p, $0.04/s 2k, $0.08/s 4k; 2x above 30fps |
| `topaz/proteus` | Precision, manual controls, deinterlace, faces, CGI | Topaz credits |
| `topaz/starlight` | Generative | Topaz credits |
| `topaz/astra` | Creative, prompt-guided | Topaz credits |
| `topaz/video-upscale` | Proteus family by Topaz model code | not published |
| `falai/topaz-video-upscaler` | Factor, optional fps interpolation | $0.01/s to 720p, $0.02/s 720p-1080p, $0.08/s above 1080p; 60fps 2x |
| `bria/video-increase-resolution` | 2x or 4x, output max 8K, input max 60 s | $0.02/s |
| `topaz/denoise` | Nyx: noise, compression artifacts | Topaz credits |
| `topaz/video-utilities` | Deblur, colorize, SDR to HDR | Topaz credits |
| `topaz/frame-interpolation` | Apollo, Chronos, Aion; slowmo max 16x, 15-240fps | Topaz credits |
| `infsh/rife-video-interpolation` | 24/30/60/120fps, fast and slow-motion modes | GPU time, per ms |
| `bria/video-rmbg` | Transparent or solid color | $0.0033/s |
| `bria/video-green-screen` | Green or blue screen | $0.0033/s |
| `bria/video-replace-background` | Image or video background | $0.0033/s |
| `bria/video-eraser` | Erase masked regions; max 5 s, 750p | $0.02/s |

### Topaz upscalers compared

| Property | Proteus | Starlight | Astra |
|---|---|---|---|
| Type | Precision, tunable: real footage, interlaced, faces, CGI | Generative: rebuilds detail | Creative: steer with prompt and creativity |
| Control | Model + sliders: compression, details, noise, halo, blur, grain, recover detail | Model only (hq: extra options) | `prompt`, `creativity`, `realism`, `sharpness` |

All three take `scale` 1-4.

### Options per app

| App | Option | Values |
|---|---|---|
| `topaz/proteus` | `model` | `proteus` (general), `proteus-natural` (natural look), `rhea` (detail-rich), `theia-detail`/`theia-fidelity` (temporal), `artemis-hq`/`artemis-mq`/`artemis-lq` and other `artemis-*` (legacy footage), `dione-dv`/`dione-tv` and other `dione-*` (deinterlace), `gaia-cg`/`gaia-hq` (CGI/animation), `iris-mq`/`iris-lq` (face recovery) |
| `topaz/proteus` | `video_type` / `focus_fix` / `output_container` | `progressive`, `interlaced`, `progressive-interlaced` / `none`, `normal`, `strong` / `mp4`, `mov`, `mkv`. Input max 500MB |
| `topaz/starlight` | `model` | `precise-2.5` (best, default), `hq`, `mini` (light), `sharp` (detail), `fast-2` (speed). `upscaling_factor`, `low_sharpness`, `keep_original`: `hq` only |
| `topaz/astra` | `creativity`, `realism`, `sharpness` | 0-1. `prompt` limits input to 450 frames |
| `topaz/denoise` | `model`; sliders | `nyx` (balanced), `nyx-high-fidelity` (keeps detail), `nyx-xl` (heavy noise), `nyx-fast` (speed). `compression`, `details`, `noise`, `halo`, `blur`: -1 to 1; `grain`: 0-0.1 |
| `topaz/video-utilities` | sliders, `video_type`/`focus_fix` | `themis-2` only |
| `topaz/frame-interpolation` | `model` | `apollo` (best), `apollo-fast`, `chronos` (optical flow), `chronos-fast`, `aion` (large motion). `slowmo` 1-16, `target_fps` 15-240 |
| `infsh/rife-video-interpolation` | `target_fps`, `slow_motion` | `24`, `30`, `60`, `120`; `slow_motion: true` plays at half the interpolated rate |
| `bria/video-rmbg` | `background_color` | `Transparent` (default), `Black`, `White`, `Gray`, `Red`, `Green`, `Blue`, `Yellow`, `Cyan`, `Magenta`, `Orange` |
| `bria/video-green-screen` | `green_shade` | `broadcast_green` (default), `chroma_green`, `blue_screen` |
| Bria background apps | limits | Input max 60 s and 16K. Audio kept by default (`preserve_audio`) |
| `bria/video-eraser` | `mask_url` | Mask video: white erases, black keeps. Input max 5 s, 750p |
| Bria apps | `output_container_and_codec` | `mp4_h264` (default), `mp4_h265`, `webm_vp9`, `mov_h265`, `mov_proresks`, `mkv_h264`, `mkv_h265`, `mkv_vp9`, `gif` |

Video apps: `belt app list --category video`

Docs: [Running Apps](https://inference.sh/docs/apps/running), [Content Pipeline Example](https://inference.sh/docs/examples/content-pipeline), [Streaming Results](https://inference.sh/docs/api/sdk/streaming).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@image-upscaling
npx skills add spirit-sh/superpowers@image-background-remover
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
```

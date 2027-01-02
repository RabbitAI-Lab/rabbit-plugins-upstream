---
name: video-prompt-guide
description: "Rules and keyword tables for writing AI video generation prompts. Covers Veo, Seedance, Wan, Grok, Kling, Runway, Pika, Sora. Topics: shot types, camera movements, lighting, pacing, style keywords, negative prompts. Use for: better video quality, consistent results. Triggers: video prompt, how to prompt video, veo prompts, video generation tips, better ai video, video prompt engineering, video prompt guide, video prompt template, ai video tips, video prompt best practices, video prompt examples, cinematography prompts"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Video Prompting Guide

Write structured prompts for video apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Write one scene per prompt.
2. Include motion: a camera movement or a subject action.
3. Name the lighting.
4. Use one aesthetic. DO NOT combine conflicting styles ("minimalist maximalist").
5. DO NOT write vague prompts ("a nice video"). Name the shot, subject and style.

## Procedure

1. Build the prompt in this order:
   ```
   [Shot Type] + [Subject] + [Action] + [Setting] + [Lighting] + [Style] + [Technical]
   ```
   Example: "Slow motion close-up of coffee being poured into a white cup by a window, morning sunlight, warm color grading, cinematic, 4K, shallow depth of field".
2. Run it:
   ```bash
   belt app run google/veo-3-1-fast --input '{"prompt": "Cinematic tracking shot of a red sports car in Tokyo at night, neon reflections on wet streets, rain, 4K, shallow depth of field"}'
   ```
3. Iterate. Start basic, then add detail, then add style and technical terms. Example: "A woman walking through a forest" -> "Medium tracking shot of a woman in a red dress walking through an autumn forest" -> add "golden hour sunlight filtering through leaves, shallow depth of field, film grain, 4K".
4. List video apps: `belt app list --category video`.

## Reference

### Shot types

| Shot | Framing | Use for |
|---|---|---|
| Wide | Entire scene | Establishing location |
| Medium | Waist up | Conversations, actions |
| Close-up | Face or detail | Emotion, product detail |
| Extreme close-up | Single feature | Drama, texture |
| Aerial | Bird's eye view | Landscapes, scale |
| Low angle | Looks up | Power, grandeur |
| High angle | Looks down | Vulnerability |
| Dutch angle | Tilted | Unease, tension |
| POV | First person | Immersion |

### Camera movements

| Movement | Action | Effect |
|---|---|---|
| Tracking | Follows subject | Dynamic, engaging |
| Dolly in/out | Moves toward/away | Focus, reveal |
| Pan | Horizontal rotation | Survey scene |
| Tilt | Vertical rotation | Reveal height |
| Crane | Vertical + horizontal | Dramatic reveal |
| Handheld | Slight shake | Realism, urgency |
| Steadicam | Smooth following | Professional, cinematic |
| Zoom | Lens zoom in/out | Quick focus change |
| Static | No movement | Contemplation, stability |

### Lighting

| Keyword | Effect |
|---|---|
| Golden hour | Warm, soft, romantic |
| Blue hour | Cool, moody, twilight |
| High key | Bright, minimal shadows |
| Low key | Dark, dramatic shadows |
| Rim lighting | Light outlines subject |
| Backlit | Light behind subject |
| Soft / hard lighting | Gentle / sharp shadows, contrast |
| Neon | Colorful, urban, cyberpunk |
| Natural lighting | Realistic, documentary |

### Style and quality keywords

| Group | Keywords |
|---|---|
| Cinematic | cinematic, film grain, anamorphic lens, letterbox, shallow depth of field, bokeh, 35mm film, color grading, theatrical |
| Aesthetic | minimalist, maximalist, vintage, retro, futuristic, cyberpunk, steampunk, noir, pastel, vibrant, muted colors, high contrast, desaturated |
| Quality | 4K, 8K, high resolution, photorealistic, hyperrealistic, ultra detailed, professional, broadcast quality, HDR |

### Example prompts by use case

| Use | App | Prompt, extra fields |
|---|---|---|
| Product demo | `google/veo-3-1-fast` | "Smooth tracking shot around a smartphone on a white pedestal, soft studio lighting, product photography style, reflections, 4K" |
| Nature | `google/veo-3-1` | "Slow motion extreme close-up of a hummingbird at a red flower, wings in motion blur, golden hour lighting, National Geographic style" |
| Urban | `google/veo-3-1` | "Tracking shot following a cyclist through city streets, morning rush hour, natural lighting, handheld feel, documentary style" |
| Food | `bytedance/seedance-2-5` | "Close-up of chocolate sauce drizzled over ice cream, slow motion, soft lighting, food photography style, commercial quality"; `"generate_audio": true` |
| Sci-fi | `xai/grok-imagine-video-1-5` | "Futuristic control room with holographic displays, camera slowly pans across the space, blue and cyan lighting, sci-fi atmosphere, Blade Runner aesthetic, 4K"; `"duration": 5` |

### App notes

| App family | Notes |
|---|---|
| Google Veo | Realistic, cinematic. Audio generation from Veo 3. Needs detailed prompts. Frame interpolation in 3.1. |
| Seedance | Dance and human motion. First and last frame control. 4-30s. Consistent character motion. Accepts reference images. |
| Wan 2.7 | Image-to-video. Animates stills of any style. Good motion prediction. |
| Grok | General purpose. Duration 1-15s. Creative interpretation. Handles abstract concepts. |

Docs: https://inference.sh/docs/apps/running, https://inference.sh/blog/guides/video-generation

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@google-veo-video
npx skills add spirit-sh/superpowers@ai-image-generator   # images for image-to-video
npx skills add spirit-sh/superpowers@prompt-engineering
npx skills add spirit-sh/superpowers@inference-cli
```

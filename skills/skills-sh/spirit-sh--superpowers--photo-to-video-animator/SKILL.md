---
name: photo-to-video-animator
description: "Turn still images into video: app selection, motion prompts, camera movement. Covers Wan 2.7 i2v, Seedance 2.5, Kling v4 and Grok Imagine Video 1.5, with when to use each. Use for: animating images, video from stills, adding motion, product animations. Triggers: image to video, i2v, animate image, still to video, add motion to image, image animation, photo to video, animate still, wan i2v, image2video, bring image to life, animate photo, motion from image"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Image to Video

Animate still images into video clips with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Ask for subtle motion. Strong motion causes distortion, warping and artifacts.
2. Always state the camera behavior. Without it, motion is random.
3. Use one primary motion direction. Conflicting directions look chaotic.
4. Keep clips at 3-5 s. If you need more, stitch clips. Above 10 s, quality drops.
5. Start from the highest-quality source image. A low-res image gives a low-res video.
6. DO NOT ask for complex action scenes. Keep motion simple and natural.

## Procedure

1. Make or select the source image:
   ```bash
   belt app run falai/flux-dev-lora --input '{"prompt": "calm alpine lake at sunset, snowy peaks mirrored in still water, golden hour, landscape photo", "width": 1248, "height": 832}'
   belt app run bytedance/seedream-5-5 --input '{"prompt": "cinematic misty mountains at dawn, lake in front, dramatic clouds, golden hour, 4K quality, pro photo", "size": "2K"}'
   ```
2. Select the app from the tables in Reference.
3. Write the prompt: `[Camera movement] + [Subject motion] + [Atmospheric effects] + [Mood/pace]`.
4. Animate:
   ```bash
   # Landscape
   belt app run alibaba/wan-2-7-i2v --input '{"prompt": "slow pan right, clouds moving in the water reflection, trees sway a little, warm golden light, calm and slow", "first_frame": "lake.png"}'
   # Portrait
   belt app run alibaba/wan-2-7-i2v --input '{"prompt": "subtle breathing, small head turn, natural blink, hair moves softly, soft light changes", "first_frame": "face.png"}'
   # Product, with audio
   belt app run bytedance/seedance-2-5 --input '{"prompt": "slow 360 degree orbit around the product, soft spotlight motion, reflections change, premium product showcase, smooth", "image": "item.png", "generate_audio": true}'
   # Cloth
   belt app run klingai/video-v4 --input '{"prompt": "fabric ripples in a light wind, natural cloth physics, soft motion", "image": "cloth.png"}'
   # Architecture
   belt app run alibaba/wan-2-7-i2v --input '{"prompt": "slow dolly forward through the door, small upward tilt, light through windows, dust in light beams", "first_frame": "hall.png"}'
   ```
5. Optional finish:
   ```bash
   belt app run falai/topaz-video-upscaler --input '{"video": "clip.mp4"}'
   belt app run infsh/mmaudio --input '{"video_input": "clip.mp4", "prompt": "soft nature ambience, far birds, light wind, water lapping"}'
   belt app run infsh/video-audio-merger --input '{"video_file": "clip-up.mp4", "audio_file": "ambience.flac"}'
   ```

### Longer video
Make several short clips from the same image, then stitch:
```bash
belt app run alibaba/wan-2-7-i2v --input '{"prompt": "slow pan left, soft water motion", "first_frame": "scene.png"}' --no-wait
belt app run alibaba/wan-2-7-i2v --input '{"prompt": "pan continues, clouds move, light changes", "first_frame": "scene.png"}' --no-wait
belt app run infsh/media-merger --input '{"media_files": [{"file": "clip1.mp4", "transition_type": "crossfade"}, {"file": "clip2.mp4"}]}'
```

### Cinemagraph
A still photo in which one element moves (for example, a waterfall in a frozen scene).
1. Make the still image with the moving element clearly defined.
2. Ask for motion in that element only.
3. Keep it 2-4 s so it loops cleanly.
```bash
belt app run alibaba/wan-2-7-i2v --input '{"prompt": "only the waterfall moves, all else stays fully still, water falls smoothly, rest of the scene frozen", "first_frame": "falls.png"}'
```

## Reference

### Apps
| App | App ID | Use | Motion |
|---|---|---|---|
| Wan 2.7 i2v | `alibaba/wan-2-7-i2v` | Realistic, natural motion, first+last frame | Photorealistic, subtle |
| WAN-I2V (Pruna) | `pruna/wan-i2v` | Low cost, fast, 480p/720p | Natural |
| Seedance 2.5 | `bytedance/seedance-2-5` | Up to 1080p, sync audio, all input types, `"draft": true` for fast previews | Versatile, high quality |
| Kling v4 | `klingai/video-v4` | Up to 1080p, first+last frame, up to 30 s | Cinematic, high quality |
| Fabric 1.0 | `falai/fabric-1-0` | Talking image from image + audio | Lipsync |
| Grok Imagine Video 1.5 | `xai/grok-imagine-video-1-5` | General, text-guided, with audio | Versatile |

### App by scene
| Scene | App |
|---|---|
| Landscape with water or clouds; portrait with subtle expression (keeps the face) | Wan 2.7 i2v |
| Product with fabric, flag, curtain (cloth motion) | Kling v4 |
| Portrait speaking to audio | Fabric 1.0 |
| Illustrated or stylized image; general animation | Seedance 2.5 |
| Quick test (fast 480p preview) | Seedance 2.5, `"draft": true` |

### Camera keywords
| Movement | Prompt | Effect |
|---|---|---|
| Push in | "slow dolly forward", "camera pushes in" | Focus, intimacy |
| Pull out | "camera pulls back", "slow zoom out" | Reveal, context |
| Pan | "camera pans slowly to the right" | Scan, follow |
| Tilt | "camera tilts upward" | Show height |
| Orbit | "camera orbits around the subject" | 3D view |
| Crane up | "camera rises upward" | Large reveal |
| Static | No camera prompt | Subject motion only |

### Subject motion keywords
| Type | Prompts |
|---|---|
| Nature | "water rippling", "clouds drifting", "leaves rustling in breeze" |
| Hair, clothing | "hair blowing gently in wind", "dress fabric flowing" |
| Atmosphere | "fog slowly rolling", "dust particles floating in light beams" |
| Character | "subtle breathing motion", "person slowly turns to camera" |
| Mechanical | "clock hands moving", "gears turning" |
| Liquid | "water pouring", "paint dripping", "coffee steam rising" |

Subtle vs strong:
- Bad: "person running and jumping over obstacles while the camera spins". Good: "person walks slowly forward, light breeze, camera tracks beside".
- Bad: "explosion with debris flying everywhere". Good: "candle flame flickers softly, warm light changes".
- Bad: "fast zoom into the eyes with dramatic camera shake". Good: "slow dolly toward the subject, small focus change".

### Duration
| Length | Quality | Use |
|---|---|---|
| 2-3 s | Highest | GIFs, loop backgrounds, cinemagraphs |
| 4-5 s | High | Social posts, product reveals |
| 6-8 s | Good | Short clips, transitions |
| 10+ s | Drops | Avoid; stitch shorter clips |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@p-video
npx skills add spirit-sh/superpowers@video-prompting-guide
npx skills add spirit-sh/superpowers@prompt-engineering
```

All apps: `belt app list`

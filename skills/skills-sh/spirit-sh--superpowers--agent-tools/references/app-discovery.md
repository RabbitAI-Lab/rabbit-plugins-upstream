# Discovering Apps

## Commands

| Task | Command |
|---|---|
| List apps (yours and the public store) | `belt app list` |
| Search | `belt app list --search "flux"` or `belt app search "flux"` |
| Detailed table (name, category, description, featured) | `belt app list -l` |
| Next page | `belt app list --page 2` |
| Filter by category | `belt app list --category image` |
| Featured only | `belt app list --featured` |
| Newest first | `belt app list --new` |
| Save list as JSON | `belt app list --save apps.json` |
| Full info with input/output schema | `belt app get falai/flux-dev-lora` |
| Same, as JSON | `belt app get falai/flux-dev-lora --json` |

Categories: `image`, `video`, `audio`, `text`, `other`.

Search examples: `belt app search "video generation"`, `belt app search "tts" -l`, `belt app search "image" --category image`.

## Common apps

- Image: `falai/flux-dev-lora` (FLUX.2 Dev, high quality), `falai/flux-2-klein-lora` (FLUX.2 Klein, fastest), `infsh/sdxl` (SDXL), `google/gemini-3-pro-image`, `xai/grok-imagine-image`.
- Video: `google/veo-3-1-fast`, `google/veo-3-1` (Veo 3), `bytedance/seedance-2-0`, `bytedance/seedance-2-0-fast`, `infsh/ltx-video-2` (with audio), `bytedance/omnihuman-1-5` (avatar).
- Audio: `infsh/dia-tts` (conversational TTS), `falai/kokoro-tts`, `infsh/fast-whisper-large-v3` (transcription), `infsh/diffrythm` (music).

## Documentation

https://inference.sh/docs/apps/browsing-grid, https://inference.sh/docs/apps/overview, https://inference.sh/docs/apps/running

# App discovery

## Commands

| Goal | Command |
|---|---|
| List your apps or browse the public store | `belt app list` |
| Search (flag form) | `belt app list --search "flux"` |
| Search (shortcut) | `belt app search "flux"` |
| Search with detail, or in one category | `belt app search "tts" -l`, `belt app search "image" --category image` |
| Next page | `belt app list --page 2` |
| Category filter | `belt app list --category <image\|video\|audio\|text\|other>` |
| Featured apps | `belt app list --featured` |
| Newest first | `belt app list --new` |
| Detail table (name, category, description, featured) | `belt app list -l` |
| Write the list to a file | `belt app list --save apps.json` |
| Full app info with input/output schema | `belt app get falai/flux-dev-lora` |
| Same, as JSON | `belt app get falai/flux-dev-lora --json` |

## Common apps

| Category | App | Note |
|---|---|---|
| Image | `falai/flux-dev-lora` | FLUX.2 Dev, high quality |
| Image | `falai/flux-2-klein-lora` | FLUX.2 Klein, fastest |
| Image | `infsh/sdxl` | Stable Diffusion XL |
| Image | `google/gemini-3-pro-image` | Gemini 3 Pro |
| Image | `xai/grok-imagine-image` | Grok image generation |
| Video | `google/veo-3-1-fast` | Veo 3.1 Fast |
| Video | `google/veo-3-1` | Veo 3 |
| Video | `bytedance/seedance-2-0` | Seedance 2.0 |
| Video | `bytedance/seedance-2-0-fast` | Seedance 2.0 Fast |
| Video | `infsh/ltx-video-2` | LTX Video 2, with audio |
| Video | `bytedance/omnihuman-1-5` | OmniHuman avatar |
| Audio | `infsh/dia-tts` | Conversational TTS |
| Audio | `falai/kokoro-tts` | Kokoro TTS |
| Audio | `infsh/fast-whisper-large-v3` | Fast transcription |
| Audio | `infsh/diffrythm` | Music generation |

## Docs

- [Browsing the grid](https://inference.sh/docs/apps/browsing-grid)
- [Apps overview](https://inference.sh/docs/apps/overview)
- [Running apps](https://inference.sh/docs/apps/running)

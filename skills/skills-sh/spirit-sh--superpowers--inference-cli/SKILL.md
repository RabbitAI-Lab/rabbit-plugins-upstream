---
name: inference-cli
description: "Calls hosted AI apps on inference.sh through the belt command line, so the agent needs no local GPU. Covers picture and clip generation, chat with large language models, web lookup, 3D asset creation and X/Twitter actions. Example apps: FLUX, Veo, Gemini, Grok, Claude, Seedance, OmniHuman, Tavily, Exa. Use for: generating an image or a video from a prompt, sending text to Claude or another LLM, searching the web, posting or liking on X, turning a prompt into a 3D model. Triggers: inference.sh, infsh, belt, ai model, run ai, serverless ai, ai api, flux, veo, claude api, image generation, video generation, tavily, exa search, twitter api, grok"
allowed-tools: Bash(belt *)
---

# belt: hosted AI apps on inference.sh

This skill tells the agent how to find, inspect and start [inference.sh](https://inference.sh) apps with `belt`.

Get the matching command-line skill too: `npx skills add belt-sh/cli`

## Prerequisites

| Need | How to get it |
|---|---|
| Binary | `curl -fsSL https://cli.inference.sh \| sh` |
| Session (browser available) | `belt login` |
| Session (script or agent) | `printf '%s' "$KEY" \| belt login --key-stdin` |
| Session (skip login) | Export `INFERENCE_API_KEY`. Every command reads it. Old belt builds fall back to deprecated `INFSH_API_KEY` instead. |

Headless machine (no TTY):

1. Execute `belt login`. Output is a link.
2. Open that link. The page shows the claim code to use.
3. Inside a 5-minute window, on this same host, execute `belt login -c <code>`.

### What the install script does

Picks the build matching operating system plus CPU, downloads it via `https://dist.inference.sh`, verifies a SHA-256 sum, adds it to PATH. When `cosign` exists ([setup](https://docs.sigstore.dev/cosign/system_config/installation/)), it validates the Sigstore signature too. Needs no root. Starts no daemon. Collects no telemetry.

Equivalent manual steps, without piping into `sh`:

```bash
os=$(uname -s | tr A-Z a-z)
arch=$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/')
base=https://dist.inference.sh/cli
curl -LO "$base/checksums.txt"
asset=$(curl -fsSL "$base/manifest.json" | grep -Eo '"url":"[^"]+"' | grep "$os-$arch" | head -n 1 | cut -f4 -d'"')
curl -LO "$asset"
sha256sum --ignore-missing -c checksums.txt
tar xzf inferencesh-cli-*.tar.gz && mv inferencesh-cli-* "$HOME/.local/bin/inferencesh"
```

## Constraints

1. Prefer stdin or `INFERENCE_API_KEY` for the key. A key typed as an argument lands in shell history.
2. `-i` / `--input` takes inline JSON or a JSON file name.
3. A field that expects a URL also accepts a disk path. belt uploads that file first.

## Steps

1. Look up candidates: `belt app search "upscale"`. Browse everything: `belt app list`. Narrow by kind: `belt app list -c video`.
2. Print its schema via `belt app get falai/topaz-image-upscaler`.
3. Generate a starter file, then edit it: `belt app sample falai/topaz-image-upscaler -o up.json`.
4. Start the job: `belt app run falai/topaz-image-upscaler -i up.json`.
5. If a job is slow, append `--no-wait`. Then call `belt task get <task-id>` until it ends.

Short flags in these steps: `-c` = `--category`, `-o` = `--save`, `-i` = `--input`.

## Worked inputs

Pattern: `belt app run <app-id> --input '<json>'`

| Job | App id | JSON |
|---|---|---|
| Picture | falai/flux-dev-lora | `{"prompt": "lighthouse on a cliff at dusk"}` |
| Clip | google/veo-3-1-fast | `{"prompt": "slow pan across a rainy street"}` |
| LLM | anthropic/claude-sonnet-5-5 | `{"text": "Summarize inflation causes in 3 bullets"}` |
| Web lookup | tavily/search-assistant | `{"query": "rust 2026 edition date"}` |
| 3D | infsh/rodin-3d-generator | `{"prompt": "low-poly red fox"}` |
| Upscale a disk file | falai/topaz-image-upscaler | `{"image": "./scans/receipt.png", "upscale_factor": 2}` |
| Animate a still | alibaba/wan-2-7-i2v | `{"first_frame": "/data/still.jpg", "prompt": "leaves sway"}` |
| Talking face | bytedance/omnihuman-1-5 | `{"audio": "./voice/intro.wav", "image": "./faces/host.png"}` |
| Post with media | x/post-create | `{"text": "Release notes live", "media": ["./charts/q3.png"]}` |

## Catalog

Families on the platform, with sample members:

- Pictures: Topaz Upscaler; Reve; Seedream 5.5; Grok Imagine; Nano Banana 2.1; FLUX.
- Clips: MMAudio; Fabric; OmniHuman; Wan 2.7; Seedance 2.5; Veo 3.1.
- Language models: GLM-5.3; Kimi K3; GPT-6.1 Sol; Gemini 4 Argon; Claude Opus, Sonnet and Haiku 5.5.
- Web lookup: Exa Extract; Exa Answer; Exa Search; Tavily Extract; Tavily Search.
- Three-dimensional assets: Rodin generator.
- X (Twitter): post-retweet; post-like; user-follow; dm-send; post-create.
- Helpers: extracting audio; stitching images; captioning video; merging media.

Local notes: `references/authentication.md`, `references/app-discovery.md`, `references/running-apps.md`, `references/cli-reference.md`.

Online docs (prefix `https://inference.sh/`): `blog/skills/skills-overview`, `docs/getting-started/introduction`, `docs/getting-started/what-is-inference`, `docs/apps/overview`, `docs/extend/cli-setup`, `blog/concepts/workflows-vs-agents`, `blog/agent-runtime/why-runtimes-matter`.

## Failures

| Symptom | Cause | Action |
|---|---|---|
| Login prints a link instead of prompting | No TTY. | Use the headless steps. |
| `-c <code>` is refused | Over 5 minutes old, or issued for another host. | Repeat `belt login` here. |
| The run returns before any output | `--no-wait` was given. | Poll `belt task get <task-id>`. |

## See also

Install with `npx skills add spirit-sh/superpowers@<name>`, where `<name>` is one of: twitter-automation, web-search, llm-models, ai-avatar-video, google-veo, ai-video-generation, background-removal, image-upscaling, flux-image, ai-image-generation.

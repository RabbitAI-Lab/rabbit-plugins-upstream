---
name: infsh-cli
description: "Run cloud AI apps with the inference.sh belt CLI: image, video, LLM, search, 3D and Twitter automation. Apps include FLUX, Veo, Gemini, Grok, Claude, Seedance, OmniHuman, Tavily, Exa and more. Use for: running AI apps, image generation, video generation, LLM calls, web search, Twitter automation. Triggers: inference.sh, infsh, ai model, run ai, serverless ai, ai api, flux, veo, claude api, image generation, video generation, tavily, exa search, twitter api, grok"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# [inference.sh](https://inference.sh)

Run AI apps in the inference.sh cloud from the belt CLI. No local GPU needed.

## Requirements

1. Install and log in:
   ```bash
   curl -fsSL https://cli.inference.sh | sh
   belt login
   ```
2. In agents or non-interactive shells, run `printf %s "$KEY" | belt login --key-stdin`, or set `INFERENCE_API_KEY` (read on each command, no login needed; older belt versions read the deprecated `INFSH_API_KEY`).
3. If there is no TTY, `belt login` prints a URL. The browser then shows a claim code. Within 5 minutes, run `belt login --code <code>` on the same machine.

### Installer
The [install script](https://cli.inference.sh) gets the binary for your OS and architecture from `dist.inference.sh`, checks its SHA-256 checksum and puts it in PATH. No elevated permissions, background processes or telemetry. If [cosign](https://docs.sigstore.dev/cosign/system_config/installation/) is installed, it also checks the Sigstore signature.

Manual install (no pipe to sh):
```bash
curl -LO https://dist.inference.sh/cli/checksums.txt
curl -LO $(curl -fsSL https://dist.inference.sh/cli/manifest.json | grep -o '"url":"[^"]*"' | grep $(uname -s | tr A-Z a-z)-$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/') | head -1 | cut -d'"' -f4)
sha256sum -c checksums.txt --ignore-missing
tar -xzf inferencesh-cli-*.tar.gz
mv inferencesh-cli-* ~/.local/bin/inferencesh
```

## Procedure

1. Find an app: `belt app search "flux"`, `belt app list`, or `belt app list --category image`.
2. Read its schema: `belt app get google/veo-3-1-fast`.
3. Write a sample input: `belt app sample google/veo-3-1-fast --save input.json`.
4. Run it: `belt app run google/veo-3-1-fast --input input.json`.
5. For long jobs, add `--no-wait`, then run `belt task get <task-id>`.

Examples:
```bash
belt app run falai/flux-dev-lora --input '{"prompt": "an astronaut cat"}'
belt app run google/veo-3-1-fast --input '{"prompt": "drone shot above mountains"}'
belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Explain quantum computing"}'
belt app run tavily/search-assistant --input '{"query": "latest AI news"}'
belt app run infsh/rodin-3d-generator --input '{"prompt": "a wooden chair"}'
```

### Local files
A URL field also takes a local path. The CLI uploads the file.
```bash
belt app run falai/topaz-image-upscaler --input '{"image": "/path/to/photo.jpg", "upscale_factor": 2}'
belt app run alibaba/wan-2-7-i2v --input '{"first_frame": "./my-image.png", "prompt": "make it move"}'
belt app run bytedance/omnihuman-1-5 --input '{"audio": "/path/to/speech.mp3", "image": "/path/to/face.jpg"}'
belt app run x/post-create --input '{"text": "Check this out!", "media": ["./screenshot.png"]}'
```

## Reference

| Category | Examples |
|---|---|
| Image | FLUX, Nano Banana 2.1, Grok Imagine, Seedream 5.5, Reve, Topaz Upscaler |
| Video | Veo 3.1, Seedance 2.5, Wan 2.7, OmniHuman, Fabric, MMAudio |
| LLM | Claude Opus/Sonnet/Haiku 5.5, Gemini 4 Argon, GPT-6.1 Sol, Kimi K3, GLM-5.3 |
| Search | Tavily Search, Tavily Extract, Exa Search, Exa Answer, Exa Extract |
| 3D | Rodin 3D Generator |
| Twitter/X | post-create, dm-send, user-follow, post-like, post-retweet |
| Utilities | Media merger, video captions, image stitching, audio extraction |

Reference files: [authentication](references/authentication.md), [app discovery](references/app-discovery.md), [running apps](references/running-apps.md), [CLI reference](references/cli-reference.md).

Docs: [Skills overview](https://inference.sh/blog/skills/skills-overview), [Getting started](https://inference.sh/docs/getting-started/introduction), [What is inference.sh](https://inference.sh/docs/getting-started/what-is-inference), [Apps overview](https://inference.sh/docs/apps/overview), [CLI setup](https://inference.sh/docs/extend/cli-setup), [Workflows vs agents](https://inference.sh/blog/concepts/workflows-vs-agents), [Agent runtimes](https://inference.sh/blog/agent-runtime/why-runtimes-matter).

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@llm-models
npx skills add spirit-sh/superpowers@web-search
npx skills add spirit-sh/superpowers@ai-avatar-video
npx skills add spirit-sh/superpowers@twitter-automation
npx skills add spirit-sh/superpowers@flux-image
npx skills add spirit-sh/superpowers@google-veo
npx skills add spirit-sh/superpowers@image-upscaling
npx skills add spirit-sh/superpowers@background-removal
```

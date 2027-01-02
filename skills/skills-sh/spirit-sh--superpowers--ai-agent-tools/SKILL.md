---
name: ai-agent-tools
description: "Run AI apps in the cloud with the inference.sh belt CLI: image generation, video creation, LLMs, web search, 3D, Twitter automation. Models: FLUX, Veo, Gemini, Grok, Claude, Seedance, OmniHuman, Tavily, Exa. Use for: running AI apps, generating images or videos, calling LLMs, web search, automating Twitter. Triggers: inference.sh, infsh, ai model, run ai, serverless ai, ai api, flux, veo, claude api, image generation, video generation, tavily, exa search, twitter api, grok"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# [inference.sh](https://inference.sh)

Run cloud AI apps from the belt CLI. A local GPU is not necessary.

![[inference.sh](https://inference.sh)](https://cloud.inference.sh/app/files/u/4mg21r6ta37mpaz6ktzwtt8krr/01kgjw8atdxgkrsr8a2t5peq7b.jpeg)

## Requirements

1. Install and log in:
   ```bash
   curl -fsSL https://cli.inference.sh | sh
   belt login
   ```
2. Agents and non-TTY shells: run `printf %s "$KEY" | belt login --key-stdin`, or set `INFERENCE_API_KEY` (read on each command, no login). Older belt versions read `INFSH_API_KEY` (deprecated).
3. Without a TTY, `belt login` prints a URL and the browser shows a claim code. Run `belt login --code <code>` on the same machine within 5 min.

The [install script](https://cli.inference.sh) gets the binary for the OS and architecture from `dist.inference.sh`, checks its SHA-256 and puts it in PATH. No root, no background process, no telemetry. If [cosign](https://docs.sigstore.dev/cosign/system_config/installation/) is installed, it also checks the Sigstore signature.

Manual install, without a pipe to sh:
```bash
curl -LO https://dist.inference.sh/cli/checksums.txt
curl -LO $(curl -fsSL https://dist.inference.sh/cli/manifest.json | grep -o '"url":"[^"]*"' | grep $(uname -s | tr A-Z a-z)-$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/') | head -1 | cut -d'"' -f4)
sha256sum -c checksums.txt --ignore-missing
tar -xzf inferencesh-cli-*.tar.gz
mv inferencesh-cli-* ~/.local/bin/inferencesh
```

## Procedure

1. Find the app: `belt app search "flux"`, `belt app list`, or `belt app list --category image`.
2. Read its schema: `belt app get google/veo-3-1-fast`.
3. Make an input file: `belt app sample google/veo-3-1-fast --save input.json`.
4. Run: `belt app run google/veo-3-1-fast --input input.json`.
5. For long jobs, add `--no-wait` (`belt app run <app> --input input.json --no-wait`). Then poll with `belt task get <task-id>`.

Examples:
```bash
belt app run falai/flux-dev-lora --input '{"prompt": "a cat astronaut"}'
belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Explain quantum computing"}'
belt app run tavily/search-assistant --input '{"query": "latest AI news"}'
belt app run x/post-create --input '{"text": "Hello from AI!"}'
belt app run infsh/rodin-3d-generator --input '{"prompt": "a wooden chair"}'
```

### Local files
A field that takes a URL also takes a local path. The CLI uploads it.
```bash
belt app run falai/topaz-image-upscaler --input '{"image": "/path/to/photo.jpg", "upscale_factor": 2}'
belt app run alibaba/wan-2-7-i2v --input '{"first_frame": "./my-image.png", "prompt": "make it move"}'
belt app run bytedance/omnihuman-1-5 --input '{"audio": "/path/to/speech.mp3", "image": "/path/to/face.jpg"}'
belt app run x/post-create --input '{"text": "Check this out!", "media": ["./screenshot.png"]}'
```

## Reference

### App categories
- Image: FLUX, Nano Banana 2.1, Grok Imagine, Seedream 5.5, Reve, Topaz Upscaler
- Video: Veo 3.1, Seedance 2.5, Wan 2.7, OmniHuman, Fabric, MMAudio
- LLMs: Claude Opus/Sonnet/Haiku 5.5, Gemini 4 Argon, GPT-6.1 Sol, Kimi K3, GLM-5.3
- Search: Tavily Search, Tavily Extract, Exa Search, Exa Answer, Exa Extract
- 3D: Rodin 3D Generator
- Twitter/X: post-create, dm-send, user-follow, post-like, post-retweet
- Utilities: media merger, video captions, image stitching, audio extraction

Reference files: [authentication](references/authentication.md), [app discovery](references/app-discovery.md), [running apps](references/running-apps.md), [CLI reference](references/cli-reference.md).

Docs: https://inference.sh/blog/skills/skills-overview, https://inference.sh/docs/getting-started/introduction, https://inference.sh/docs/getting-started/what-is-inference, https://inference.sh/docs/apps/overview, https://inference.sh/docs/extend/cli-setup, https://inference.sh/blog/concepts/workflows-vs-agents, https://inference.sh/blog/agent-runtime/why-runtimes-matter

## Related skills

Install with `npx skills add spirit-sh/superpowers@<name>`:

| Name | Covers |
|---|---|
| ai-image-generation | FLUX, Gemini, Grok, Seedream |
| ai-video-generation | Veo, Seedance, Wan, OmniHuman |
| llm-models | Claude, Gemini, GPT, Kimi, GLM |
| web-search | Tavily, Exa |
| ai-avatar-video | OmniHuman, Fabric, PixVerse |
| twitter-automation, flux-image, google-veo, image-upscaling, background-removal | Single topics |

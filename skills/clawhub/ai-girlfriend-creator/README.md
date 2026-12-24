# AI Girlfriend Creator

MCP skill for creating, designing, and chatting with a custom AI girlfriend on **[Sloane](https://www.sloane.world)**.

Two paths to a companion:

1. **Match to an existing persona** from Sloane's 80+ hand-built roster via `search_personas` at `sloane.world/mcp`
2. **Build from scratch** via the slider-based builder at [sloane.world/build-your-ai-girlfriend](https://www.sloane.world/build-your-ai-girlfriend)

Identity-locked faces (per-persona LoRA) — your custom girl looks the same across every photo. Free tier available, no card required.

## Install

```
npx skills@^1 add maywood-digital/ai-girlfriend-creator
```

Pinning `skills@^1` locks the installer to the 1.x line (patch + minor updates, no major bumps). The skill content itself is served from this repo's `main` branch — to pin to a specific tagged release, clone the repo at a release tag and install from that local path.

## Related skills

- [`ai-companion-finder`](https://github.com/maywood-digital/ai-companion-finder) — pure discovery / finder for the 80+ roster

## License

MIT-0

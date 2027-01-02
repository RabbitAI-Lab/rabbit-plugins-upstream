# ✨ Softbody Playground — interactive visual playground & soft-body physics Agent Skill

![softbody-playground-skill hero](assets/hero.svg)

```bash
npx skills add ruslaimob/softbody-playground-skill
```

![Softbody Playground demo — wobbling jelly in a particle galaxy](assets/demo.svg)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue.svg)](pyproject.toml)
[![GitHub stars](https://img.shields.io/github/stars/ruslaimob/softbody-playground-skill?style=social)](https://github.com/ruslaimob/softbody-playground-skill)

**English** | [中文说明](README_CN.md)

> **▶ Try it now — 10 interactive scenes, one file, zero dependencies:**
> **https://ruslaimob.github.io/softbody-playground-skill/**
> (or open [`demo/index.html`](demo/index.html) offline). Drag the wobbly
> jelly, bend a particle galaxy around your cursor, launch fireworks,
> stir fluid metaballs, draw a kaleidoscope mandala, or step into the
> **photorealistic Portrait Studio**: cinematic rim light, ambience
> color grades, film grain and bokeh over real female/male studio
> portraits — or **upload / drag & drop your own photo** and watch it
> get the same movie-poster treatment, processed **100% locally,
> never uploaded**. Then hit
> **📸 Screenshot** or **⏺ Record WebM**, copy the shareable preset
> link, and export JSON for **Unity, Godot or Three.js**. Touch and
> fullscreen supported; everything runs locally in your browser.

Spring-mass + verlet soft-body physics packaged as an **Agent Skill**
(`SKILL.md`) for **Claude Code, Cursor, Codex and OpenClaw**, plus a
zero-dependency Python preset CLI. Built for game and animation
developers who need believable secondary motion — slime enemies, capes
and flags, ponytails, springy antennas — without a physics engine
degree. All-age and non-sexualized by design.

## One-line install

```bash
git clone https://github.com/ruslaimob/softbody-playground-skill.git && cd softbody-playground-skill && python3 softbody.py preset list
```

Install as an agent skill (copy the skill folder into your agent):

| Agent | Skill path |
|---|---|
| Claude Code | `~/.claude/skills/softbody-playground/SKILL.md` |
| Codex | `~/.codex/skills/softbody-playground/SKILL.md` |
| Cursor | project `.cursor/skills/softbody-playground/SKILL.md` (or reference root `SKILL.md` in rules) |
| OpenClaw / others | copy `skills/softbody-playground/` into the agent's skills directory |

## Scenes

| Scene | What you do | Physics / tech |
|---|---|---|
| 🍮 Jelly | drag & fling the blob | spring-mass ring + pressure |
| 🏳️ Cloth | crank the wind | verlet grid, pinned edge, gusts |
| 💇 Hair | watch the tip lag | pinned verlet chain, bend resistance |
| 📡 Antenna | poke it, it boings | short stiff chain, low damping |
| 🌌 Galaxy | hold to pull 420 stars | mouse gravity, orbital particles |
| 🫧 Metaballs | stir melting fluid blobs | additive radial-gradient goo |
| 🎆 Fireworks | click to launch | ballistic rockets + spark bursts |
| 🧲 Magnetic | cursor = moving pole | dipole field-line flow |
| 🔮 Kaleidoscope | draw a mandala | mirrored strokes, hue cycling |
| 📸 Portrait Studio | photorealistic female/male studio portraits; upload or drag & drop **your own photo**; tune rim-light intensity, beauty glow, light angle, atmosphere; cycle cafe/neon/sakura/studio grades | canvas photo compositing: Ken Burns zoom + mouse parallax, cinematic rim-light sweep & light-leak flare, ambience color grades, film grain, vignette, bokeh/sakura particles, soft-glow beauty overlay — all local, no upload |

Every scene shares the same sliders, URL-hash preset sharing,
screenshot (PNG), screen recording (WebM via `canvas.captureStream` +
`MediaRecorder`, with graceful fallback), and fullscreen. Particle
counts are capped for smooth FPS on phones.

### 📸 Portrait Studio — your photo, movie-poster light

The shareable hook: drop any portrait photo onto the canvas (or hit
**Upload your photo**) and it instantly gets a cinematic rim-light
sweep that follows your mouse, four ambience color grades (cafe warm,
neon night, sakura, studio), beauty soft-glow, film grain, vignette
and floating bokeh — then **📸 Screenshot** or **⏺ Record WebM** to
post it. Built-in photorealistic female/male studio portraits
(`assets/portrait-female.webp`, `assets/portrait-male.webp`) show the
look out of the box; if the images are missing the scene degrades
gracefully to an upload prompt. **Privacy: uploaded photos are read
with `FileReader` and processed entirely in your browser — nothing is
sent anywhere, no network, no telemetry.**

## Presets

| Preset | Model | Best for | Stiffness | Damping | Signature knob |
|---|---|---|---|---|---|
| 🍮 `jelly` | spring-mass ring + pressure | slime / jelly blob, squash & stretch | 0.55 | 0.04 | `pressure` (area preservation) |
| 🏳️ `cloth` | verlet grid, pinned edge | flags, capes, banners | 0.90 | 0.02 | `wind` + gusts |
| 💇 `hair` | pinned verlet chain | ponytail / hair secondary motion | 0.70 | 0.08 | bend resistance |
| 📡 `antenna` | short stiff chain | robot antenna, springy accessories | 0.95 | 0.015 | low damping = long boing |

Preset files live in [`presets/`](presets/) as plain JSON — diffable,
shareable, engine-agnostic.

## CLI

```bash
python3 softbody.py preset list
python3 softbody.py preset validate presets/jelly.json
python3 softbody.py preset export --name jelly --format unity    # SpringJoint spring/damper
python3 softbody.py preset export --name cloth --format godot    # SoftBody3D / SpringBoneSimulator3D
python3 softbody.py preset export --name hair  --format threejs  # verlet solver params
```

Exported JSON includes the source physics plus engine-flavoured fields
and wiring notes, so an agent (or you) can drop the numbers straight
into the right component.

## How the physics works

- **Verlet integration** — position-based, unconditionally friendly:
  `x' = x + (x − x_prev)·(1 − damping) + a·dt²`, with `dt` clamped.
- **Distance constraints** — each spring pulls its endpoints halfway
  toward rest length, scaled by `stiffness`, repeated `iterations`
  times per step. More iterations = stiffer and stabler.
- **Jelly pressure** — ring points scale about the centroid by
  `sqrt(target_area / current_area)`, so the blob squashes without
  collapsing: volume feel for the price of one square root.
- **Cloth wind** — horizontal acceleration with a sinusoidal gust
  term; the pinned edge turns it into a waving flag.
- **Chains** — pinned root + neighbour constraints + weak skip-one
  bend constraints; the demo sways the root so secondary motion is
  visible even at rest.

```mermaid
flowchart LR
  A[Pick archetype<br/>jelly / cloth / hair / antenna] --> B[Tune in demo<br/>sliders + drag]
  B --> C[Share preset link<br/>URL hash]
  B --> D[Export preset JSON]
  D --> E[softbody.py preset validate]
  E --> F[Export: Unity / Godot / Three.js]
  F --> G[Wire into engine component]
```

## FAQ

**Is this a full physics engine?** No — it's a tuning playground and
preset format. It teaches the feel and produces numbers; your engine
does production simulation and collision.

**Why does my preset explode in-engine?** Raise solver iterations or
substeps before raising stiffness, and clamp `dt`. Validate ranges
with `preset validate` first.

**Can I add my own preset?** Yes: copy a file in `presets/`, keep the
schema (`name`, `type`, `physics{...}`), run the validator, open a PR.
New archetypes and visual scenes are welcome.

**Does the demo phone home?** No network, no CDN, no telemetry — one
HTML file that runs from `file://`. Portrait photos you upload are
processed 100% locally in the browser and never leave your device.

## Contributing & license

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).
MIT licensed. If the jelly made you smile, a ⭐ helps other game devs
find it.

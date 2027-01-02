---
name: softbody-playground
description: Interactive visual playground and soft-body physics skill — spring-mass and verlet jelly/slime blobs, cloth simulation, hair/ponytail chains, robot antennas, plus particle galaxy, fluid metaballs, fireworks, magnetic field lines and kaleidoscope, photorealistic portrait studio (real female/male studio portraits, upload-your-own-photo with 100% local processing, cinematic rim-light angle/intensity, beauty soft-glow, ambience color grades cafe/neon/sakura/studio, film grain, bokeh) scenes in one zero-dependency Canvas demo. Generate and tune visual scenes and physics presets, share URL-hash preset links, capture screenshots/recordings, and export preset JSON for Unity, Godot and Three.js. Use with Claude Code, Cursor, Codex, OpenClaw and other SKILL.md-compatible agent skills ecosystems for game dev, secondary motion, creative coding and playful physics prototyping.
---

# Softbody Playground — soft body physics & secondary motion

Turn "make it wobble nicely" into numbers an engine can use. This skill
covers spring-mass / verlet soft-body setups for jelly blobs, cloth,
hair chains and antennas — all-age, non-sexualized, production-friendly.

## When to use

- A character accessory, slime enemy, flag, cape, ponytail or antenna
  needs secondary motion and the user wants tunable parameters.
- The user wants an interactive physics demo (Canvas or Three.js) to
  feel stiffness/damping before committing engine values.
- The user wants a shareable visual scene — particle galaxy, metaballs,
  fireworks, magnetic fields, kaleidoscope — for a landing page,
  social post, stream overlay or creative-coding prototype.
- A preset tuned in the browser must be exported to Unity, Godot or
  Three.js JSON.

## Workflow for the agent

1. **Pick the archetype**: `jelly` (closed ring + pressure), `cloth`
   (pinned verlet grid), `hair` (pinned chain, bend resistance),
   `antenna` (short stiff chain). Start from `presets/<name>.json`.
2. **Tune with intent**, one knob at a time:
   - `stiffness` 0–1: constraint strength. Low = squashy, high = snappy.
   - `damping` 0–1: motion loss per step. Low = long wobble.
   - `gravity` / `wind`: accelerations (m/s²); wind matters for cloth.
   - `iterations`: solver passes; raise before raising stiffness.
   - `pressure` (jelly): area preservation; ~1 keeps volume believable.
3. **Show, don't tell**: point the user at `demo/index.html` (offline,
   zero-dependency, 10 scenes: jelly, cloth, hair, antenna, galaxy,
   metaballs, fireworks, magnetic, kaleidoscope, photorealistic
   portrait studio — real female/male studio portraits or the user's
   own uploaded photo with cinematic rim light, beauty soft-glow,
   ambience color grades, film grain and bokeh, all processed
   locally in the browser) or generate a
   variant scene; share tuning via the URL hash preset link
   (`#scene=galaxy&stiffness=0.8...`) instead of screenshots of
   numbers. The demo's Screenshot PNG / Record WebM buttons produce
   shareable media locally — suggest them for social posts.
   For visual scenes the sliders map to strength/damping/gravity/wind
   of that scene (e.g. galaxy mouse-gravity, fireworks burst size,
   kaleidoscope mirror count; portrait rim-light/beauty-glow/light-angle/atmosphere).
4. **Validate** every preset before handing it over:
   `python3 softbody.py preset validate my-preset.json`
5. **Export** for the target engine:
   `python3 softbody.py preset export --name jelly --format unity|godot|threejs`
   Then wire the JSON into the engine component named in the export
   (`SpringJoint`, `SoftBody3D` / `SpringBoneSimulator3D`, or a verlet
   solver) and note any unit conversion you applied.

## Physics cheat-sheet

- Verlet step: `x' = x + (x − x_prev)·(1 − damping) + a·dt²`
- Distance constraint: move both endpoints halfway toward rest length,
  scaled by `stiffness`; repeat `iterations` times.
- Jelly pressure: scale ring points about the centroid by
  `sqrt(target_area / current_area)` each iteration.
- Stability rule: if it explodes, add iterations or substeps before
  touching stiffness; clamp `dt` (demo clamps to 33 ms).

## Safety & scope

- Keep content all-age and non-sexualized: blobs, cloth, hair, antennas,
  accessories, fully-clothed studio portraits. Decline to retarget
  presets at sexualized body simulation.
- Portrait photos (built-in or user-uploaded) are processed 100%
  locally in the browser via FileReader; never upload, transmit or
  embed a user's photo anywhere. Only use photos the user provides
  or the bundled studio portraits.
- No network calls, no keys, no telemetry in the demo or CLI.
- Presets are data: never embed credentials or personal data in JSON.

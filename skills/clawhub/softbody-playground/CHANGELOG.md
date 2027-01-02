# Changelog

## Unreleased
- Portrait Studio reworked to photorealistic: real female/male studio
  portraits (`assets/portrait-female.webp`, `assets/portrait-male.webp`,
  uploaded separately) with cinematic rim-light sweep following the
  mouse, ambience color grades (cafe/neon/sakura/studio), beauty
  soft-glow, film grain, vignette, bokeh/sakura particles, Ken Burns
  zoom + parallax, light-leak flare on Poke. New shareable hook:
  upload / drag & drop your own photo — processed 100% locally via
  FileReader, never uploaded. Graceful fallback if portrait images
  are missing. Anime character drawing removed.
- Portrait Studio scene (10th): original fully-clothed female/male
  stylized characters with verlet hair sway, blink/breathing, rim-light
  angle/intensity, 4 outfit palettes, makeup/contour intensity and
  4 ambience backgrounds (cafe/neon/sakura/studio).
- Demo upgraded to a 9-scene interactive visual playground: jelly,
  cloth, hair, antenna + particle galaxy (mouse gravity), fluid
  metaballs, fireworks (click to launch), magnetic field flow,
  kaleidoscope drawing. Dark neon UI, touch support, particle caps.
- Screenshot PNG and Record WebM (canvas.captureStream +
  MediaRecorder, graceful fallback) buttons, fullscreen, scene-aware
  URL-hash sharing.
- `assets/demo.gif` (640x400 loop) + `assets/preview.png`, generated
  reproducibly by `scripts/make_assets.py`; README first screen now
  embeds the GIF.

## 0.1.0 — 2026-12-31
- Initial release: interactive Canvas demo (jelly, cloth, hair, antenna),
  shareable URL-hash presets, preset JSON export.
- Zero-dependency Python CLI: `preset list / validate / export`
  (Unity, Godot, Three.js).
- Agent Skill (`SKILL.md`) for Claude Code, Cursor, Codex, OpenClaw.
- Bilingual README (EN / 中文), CI test matrix, issue/PR templates.

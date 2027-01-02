# AI Shorts Pipeline — Detailed Architecture Guide (TypeScript / Content-Addressed AI Shorts DAG, Sidechain Ducking & FFmpeg Assembly)

## 1. Voiceover-First Timing Truth & Content-Addressed Stage Caching

- Treat measured TTS audio duration per beat (probed via `ffprobe`) as the single source of timeline truth; trim or loop B-roll segments to match exact spoken durations so narration never clips or drifts.
- Hash each stage's canonical inputs (beat text, voice preset, visual prompt, seed, render profile) with SHA-256 into deterministic cache keys so caption or music tweaks never re-bill upstream generation APIs.
- Validate every beat asset exists, is non-empty, and matches positive finite duration before invoking the final FFmpeg assembly graph.
- Persist an immutable `timeline.manifest.json` per job capturing exact beat start/end timestamps, asset SHA-256 digests, and provider latency metrics for post-mortem debugging.
- Bound every external API and FFmpeg child process with `AbortSignal.timeout(...)` so hung workers terminate cleanly and release queue slots.

## 2. Audio Sidechain Ducking, Single-Pass Burn-In & Atomic Publication

- Mix narration and background bed in a single FFmpeg filtergraph using `sidechaincompress` (ducking music 8-12 dB whenever voiceover is active) followed by `loudnorm` so speech remains intelligible on phone speakers.
- Concatenate normalized 1080x1920 30 fps beat segments, apply `.ass` subtitle burn-in, and write into a `.tmp.mp4` file before atomic rename to the final deliverable path.
- Pass all file paths as explicit argument-array items to `execFile` (never shell-interpolated strings) to eliminate command-injection and whitespace-quoting bugs.
- Normalize every B-roll clip to identical `fps=30`, `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920`, and `setsar=1` before `concat=n=N:v=1:a=0` so heterogeneous AI video clips never fail concat negotiation.
- Separate render assembly from social-platform upload workers via an idempotent publish outbox so upload retries never trigger duplicate video renders.

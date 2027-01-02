---
name: cinematic-camera-prompts
description: "Production cinematography prompt engineering for generative video models using declarative YAML shot lists, single-axis camera grammar, physical lens/shutter optics, motivated lighting, and cross-cut continuity bibles. Includes bundled read-only workspace baseline inspector (`node .agents/skills/cinematic-camera-prompts/scripts/check-cinematic-camera-prompts.mjs --json`)."
license: MIT
metadata:
  category: "Video Prompt Engineering"
  version: "2.4.1"
---

# Cinematic Camera Prompts

Production cinematography prompt engineering for generative video models using declarative YAML shot lists, single-axis camera grammar, physical lens/shutter optics, motivated lighting, and cross-cut continuity bibles.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add Polygonouresurrect/flux-comfyui-video-prompts@cinematic-camera-prompts -y && node .agents/skills/cinematic-camera-prompts/scripts/check-cinematic-camera-prompts.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/cinematic-camera-prompts/scripts/check-cinematic-camera-prompts.mjs --json` (or `node .cursor/skills/cinematic-camera-prompts/scripts/check-cinematic-camera-prompts.mjs --json` / `node .claude/skills/cinematic-camera-prompts/scripts/check-cinematic-camera-prompts.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/cinematic-camera-prompts/scripts/check-cinematic-camera-prompts.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring consistent multi-shot video prompts for Wan2.1, CogVideoX, Kling, Runway, or Veo generation pipelines
- Translating director camera language (dolly-in, truck, whip-pan, crane-up, rack focus) into physically clear motion prompts
- Preventing character wardrobe, lighting, and location drift across adjacent shots via a shared `continuity_bible`
- Suppressing morphing, impossible camera spins, and synthetic gloss through structured lens and shutter specifications

## Architecture & Implementation Rules

### 1. Single-Axis Camera Grammar & Physical Optical Grounding
- Constrain every 4-to-6 second generative video shot to one primary camera axis (`dolly_in`, `truck_left`, `tilt_up`, `orbit_15deg`, or `locked_tripod`) with an explicit velocity adverb (`slow_steady`, `measured`); chaining three compound moves causes spatial warping.
- Anchor image geometry with concrete optical descriptors—`focal_length_mm` (24mm wide environmental, 50mm natural, 85mm shallow portrait), `aperture_t_stop`, and `shutter_angle_deg: 180`—instead of empty buzzwords like `8k photorealistic masterpiece`.
- Describe foreground, midground, and background parallax layers explicitly so lateral truck and dolly moves produce convincing 3D depth separation.

### 2. Cross-Shot Continuity Bibles & Negative Artifact Discipline
- Factor character appearance, wardrobe wear, color palette, and environment props into a shared `continuity_bible` block injected verbatim into every shot prompt to preserve identity across editorial cuts.
- Pair each shot with explicit `duration_sec`, `aspect_ratio`, `transition_out`, and `negative_tokens` targeting model-specific failure modes (camera shake when tripod-locked, extra limbs, morphing text).
- Compile declarative YAML shot lists deterministically into target model prompt strings so director revisions diff cleanly in Git and re-render only edited shots.

### 3. Reference Pattern (`prompts/shots/noir_alley_shotlist.yaml`)

```yaml
schema_version: "1.0"
sequence_id: "seq_04_rain_alley"
aspect_ratio: "16:9"
fps: 24

continuity_bible:
  protagonist: "East Asian woman in her late thirties, wet dark bob haircut, charcoal wool trench coat with frayed cuff, brass umbrella handle"
  location: "Narrow rain-slick brick service alley at night, steaming steel exhaust vents, puddles reflecting warm sodium-vapor wall sconces"
  color_grade: "Cool cyan shadows, warm 2800K tungsten practical highlights, subtle 35mm fine film grain"
  lighting_motivation: "Backlit mist from high alley sodium lamp plus low cyan neon reflection on wet cobblestones"

negative_tokens:
  - "unmotivated camera roll"
  - "morphing coat buttons"
  - "warped facial geometry"
  - "plastic skin sheen"
  - "floating raindrops"
  - "readable gibberish signage"

shots:
  - shot_id: "S04_010"
    duration_sec: 5
    framing: "wide_establishing"
    focal_length_mm: 28
    aperture_t_stop: "T2.8"
    shutter_angle_deg: 180
    camera_movement:
      axis: "dolly_in"
      speed: "slow_steady"
      rig: "track_dolly"
    depth_layers:
      foreground: "Rain-beaded iron fire escape railing on frame left creating parallax"
      midground: "Protagonist pauses under sodium lamp, folding her dark umbrella"
      background: "Steam billowing across brick archway toward distant blurred traffic"
    action_prompt: "Rain falls steadily through amber backlight as the protagonist steps into the alley pool of light and shakes water from her trench coat sleeve."
    transition_out: "hard_cut"

  - shot_id: "S04_020"
    duration_sec: 4
    framing: "medium_closeup"
    focal_length_mm: 85
    aperture_t_stop: "T1.8"
    shutter_angle_deg: 180
    camera_movement:
      axis: "truck_right"
      speed: "subtle_drift"
      rig: "fluid_head_slider"
    depth_layers:
      foreground: "Soft out-of-focus rain streaks crossing the lens plane"
      midground: "Protagonist looking off frame-right, water droplets catching tungsten rim light along jawline"
      background: "Creamy circular cyan and amber bokeh lights dissolving into dark brick"
    action_prompt: "Her eyes narrow as she hears footsteps echo off-screen right; rack focus subtly sharpens droplets along her collar while background bokeh shifts laterally."
    transition_out: "j_cut_audio_lead"
```

## Cinematic Camera Prompts Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Cinematic Camera Prompts modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `prompts/shots/noir_alley_shotlist.yaml`, `package.json`, target `*.yaml, *.yml` files, and Cinematic Camera Prompts architectural gates (`sharedContinuityBibleAndNegativeTokens`, `physicalLensAndSingleAxisCameraMovement`, `parallaxDepthLayersAndBoundedDuration`, `noMultiAxisConflictingCameraRigHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/cinematic-camera-prompts/scripts/check-cinematic-camera-prompts.mjs --json
```

*(If this skill was loaded from `.cursor/skills/cinematic-camera-prompts`, `.claude/skills/cinematic-camera-prompts`, `.windsurf/skills/cinematic-camera-prompts`, or `skills/cinematic-camera-prompts`, replace `.agents/skills/cinematic-camera-prompts` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`cinematicShotlistYamlReady`, `targetFilesFound`, `sharedContinuityBibleAndNegativeTokens`, `physicalLensAndSingleAxisCameraMovement`, `parallaxDepthLayersAndBoundedDuration`, `noMultiAxisConflictingCameraRigHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `cinematicShotlistYamlReady`, `targetFilesFound`, `sharedContinuityBibleAndNegativeTokens`, `physicalLensAndSingleAxisCameraMovement`, `parallaxDepthLayersAndBoundedDuration`, or `noMultiAxisConflictingCameraRigHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Cinematic Camera Prompts manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/cinematic-camera-prompts/scripts/check-cinematic-camera-prompts.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Define the shared `continuity_bible` (character, wardrobe, palette, motivated light) before drafting individual shot camera axes.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/cinematic-camera-prompts/scripts/check-cinematic-camera-prompts.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

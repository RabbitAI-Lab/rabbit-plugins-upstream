# Cinematic Camera Prompts — Detailed Architecture Guide (YAML / Declarative Cinematography Shot-List Schema & Multi-Shot Continuity Bible)

## 1. Single-Axis Camera Grammar & Physical Optical Grounding

- Constrain every 4-to-6 second generative video shot to one primary camera axis (`dolly_in`, `truck_left`, `tilt_up`, `orbit_15deg`, or `locked_tripod`) with an explicit velocity adverb (`slow_steady`, `measured`); chaining three compound moves causes spatial warping.
- Anchor image geometry with concrete optical descriptors—`focal_length_mm` (24mm wide environmental, 50mm natural, 85mm shallow portrait), `aperture_t_stop`, and `shutter_angle_deg: 180`—instead of empty buzzwords like `8k photorealistic masterpiece`.
- Describe foreground, midground, and background parallax layers explicitly so lateral truck and dolly moves produce convincing 3D depth separation.
- Write action chronologically in present progressive tense (`Steam rises from a cast-iron grate as the detective steps into the amber pool of light`) so diffusion transformers allocate motion cleanly over time.
- Pair every camera movement with one physical lighting motivation (neon signage, overhead sodium streetlight, overcast north window) to eliminate unmotivated specular flicker.

## 2. Cross-Shot Continuity Bibles & Negative Artifact Discipline

- Factor character appearance, wardrobe wear, color palette, and environment props into a shared `continuity_bible` block injected verbatim into every shot prompt to preserve identity across editorial cuts.
- Pair each shot with explicit `duration_sec`, `aspect_ratio`, `transition_out`, and `negative_tokens` targeting model-specific failure modes (camera shake when tripod-locked, extra limbs, morphing text).
- Compile declarative YAML shot lists deterministically into target model prompt strings so director revisions diff cleanly in Git and re-render only edited shots.
- Respect the 180-degree axis rule across dialogue shot/reverse-shot pairs by specifying explicit screen-left and screen-right eyeline directions in each shot spec.
- Anchor keyframe-conditioned I2V shots with the exact opening frame composition before describing how motion unfolds across seconds 1 through 5.

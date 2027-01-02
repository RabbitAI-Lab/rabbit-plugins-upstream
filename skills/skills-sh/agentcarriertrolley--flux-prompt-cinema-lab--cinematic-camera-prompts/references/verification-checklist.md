# Cinematic Camera Prompts — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Each shot specifies exactly one primary `camera_movement.axis` with bounded speed and physical `focal_length_mm`, `aperture_t_stop`, and `shutter_angle_deg`.
- [ ] Shared `continuity_bible` anchors subject appearance and lighting across every shot in the sequence.
- [ ] Shot list includes explicit `negative_tokens`, `depth_layers` parallax cues, and `duration_sec` budgets <= 6s per cut.

## 2. Runtime & Reliability Verification

- [ ] Compiled prompt strings pass target model token limits without truncating the camera movement or lighting motivation clauses.
- [ ] Adjacent generated shots (`S04_010` -> `S04_020`) maintain matching coat texture, eyeline direction, and color temperature.
- [ ] Rendered dailies show clean single-axis parallax with zero unintended camera spin or horizon roll.

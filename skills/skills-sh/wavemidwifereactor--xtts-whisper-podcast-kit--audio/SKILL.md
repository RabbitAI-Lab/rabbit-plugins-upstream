---
name: audio
description: "Production streaming audio and speech DSP patterns covering fixed-frame PCM chunking, DC-offset filtering, bounded ring buffers, hard-clipping guards, and zero-allocation callbacks. Includes bundled read-only workspace baseline inspector (`node .agents/skills/audio/scripts/check-audio.mjs --json`)."
license: MIT
metadata:
  category: "Audio Speech & Music AI"
  version: "2.4.1"
---

# Audio

Production streaming audio and speech DSP patterns covering fixed-frame PCM chunking, DC-offset filtering, bounded ring buffers, hard-clipping guards, and zero-allocation callbacks.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add WaveMidwifeReactor/xtts-whisper-podcast-kit@audio -y && node .agents/skills/audio/scripts/check-audio.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/audio/scripts/check-audio.mjs --json` (or `node .cursor/skills/audio/scripts/check-audio.mjs --json` / `node .claude/skills/audio/scripts/check-audio.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/audio/scripts/check-audio.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building low-latency streaming speech/ASR, TTS, or Opus audio framing pipelines
- Eliminating audio glitches, buffer underruns, and heap allocations inside real-time DSP callbacks
- Normalizing heterogeneous sample rates (16 kHz / 48 kHz), mono downmixing, and PCM16 quantization safely
- Implementing bounded ring-buffer backpressure and RMS/VAD silence gating for streaming voice services

## Architecture & Implementation Rules

### 1. Fixed-Frame PCM Chunking, Sample-Rate Contracts & Zero-Allocation DSP
- Standardize internal DSP processing on `f32` samples in `[-1.0, 1.0]` with an explicit `(sample_rate_hz, channels, frame_ms)` contract (e.g., 20 ms = 320 samples @ 16 kHz or 960 samples @ 48 kHz).
- Forbid heap allocation (`Vec` growth, `Box::new`), mutex blocking, and disk/network I/O inside audio processing callbacks; reuse pre-allocated frame scratch buffers.
- Apply high-pass DC-offset removal and explicit `f32::clamp(-1.0, 1.0)` before quantizing to `i16` PCM so transient spikes never wrap around or emit audible digital clicks.

### 2. Bounded Ring-Buffer Backpressure, Codec Framing & Latency Hygiene
- Place a fixed-capacity ring buffer between network/capture producers and codec/inference consumers with an explicit drop-oldest or drop-newest overrun counter instead of unbounded queues.
- Validate container and packet headers (WAV RIFF chunk sizes, Opus frame duration, channel counts) with strict upper bounds before allocating decode buffers.
- Track end-to-end audio jitter, buffer occupancy percentage, and underrun/overrun counts as first-class telemetry metrics alongside transcription latency.

### 3. Reference Pattern (`src/audio/pcm_framer.rs`)

```rust
use std::collections::VecDeque;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AudioConfigError {
    UnsupportedSampleRate(u32),
    InvalidFrameDurationMs(u16),
    ZeroCapacity,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct FrameMetrics {
    pub rms_dbfs: f32,
    pub clipped_samples: usize,
    pub dropped_samples: usize,
}

/// Bounded streaming PCM framer for 16 kHz / 48 kHz mono speech pipelines.
/// Removes DC offset, guards NaN/Inf ingress, and emits exact fixed-size PCM16 frames.
pub struct PcmFramer {
    frame_samples: usize,
    max_buffered_samples: usize,
    ring: VecDeque<f32>,
    dc_prev_in: f32,
    dc_prev_out: f32,
    dropped_total: usize,
}

impl PcmFramer {
    pub fn new(
        sample_rate_hz: u32,
        frame_ms: u16,
        max_buffered_frames: usize,
    ) -> Result<Self, AudioConfigError> {
        if sample_rate_hz != 16_000 && sample_rate_hz != 48_000 {
            return Err(AudioConfigError::UnsupportedSampleRate(sample_rate_hz));
        }
        if frame_ms != 10 && frame_ms != 20 && frame_ms != 30 {
            return Err(AudioConfigError::InvalidFrameDurationMs(frame_ms));
        }
        if max_buffered_frames == 0 {
            return Err(AudioConfigError::ZeroCapacity);
        }

        let frame_samples = (sample_rate_hz as usize * frame_ms as usize) / 1_000;
        let max_buffered_samples = frame_samples * max_buffered_frames;

        Ok(Self {
            frame_samples,
            max_buffered_samples,
            ring: VecDeque::with_capacity(max_buffered_samples),
            dc_prev_in: 0.0,
            dc_prev_out: 0.0,
            dropped_total: 0,
        })
    }

    pub fn push_samples(&mut self, input: &[f32]) -> usize {
        let mut dropped_now = 0usize;
        for &raw in input {
            let clean = if raw.is_finite() { raw } else { 0.0 };
            // First-order DC-blocking high-pass filter (R = 0.995)
            let filtered = clean - self.dc_prev_in + 0.995 * self.dc_prev_out;
            self.dc_prev_in = clean;
            self.dc_prev_out = filtered;

            if self.ring.len() == self.max_buffered_samples {
                let _ = self.ring.pop_front();
                dropped_now += 1;
                self.dropped_total += 1;
            }
            self.ring.push_back(filtered);
        }
        dropped_now
    }

    pub fn pop_pcm16_frame(&mut self, out_pcm16: &mut [i16]) -> Option<FrameMetrics> {
        if self.ring.len() < self.frame_samples || out_pcm16.len() < self.frame_samples {
            return None;
        }

        let mut energy_sum = 0.0f64;
        let mut clipped_samples = 0usize;

        for slot in out_pcm16.iter_mut().take(self.frame_samples) {
            let sample = self.ring.pop_front().unwrap_or(0.0);
            if sample > 1.0 || sample < -1.0 {
                clipped_samples += 1;
            }
            let clamped = sample.clamp(-1.0, 1.0);
            energy_sum += f64::from(clamped) * f64::from(clamped);
            *slot = (clamped * f32::from(i16::MAX)).round() as i16;
        }

        let rms = (energy_sum / self.frame_samples as f64).sqrt() as f32;
        let rms_dbfs = if rms > 1e-9 { 20.0 * rms.log10() } else { -120.0 };

        Some(FrameMetrics {
            rms_dbfs,
            clipped_samples,
            dropped_samples: self.dropped_total,
        })
    }
}
```

## Audio Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Audio modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, target `*.rs` files, and Audio architectural gates (`sampleRateAndFrameDurationValidation`, `dcBlockingAndRingBackpressure`, `clampedPcm16AndRmsMetrics`, `noUncheckedFloatToIntCastHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/audio/scripts/check-audio.mjs --json
```

*(If this skill was loaded from `.cursor/skills/audio`, `.claude/skills/audio`, `.windsurf/skills/audio`, or `skills/audio`, replace `.agents/skills/audio` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`audioCargoManifestReady`, `targetFilesFound`, `sampleRateAndFrameDurationValidation`, `dcBlockingAndRingBackpressure`, `clampedPcm16AndRmsMetrics`, `noUncheckedFloatToIntCastHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `audioCargoManifestReady`, `targetFilesFound`, `sampleRateAndFrameDurationValidation`, `dcBlockingAndRingBackpressure`, `clampedPcm16AndRmsMetrics`, or `noUncheckedFloatToIntCastHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Audio manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/audio/scripts/check-audio.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect sample-rate invariants, frame-size constants, ring-buffer capacities, and DSP callback allocation profiles before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/audio/scripts/check-audio.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

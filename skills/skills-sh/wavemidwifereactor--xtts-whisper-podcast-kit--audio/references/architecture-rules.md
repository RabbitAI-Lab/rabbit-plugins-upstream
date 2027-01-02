# Audio — Detailed Architecture Guide (Rust / Streaming PCM Audio DSP & Codec Framing)

## 1. Fixed-Frame PCM Chunking, Sample-Rate Contracts & Zero-Allocation DSP

- Standardize internal DSP processing on `f32` samples in `[-1.0, 1.0]` with an explicit `(sample_rate_hz, channels, frame_ms)` contract (e.g., 20 ms = 320 samples @ 16 kHz or 960 samples @ 48 kHz).
- Forbid heap allocation (`Vec` growth, `Box::new`), mutex blocking, and disk/network I/O inside audio processing callbacks; reuse pre-allocated frame scratch buffers.
- Apply high-pass DC-offset removal and explicit `f32::clamp(-1.0, 1.0)` before quantizing to `i16` PCM so transient spikes never wrap around or emit audible digital clicks.
- Replace silent NaN/Inf samples (`!sample.is_finite()`) with `0.0` at the DSP ingress boundary so a single corrupted packet cannot poison recursive IIR filter states.
- Use polyphase sinc resampling when converting between 44.1 kHz / 48 kHz / 16 kHz rather than naive sample dropping that introduces aliasing artifacts into ASR models.

## 2. Bounded Ring-Buffer Backpressure, Codec Framing & Latency Hygiene

- Place a fixed-capacity ring buffer between network/capture producers and codec/inference consumers with an explicit drop-oldest or drop-newest overrun counter instead of unbounded queues.
- Validate container and packet headers (WAV RIFF chunk sizes, Opus frame duration, channel counts) with strict upper bounds before allocating decode buffers.
- Track end-to-end audio jitter, buffer occupancy percentage, and underrun/overrun counts as first-class telemetry metrics alongside transcription latency.
- Gate speech inference with deterministic RMS + hang-over voice activity detection so silent background frames do not saturate GPU ASR workers.
- Flush trailing partial frames deterministically on stream EOF with zero-padding to exact codec frame boundaries before closing encoder sessions.

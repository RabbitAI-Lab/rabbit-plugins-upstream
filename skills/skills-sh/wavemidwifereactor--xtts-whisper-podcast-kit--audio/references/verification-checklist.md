# Audio — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Supported sample rates, channel counts, and codec frame sizes are validated explicitly at stream initialization.
- [ ] Ring buffers enforce a hard maximum frame capacity with explicit drop telemetry instead of unbounded queue growth.
- [ ] All float-to-PCM16 conversions sanitize non-finite values and clamp to `[-1.0, 1.0]` prior to quantization.

## 2. Runtime & Reliability Verification

- [ ] Unit tests verify exact sample counts per emitted frame, DC-offset convergence, NaN resilience, and overrun counter increments.
- [ ] Streaming stress test at 2x realtime ingress maintains constant RSS with zero panics or integer overflow.
- [ ] End-to-end audio playback/ASR evaluation confirms zero clicks, drift, or trailing-frame truncation on EOF.

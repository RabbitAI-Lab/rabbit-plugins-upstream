# Image — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Decode guards enforce explicit `limitInputPixels`, max upload byte caps, and magic-byte signature verification prior to native decoding.
- [ ] `sharp.cache(false)` and bounded `sharp.concurrency(...)` are configured at module startup to cap libvips native RSS.
- [ ] Output variants emit immutable cache headers and strip EXIF/GPS/IPTC tags after auto-orienting via `.rotate()`.

## 2. Runtime & Reliability Verification

- [ ] Synthetic decompression-bomb fixtures (extreme header dimensions and oversized streams) fail closed with bounded memory usage.
- [ ] Spoofed extensions (e.g., HTML or SVG renamed to `.jpg`) are rejected at the 12-byte magic-signature gate before native decode.
- [ ] Oriented smartphone JPEG fixtures preserve upright geometry and sRGB color fidelity after metadata removal.

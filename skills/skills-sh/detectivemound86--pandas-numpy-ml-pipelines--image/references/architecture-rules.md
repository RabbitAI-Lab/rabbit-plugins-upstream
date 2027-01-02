# Image — Detailed Architecture Guide (Streaming Image Pipeline (libvips / Sharp / AVIF & WebP))

## 1. Magic-Byte Verification, Pixel Caps & Streaming Backpressure

- Sniff leading file signatures (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF..WEBP`, AVIF `ftypavif`) before handing any stream to native decoders; never trust HTTP `Content-Type` or filename extensions.
- Enforce hard pixel-count ceilings (`limitInputPixels`, e.g., 40 megapixels) and byte-size caps before full-frame decode to neutralize zip/PNG decompression bombs.
- Stream uploads through `stream/promises.pipeline` into bounded transform stages instead of buffering multi-megabyte originals in V8 heap arrays.
- Reject or rasterize untrusted SVG uploads in an isolated worker without network entity resolution; never serve user-uploaded SVG inline on the primary application origin.
- Derive deterministic content-addressed storage keys (SHA-256 of canonical output bytes + transform parameters) so CDN edges cache immutable variants cleanly.

## 2. Color-Space Fidelity, Metadata Stripping & libvips Memory Hygiene

- Apply `.rotate()` prior to stripping metadata so EXIF orientation tags are baked into pixel coordinates before GPS, serial numbers, and camera tags are discarded.
- Convert wide-gamut inputs explicitly to `srgb` (or retain explicit Display-P3 ICC profiles when required) so thumbnails never wash out across browsers.
- Disable unbounded libvips operation caches (`sharp.cache(false)`) and cap worker thread concurrency (`sharp.concurrency`) in containerized workloads to prevent RSS creep.
- Select output codecs by content class: lossless WebP or PNG for crisp UI graphics, AVIF/WebP with tuned effort (`effort: 4`) for photography to balance encode CPU against byte savings.
- Emit per-variant decode/encode duration histograms and rejected-input counters (`pixel_cap_exceeded`, `unsupported_magic_bytes`) so pathological media traffic surfaces immediately.

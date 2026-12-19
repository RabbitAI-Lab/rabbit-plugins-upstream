---
name: framer-preflight-check
description: Check Framer code components before release for static rendering, reduced motion, responsive overflow and accessible labels. Use when asked for a quick Framer preflight or component sanity check.
---

# Framer preflight check

1. Inspect animation and browser-only behavior. Use Framer's `useIsStaticRenderer()` to provide a stable static rendering path where animation would interfere; check the result in the canvas and published output.
2. Honor `prefers-reduced-motion`: reduce or remove nonessential motion and verify that content remains usable.
3. Inspect at 1200px and 390px viewport widths. Compare the document element's scrollWidth with its clientWidth before and after interaction. If wider, identify the protruding element. Also check for clipped controls, since hiding overflow can mask a failure.
4. Check icon-only controls for meaningful accessible names, including ARIA labels where needed. Confirm keyboard focus is visible.
5. Report observations, affected elements and anything not tested. This is a quick check, not a full accessibility or release audit.

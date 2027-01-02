---
name: remotion-render
description: "Render MP4 videos from React/Remotion TSX component code with the inference.sh belt CLI. Supports Remotion APIs: useCurrentFrame, useVideoConfig, spring, interpolate, AbsoluteFill, Sequence. Set resolution, FPS, duration and codec. Use for: programmatic video generation, animated graphics, motion design, data-driven videos, React animations to video. Triggers: remotion, render video from code, tsx to video, react video, programmatic video, remotion render, code to video, animated video, motion graphics code, react animation video"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Remotion Render

Send TSX code to `infsh/remotion-render` on [inference.sh](https://inference.sh) and get an MP4 back.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. The `code` string MUST have a default export of a component.
2. Import only from `remotion` and `react`.
3. Escape double quotes inside `code` as `\"` in the JSON input.

## Procedure

1. Write the component. Example, text that fades in over 30 frames:
   ```bash
   belt app run infsh/remotion-render --input '{
     "code": "import { useCurrentFrame, AbsoluteFill, interpolate } from \"remotion\"; export default function Main() { const frame = useCurrentFrame(); const opacity = interpolate(frame, [0, 30], [0, 1]); return <AbsoluteFill style={{backgroundColor: \"#1a1a2e\", display: \"flex\", justifyContent: \"center\", alignItems: \"center\"}}><h1 style={{color: \"#eee\", fontSize: 80, opacity}}>Welcome</h1></AbsoluteFill>; }",
     "duration_seconds": 3,
     "fps": 30,
     "width": 1920,
     "height": 1080
   }'
   ```
2. To pass data, set `props`. The component receives them as arguments:
   ```bash
   belt app run infsh/remotion-render --input '{
     "code": "import { AbsoluteFill } from \"remotion\"; export default function Main({ title, subtitle }) { return <AbsoluteFill style={{backgroundColor: \"#000\", justifyContent: \"center\", alignItems: \"center\"}}><h1 style={{color: \"#fff\", fontSize: 80}}>{title}</h1><p style={{color: \"#888\", fontSize: 40}}>{subtitle}</p></AbsoluteFill>; }",
     "props": {"title": "Quarterly Update", "subtitle": "Rendered with Remotion"},
     "duration_seconds": 3, "fps": 30, "width": 1920, "height": 1080
   }'
   ```
3. Other patterns:
   - Counter: read `durationInFrames` from `useVideoConfig()` and show `frame / durationInFrames` as a percent.
   - Bounce: `spring({ frame, fps, config: { damping: 10, stiffness: 100 } })` as a `scale` transform.
   - Staged items: wrap each item in `<Sequence from={0}>`, `<Sequence from={30}>`, `<Sequence from={60}>`.
4. Python SDK alternative:
   ```python
   from inferencesh import inference

   client = inference()
   result = client.run({
       "app": "infsh/remotion-render",
       "input": {"code": TSX_CODE, "duration_seconds": 3, "fps": 30, "width": 1920, "height": 1080}
   })
   print(result["output"]["video"])

   # Progress while rendering
   for update in client.run({"app": "infsh/remotion-render", "input": {"code": "...", "duration_seconds": 10}}, stream=True):
       if update.get("progress"):
           print(f"Rendering: {update['progress']}%")
       if update.get("output"):
           print(f"Video: {update['output']['video']}")
   ```

## Reference

| Field | Type | Required | Value |
|---|---|---|---|
| `code` | string | yes | React component TSX code with a default export |
| `composition_id` | string | no | Composition ID to render |
| `props` | object | no | Props passed to the component |
| `width` | number | no | Width in pixels |
| `height` | number | no | Height in pixels |
| `fps` | number | no | Frames per second |
| `duration_seconds` | number | no | Duration in seconds |
| `codec` | string | no | Output codec |

Output: `output.video`.

Allowed imports:
```tsx
import { useCurrentFrame, useVideoConfig, spring, interpolate, AbsoluteFill, Sequence, Audio, Video, Img } from "remotion";
import React, { useState, useEffect } from "react";
```

Docs:
- https://www.remotion.dev/docs
- https://inference.sh/docs/apps/running
- https://inference.sh/docs/api/sdk/streaming

## Related skills

```bash
npx skills add remotion-dev/skills@remotion-best-practices
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@inference-python-sdk
npx skills add spirit-sh/superpowers@inference-cli
```

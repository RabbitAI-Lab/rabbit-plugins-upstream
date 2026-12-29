# Node.js: Usage Tracking (Output Metadata)

Return an `output_meta` field built with the factory functions from `@inferencesh/app`. Usage-based pricing uses it.

## Rules

1. If usage changes per request, always fill `output_meta`.
2. Use real token counts from the tokenizer and real output sizes. DO NOT hardcode them.
3. Put app-specific pricing factors in `extra`.

## Reference

| Factory | Fields |
|---|---|
| `textMeta` | `tokens` |
| `imageMeta` | `width`, `height`, `resolution_mp`, `steps`, `count` |
| `videoMeta` | `width`, `height`, `resolution`, `seconds` |
| `audioMeta` | `seconds` |
| `rawMeta` | `cost` (dollar cents) |

## Examples

```javascript
import { File, textMeta, imageMeta, videoMeta, audioMeta } from "@inferencesh/app";

// text: prompt tokens in inputs, completion tokens in outputs
return {
  response: generatedText,
  output_meta: {
    inputs: [textMeta({ tokens: promptTokens })],
    outputs: [textMeta({ tokens: completionTokens })],
  },
};

// image, with extra pricing data
return {
  image: File.fromPath(outputPath),
  output_meta: { outputs: [imageMeta({ width: 1024, height: 1024, resolution_mp: 1.05, steps: 20, count: 1,
    extra: { model: "sdxl-turbo", lora_count: 2 } })] },
};

// video
return {
  video: File.fromPath(outputPath),
  output_meta: { outputs: [videoMeta({ width: 1280, height: 720, resolution: "720p", seconds: 5.0 })] },
};

// audio
return { audio: File.fromPath(outputPath), output_meta: { outputs: [audioMeta({ seconds: 30.0 })] } };
```

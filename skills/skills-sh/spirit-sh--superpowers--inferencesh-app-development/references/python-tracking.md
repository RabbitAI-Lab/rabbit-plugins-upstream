# Python: Usage Tracking (Output Metadata)

Report what the app processed in `output_meta`. Usage-based pricing uses it.

## Rules

1. An output class with `output_meta` MUST extend `BaseAppOutput`. With `BaseModel`, the response works but `output_meta` is dropped without an error, and usage tracking is lost.
2. If usage changes per request, always fill `output_meta`.
3. Fill every required field for the category. Read real values from the output file or tokenizer. DO NOT hardcode them.
4. Put app-specific pricing factors in `extra`.

## Reference

```python
from inferencesh import BaseAppOutput, OutputMeta, TextMeta, ImageMeta, VideoMeta, AudioMeta

class AppOutput(BaseAppOutput):  # NOT BaseModel; output_meta is inherited
    result: File = Field(description="Generated output")
```

| Category | Required fields | Source |
|---|---|---|
| image | `width`, `height`, `count` | Output file |
| video | `width`, `height`, `seconds` | Output file metadata |
| audio | `seconds` | Output file metadata |
| text | `tokens` | Tokenizer counts |

| Class | Fields |
|---|---|
| `TextMeta` | `tokens` |
| `ImageMeta` | `width`, `height`, `resolution_mp`, `steps`, `count` |
| `VideoMeta` | `width`, `height`, `resolution`, `seconds` |
| `AudioMeta` | `seconds` |
| `RawMeta` | `cost` (dollar cents) |

## Examples

```python
from inferencesh.models.usage import OutputMeta, TextMeta

# text: prompt tokens in inputs, completion tokens in outputs
return AppOutput(response=generated_text, output_meta=OutputMeta(
    inputs=[TextMeta(tokens=prompt_tokens)],
    outputs=[TextMeta(tokens=completion_tokens)]))

# image, with extra pricing data
return AppOutput(image=File(path=output_path), output_meta=OutputMeta(
    outputs=[ImageMeta(width=1024, height=1024, resolution_mp=1.05, steps=20, count=1,
                       extra={"model": "sdxl-turbo", "lora_count": 2})]))

# video
return AppOutput(video=File(path=output_path), output_meta=OutputMeta(
    outputs=[VideoMeta(width=1280, height=720, resolution="720p", seconds=5.0)]))

# audio
return AppOutput(audio=File(path=output_path), output_meta=OutputMeta(
    outputs=[AudioMeta(seconds=30.0)]))
```

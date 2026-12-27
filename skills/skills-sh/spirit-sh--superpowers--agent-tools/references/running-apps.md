# Running Apps

## Run forms

```bash
belt app run user/app-name --input input.json                                  # input file
belt app run falai/flux-dev-lora --input '{"prompt": "a sunset over mountains"}'  # inline JSON
belt app run user/app-name@1.0.0 --input input.json                            # pinned version
```

## Local files

Each field that takes a URL also takes a local path. The CLI uploads the file.
```bash
belt app run falai/topaz-image-upscaler --input '{"image": "/path/to/photo.jpg", "upscale_factor": 2}'
belt app run falai/wan-2-5-i2v --input '{"image": "./my-image.png", "prompt": "make it move"}'
belt app run bytedance/omnihuman-1-5 --input '{"audio": "/path/to/speech.mp3", "image": "/path/to/face.jpg"}'
belt app run x/post-create --input '{"text": "Check this out!", "media": ["./screenshot.png"]}'
```
Path forms: absolute (`/home/user/images/photo.jpg`), relative (`./image.png`, `../data/video.mp4`), home (`~/Pictures/photo.jpg`).

## Procedure

1. Read the schema: `belt app get falai/flux-dev-lora`.
2. Print a sample: `belt app sample falai/flux-dev-lora`. To save it, add `--save input.json`.
3. Edit `input.json`. Example:
   ```json
   {
     "prompt": "a cat astronaut floating in space",
     "num_images": 1,
     "image_size": "landscape_16_9"
   }
   ```
4. Run: `belt app run falai/flux-dev-lora --input input.json`.

Veo example: `belt app sample google/veo-3-1-fast --save input.json`, set `"prompt"`, then `belt app run google/veo-3-1-fast --input input.json`.

TTS example: `belt app run falai/kokoro-tts --input '{"prompt": "Hello, this is a test."}'`

## Tasks

The CLI prints the task ID when the run starts:
```
Running falai/flux-dev-lora
Task ID: abc123def456
```
Check a task at any time:
```bash
belt task get abc123def456
belt task get abc123def456 --json
belt task get abc123def456 --save result.json
```
For very long jobs, submit and return at once:
```bash
belt app run google/veo-3-1 --input input.json --no-wait
belt task get <task-id>
```

## Output

The CLI prints the app output. File outputs (images, videos, audio) are download URLs:
```json
{
  "images": [
    {
      "url": "https://cloud.inference.sh/...",
      "content_type": "image/png"
    }
  ]
}
```

## Errors

| Error | Cause | Action |
|---|---|---|
| "invalid input" | Input does not match the schema | Run `belt app get` and check required fields |
| "app not found" | Wrong app id | Run `belt app search` |
| "quota exceeded" | No credits | Check the account balance |

## Documentation

- [Running Apps](https://inference.sh/docs/apps/running)
- [Streaming Results](https://inference.sh/docs/api/sdk/streaming)
- [Setup Parameters](https://inference.sh/docs/apps/setup-parameters)

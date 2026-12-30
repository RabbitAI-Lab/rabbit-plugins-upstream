# Running apps

## Run commands

```bash
belt app run user/app-name --input input.json                                   # input file
belt app run falai/flux-dev-lora --input '{"prompt": "mountains at sunset"}'    # inline JSON
belt app run user/app-name@1.0.0 --input input.json                             # pinned version
```

## Local files

If a field takes a URL, it also takes a local path. The CLI uploads the file.
```bash
belt app run falai/topaz-image-upscaler --input '{"image": "/path/to/photo.jpg", "upscale_factor": 2}'
belt app run falai/wan-2-5-i2v --input '{"image": "./my-image.png", "prompt": "make it move"}'
belt app run bytedance/omnihuman-1-5 --input '{"audio": "/path/to/speech.mp3", "image": "/path/to/face.jpg"}'
belt app run x/post-create --input '{"text": "Check this out!", "media": ["./screenshot.png"]}'
```
Path forms: absolute (`/home/user/images/photo.jpg`), relative (`./image.png`, `../data/video.mp4`), home (`~/Pictures/photo.jpg`).

## Procedure: sample input first

1. Read the app: `belt app get falai/flux-dev-lora`.
2. Print a sample: `belt app sample falai/flux-dev-lora`.
3. Write it to a file: `belt app sample falai/flux-dev-lora --save input.json`.
4. Edit `input.json`. FLUX example:
   ```json
   { "prompt": "an astronaut cat in space", "num_images": 1, "image_size": "landscape_16_9" }
   ```
5. Run: `belt app run falai/flux-dev-lora --input input.json`.

Veo: `belt app sample google/veo-3-1-fast --save input.json`, set `"prompt"`, then `belt app run google/veo-3-1-fast --input input.json`.

TTS, inline: `belt app run falai/kokoro-tts --input '{"prompt": "Hello, this is a test."}'`

## Tasks

Each run prints the task ID:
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
For very long jobs, submit with `--no-wait` and check later:
```bash
belt app run google/veo-3-1 --input input.json --no-wait
belt task get <task-id>
```

## Output

The CLI prints the app output. File outputs (image, video, audio) come back as download URLs:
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

| Symptom | Cause | Action |
|---|---|---|
| "invalid input" | Input does not match schema | Read required fields with `belt app get` |
| "app not found" | Wrong app id | Find it with `belt app search` |
| "quota exceeded" | No credits | Check account balance |

## Docs

- [Running apps](https://inference.sh/docs/apps/running)
- [Streaming results](https://inference.sh/docs/api/sdk/streaming)
- [Setup parameters](https://inference.sh/docs/apps/setup-parameters)

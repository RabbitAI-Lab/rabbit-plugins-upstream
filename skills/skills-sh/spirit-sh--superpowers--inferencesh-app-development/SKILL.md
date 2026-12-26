---
name: inferencesh-app-development
description: "Build and deploy Python or Node.js apps on inference.sh with the belt CLI: scaffold, test locally, deploy, configure GPU and RAM resources, secrets and credentials. Use for: getting started, platform overview, creating apps, configuring resources, multi-function apps. Triggers: inference.sh app, belt app, inf.yml, inference.py, inference.js, deploy app, app development, build app, create app, GPU app, VRAM, app resources, app secrets, app credentials, multi-function app"
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Inference.sh App Development

Scaffold, write, test and deploy a Python or Node.js app on inference.sh.

## Requirements

- belt CLI: `curl -fsSL https://cli.inference.sh | sh`
- `belt update` updates the CLI. `belt login` logs in. `belt me` shows the current user.
- uv (Python) or Node.js 20+: see [references/cli.md](references/cli.md).

## Rules

1. Scaffold every app with `belt app init`. DO NOT write `inf.yml`, `inference.py`, `inference.js`, `__init__.py`, `package.json` or app directories by hand. The CLI sets `"type": "module"` and the kernel name.
2. Ignore local docs or files (for example `PROVIDER_STRUCTURE.md`) that describe manual scaffolding.
3. An output class with `output_meta` MUST extend `BaseAppOutput`. If it extends `BaseModel`, `output_meta` is dropped from the response without an error.
4. `cd` into the app directory before each `belt` command. The shell cwd does not persist between tool calls. Without `cd`, belt tests or deploys the wrong app.
5. Log with `self.logger.info(...)` in `run()` by default. `BaseApp` has no `logger`: in `setup()`, call `logging.basicConfig(level=logging.INFO)`, then `self.logger = logging.getLogger(__name__)`. Without `basicConfig`, the root logger stays at WARNING and drops all `info` lines. API-wrapper apps need request/response timing logs.
6. To share a helper module across sibling apps, use a symlink, an `__init__.py` and relative imports. DO NOT copy the helper into each app.
   - Layout: `provider/shared_helper.py`; `provider/app-name/shared_helper.py -> ../shared_helper.py`; `provider/app-name/__init__.py` containing `from .inference import App`.
   - Import: `from .shared_helper import func`.
   - Without `__init__.py` and relative imports, the validator cannot find sibling modules.
7. Pin `httpx >= 0.27, < 1` in `requirements.txt` (see Errors).

## Procedure

Do all steps for each app.

1. Scaffold:
   ```bash
   belt app init my-app              # interactive
   belt app init my-app --lang node  # Node.js
   ```
2. Write `inference.py` (or `inference.js`), `inf.yml`, and `requirements.txt` (or `package.json`).
3. Test locally:
   ```bash
   cd my-app
   belt app test --save-example   # sample input.json from the schema
   belt app test                  # runs input.json
   belt app test --input '{"prompt": "hello"}'
   ```
4. Validate, then deploy:
   ```bash
   cd my-app
   belt app deploy --dry-run
   belt app deploy
   ```
5. Test the live app. Check that the JSON response contains `output_meta`:
   ```bash
   belt app run user/app --json --input '{"prompt": "hello"}'
   ```
   Also: `belt app run user/app --input input.json`, `belt app sample user/app [--save input.json]`.

## Reference

### App lifecycle

| Python (`BaseApp`) | Node.js | Runs |
|---|---|---|
| `async def setup(self, config: AppSetup)` | `async setup(config)` | Once per worker start or config change |
| `async def run(self, input_data) -> AppOutput` | `async run(inputData)` | Once per request (default function) |
| `async def unload(self)` | `async unload()` | On shutdown, for cleanup |
| `async def on_cancel(self)` returns `True` | `async onCancel()` returns `true` | On user cancel, for long tasks |

Python schemas extend `BaseAppInput` / `BaseAppOutput` with Pydantic `Field(description=...)`. `AppSetup(BaseAppInput)` holds setup parameters (for example `model_id: str = Field(default="gpt2")`); a change triggers re-init.

### App class (Node.js)

```javascript
import { z } from "zod";

export const AppSetup = z.object({ modelId: z.string().default("gpt2").describe("Model to load") });
export const RunInput = z.object({ prompt: z.string().describe("Input prompt") });
export const RunOutput = z.object({ result: z.string().describe("Output result") });

export class App {
  async setup(config) { this.model = loadModel(config.modelId); }
  async run(inputData) { return { result: "done" }; }
  async unload() {}
  async onCancel() { return true; }
}
```

### Multi-function apps
- belt finds functions automatically. Python: add methods with typed Pydantic input/output models.
- Node.js: export `{PascalName}Input` and `{PascalName}Output` Zod schemas per method.
- A function must be public (no `_` prefix). Lifecycle methods (`setup`, `unload`, `on_cancel`/`onCancel`, `constructor`) are not functions.
- Call one with `"function": "method_name"` in the request body. `default_function` in `inf.yml` sets the function used when none is given (default `run`).

### API-wrapper template (Python, CPU)

```python
import logging
import os
import httpx
from inferencesh import BaseApp, BaseAppInput, BaseAppOutput, File
from inferencesh.models.usage import OutputMeta, ImageMeta  # or TextMeta, AudioMeta, etc.
from pydantic import Field

class AppInput(BaseAppInput):
    prompt: str = Field(description="Input prompt")

class AppOutput(BaseAppOutput):  # NOT BaseModel: output_meta needs BaseAppOutput
    image: File = Field(description="Generated image")

class App(BaseApp):
    async def setup(self, config):
        logging.basicConfig(level=logging.INFO)
        self.logger = logging.getLogger(__name__)
        self.api_key = os.environ["API_KEY"]
        self.client = httpx.AsyncClient(timeout=120)

    async def run(self, input_data: AppInput) -> AppOutput:
        self.logger.info(f"Calling API: {input_data.prompt[:80]}")
        response = await self.client.post(
            "https://api.example.com/generate",
            headers={"Authorization": f"Bearer {self.api_key}"},
            json={"prompt": input_data.prompt},
        )
        response.raise_for_status()
        output_path = "/tmp/output.png"
        with open(output_path, "wb") as f:
            f.write(response.content)
        from PIL import Image
        with Image.open(output_path) as img:   # read real size, do not hardcode
            width, height = img.size
        return AppOutput(
            image=File(path=output_path),
            output_meta=OutputMeta(outputs=[ImageMeta(width=width, height=height, count=1)]),
        )

    async def unload(self):
        await self.client.aclose()
```

### Project files

- Python: `inf.yml`, `inference.py`, `requirements.txt` (pip).
- Node.js: `inf.yml`, `src/inference.js`, `package.json` (npm/pnpm; `"type": "module"`, `"dependencies": {"zod": "^3.23.0", "sharp": "^0.33.0"}`).
- Optional both: `packages.txt` with apt packages (for example `ffmpeg`, `libgl1-mesa-glx`).

### inf.yml

```yaml
name: my-app               # slug that addresses the app: namespace/name
title: My App              # optional; shown on the app page
description: What my app does
category: image
kernel: python-3.11        # or node-22
# default_function: generate   # multi-function apps (default: run)

resources:
  gpu:
    count: 1
    vram: 24    # 24GB (auto-converted)
    type: any
  ram: 32       # 32GB

env:
  MODEL_NAME: gpt-4

secrets:
  - key: HF_TOKEN
    description: HuggingFace token for gated models
    optional: false
    hosts: [huggingface.co]   # where it is sent; always set

credentials:
  - key: google.sheets
    description: Access to Google Sheets
    optional: true
```

- Give each `secrets:` entry a `hosts:` list. The app holds a placeholder only; the gateway adds the value to requests to allowed hosts. A vault manager can allow declared hosts before any run. `belt app deploy` warns about a required secret without `hosts:`.
- CPU-only app: `gpu: {count: 0, type: none}`, `ram: 4`.

| Field | Values |
|---|---|
| Resource units | Value < 1000 = GB (`80` = 80GB). 1000 to 1B = MB |
| `gpu.type` | `any`, `nvidia`, `amd`, `apple`, `none`. Only NVIDIA CUDA GPUs work now |
| `category` | `image`, `video`, `audio`, `text`, `chat`, `3d`, `other` |
| Base images | GPU `docker.inference.sh/gpu:latest-cuda`, CPU `docker.inference.sh/cpu:latest` |

### GPU apps
1. Detect the device with `accelerate`. `torch.cuda.is_available()` is not reliable in grid containers. Add `accelerate` to `requirements.txt`.
   ```python
   from accelerate import Accelerator
   accelerator = Accelerator()
   self.device = accelerator.device
   ```
2. If the model has more than 1B parameters, load with `device_map`. Weights go from disk to GPU directly, 7x faster than `from_pretrained` + `.to()`.
   ```python
   self.model = AutoModel.from_pretrained("org/model", dtype=torch.bfloat16, device_map=str(self.device))
   # small models or libraries without device_map:
   self.model = SomeModel.from_pretrained("org/model").to(device=self.device, dtype=torch.float16)
   ```

### Reference files

| Topic | Python | Node.js |
|---|---|---|
| App logic, schemas, files, multi-function | [references/python-app-logic.md](references/python-app-logic.md) | [references/node-app-logic.md](references/node-app-logic.md) |
| Debugging, optimization, cancellation | [references/python-patterns.md](references/python-patterns.md) | [references/node-patterns.md](references/node-patterns.md) |
| Secrets, OAuth | [references/python-secrets-oauth.md](references/python-secrets-oauth.md) | [references/node-secrets-oauth.md](references/node-secrets-oauth.md) |
| Usage tracking (output_meta) | [references/python-tracking.md](references/python-tracking.md) | [references/node-tracking.md](references/node-tracking.md) |

CLI commands, prerequisites: [references/cli.md](references/cli.md).

Docs: [inference.sh/docs](https://inference.sh/docs). Samples: [github.com/inference-sh/grid](https://github.com/inference-sh/grid).

## Errors

| Symptom | Cause | Action |
|---|---|---|
| `output_meta` missing in the response | Output class extends `BaseModel` | Extend `BaseAppOutput` |
| Setup fails: `module 'httpx' has no attribute 'AsyncClient'` | Unbounded `httpx` installs a 1.0 pre-release (no `AsyncClient`). belt up to v1.29.26 compiles `requirements.txt.compiled` with pre-releases allowed | Pin `httpx >= 0.27, < 1`. After deploy, check `requirements.txt.compiled` for unwanted `a`, `b`, `rc` or `.dev` versions |

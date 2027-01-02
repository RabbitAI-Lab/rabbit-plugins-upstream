# Python: Debugging, Optimization, Cancellation

## Errors

| Symptom | Action |
|---|---|
| `ModuleNotFoundError` in production | Add `__init__.py` to all packages. Add the app directory to the path: `sys.path.append(os.path.dirname(os.path.abspath(__file__)))`. For local packages, put `-e ./local_package_directory` in requirements.txt |
| CUDA out of memory | Reduce batch size. Use `torch.float16` or `bfloat16`. Call `model.gradient_checkpointing_enable()`. Call `torch.cuda.empty_cache()` after requests. Increase `vram` in inf.yml |
| Memory leak | Run memory cleanup (below) after each request |
| "Expected all tensors to be on the same device" | Move inputs: `input_tensor = input_tensor.to(self.device)` |
| "CUDA not available" | Set `resources.gpu.count: 1` and `vram: 24` (or more) in inf.yml. Detect the device with `Accelerator().device` |
| "Token required for gated model" | Add `HF_TOKEN` to secrets (example below) |
| "File not found" after download | Do not assume paths. Build them from the `snapshot_download` result and check with `os.path.exists` |
| Temp file deleted too early | `tempfile.NamedTemporaryFile(suffix='.jpg', delete=False)`, then use `tmp.name` |
| Wrong path separators | `os.path.join("models", "config", "settings.json")` |
| Version conflicts | Pin versions, for example `torch==2.6.0`, `numpy>=1.23.5,<2` |
| Need more detail | `logging.basicConfig(level=logging.DEBUG)`, then `logging.debug(f"Config: {config}")` in `setup()` |

```yaml
secrets:
  - key: HF_TOKEN
    description: HuggingFace token for gated models
    hosts: [huggingface.co]
```

```python
model_path = snapshot_download(repo_id="org/model")
config_path = os.path.join(model_path, "config.yaml")
if os.path.exists(config_path):
    ...  # load config
```

## GPU apps

1. DO NOT use `torch.cuda.is_available()` for detection. It is not reliable in grid containers. Use accelerate:
   ```python
   from accelerate import Accelerator

   class App(BaseApp):
       async def setup(self, config):
           self.device = Accelerator().device
   ```
2. If the model has more than 1B parameters, load with `device_map`. Accelerate Big Model Inference streams weights from disk to GPU through mmap and skips the CPU copy.
   ```python
   # fast: disk -> GPU (large models)
   self.model = AutoModel.from_pretrained("org/model", dtype=torch.bfloat16, device_map=str(device))
   # slow: CPU first, then GPU (small models)
   self.model = AutoModel.from_pretrained("org/model")
   self.model = self.model.to(device=self.device, dtype=torch.float16)
   ```
   - Without `device_map`, PyTorch maps safetensors into CPU page cache, builds every tensor, then copies with `.to()`. A 27B model takes ~2 min.
   - With `device_map`, Accelerate builds a meta-device skeleton and sends each shard to the GPU. The same model loads in ~18 s (7x faster).
   - `device_map` needs `accelerate`. If a library does not support it (custom classes, some older libraries), use `from_pretrained` + `.to()`.
   - SentenceTransformer runs `.to(device)` at the first `encode()`, not in `__init__`. For large models, use raw transformers with `device_map`.
3. Checklist: `accelerate` in `requirements.txt`; `Accelerator().device`; `device_map=str(device)` above 1B params; explicit `.to(device, dtype)` otherwise; `resources.gpu.count: 1` and enough `vram` in inf.yml.

## Performance

Download models with the HuggingFace hub. DO NOT use local dirs (`local_dir="./models"`), `huggingface-cli` subprocess calls, or assumed file layouts.
```python
os.environ["HF_HUB_ENABLE_HF_TRANSFER"] = "1"
self.model_path = snapshot_download(repo_id="org/model-name", resume_download=True)
```

Cleanup after each request:
```python
import torch, gc

def cleanup_memory():
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
    gc.collect()
```

Mixed precision and flash attention:
```python
model = model.to(dtype=torch.bfloat16)
from torch.amp import autocast
with autocast('cuda'):
    output = model(input)

model = AutoModel.from_pretrained("model-name", attn_implementation="flash_attention_2", torch_dtype=torch.bfloat16)
```

Errors in `run()`: log, then raise a clear error.
```python
try:
    result = self.process(input_data)
    return AppOutput(result=result)
except Exception as e:
    logging.error(f"Processing failed: {e}")
    raise ValueError(f"Failed to process: {str(e)}")
```

Before deploy, check: imports work; `setup()` loads models; `run()` handles a test input; no hardcoded paths or devices; memory freed.

## Cancellation

```python
class App(BaseApp):
    async def setup(self, config):
        self.cancel_flag = False

    async def on_cancel(self):
        self.cancel_flag = True
        return True

    async def run(self, input_data):
        self.cancel_flag = False
        for i in range(100):
            if self.cancel_flag:
                break
            await self.heavy_computation(i)
```

1. Check the flag at the start of each loop iteration.
2. Before exit, close DB connections, delete temp files, free GPU memory.
3. Keep `on_cancel` fast. Only set a flag or signal an event.
4. If the app does not respond to `on_cancel` within the timeout (default 30 s), it gets SIGKILL.

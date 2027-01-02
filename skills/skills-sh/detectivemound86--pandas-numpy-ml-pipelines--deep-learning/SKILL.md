---
name: deep-learning
description: "Production PyTorch deep learning engineering covering `bfloat16`/`fp16` mixed precision, `AdamW` no-decay parameter splitting, unscaled gradient clipping, non-finite loss guards, and atomic checkpointing. Includes bundled read-only workspace baseline inspector (`node .agents/skills/deep-learning/scripts/check-deep-learning.mjs --json`)."
license: MIT
metadata:
  category: "Vector And ML Data"
  version: "2.4.1"
---

# Deep Learning

Production PyTorch deep learning engineering covering `bfloat16`/`fp16` mixed precision, `AdamW` no-decay parameter splitting, unscaled gradient clipping, non-finite loss guards, and atomic checkpointing.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add DetectiveMound86/pandas-numpy-ml-pipelines@deep-learning -y && node .agents/skills/deep-learning/scripts/check-deep-learning.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/deep-learning/scripts/check-deep-learning.mjs --json` (or `node .cursor/skills/deep-learning/scripts/check-deep-learning.mjs --json` / `node .claude/skills/deep-learning/scripts/check-deep-learning.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/deep-learning/scripts/check-deep-learning.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building numerically stable PyTorch 2 training loops with `torch.amp.autocast`, `GradScaler`, and gradient accumulation
- Splitting `AdamW` parameter groups to exclude biases and 1D normalization weights (`LayerNorm`/`RMSNorm`) from weight decay
- Preventing NaN gradient explosions via `scaler.unscale_(optimizer)`, `clip_grad_norm_`, and `torch.isfinite` guards
- Implementing cosine learning-rate schedules with linear warmup and `optimizer.zero_grad(set_to_none=True)`
- Writing crash-safe atomic checkpoints (`tmp -> replace`) capturing model, optimizer, scaler, step, and RNG states
- Eliminating validation data leakage and eval-mode bugs (`model.train(False)`, `torch.inference_mode()`, deterministic seeding)

## Architecture & Implementation Rules

### 1. Numerical Stability, Mixed Precision & Parameter-Group Hygiene
- Prefer `torch.bfloat16` under `torch.amp.autocast` on Ampere+ GPUs (requiring `GradScaler(enabled=False)`), and enable `GradScaler(enabled=(amp_dtype == torch.float16))` strictly for fp16 to avoid silent underflow.
- Always call `scaler.unscale_(optimizer)` BEFORE `torch.nn.utils.clip_grad_norm_(model.parameters(), max_grad_norm)` so gradient norms are clipped on true unscaled magnitudes rather than scaled fp16 values.
- Split `AdamW` parameters into decay vs no-decay groups so 1D tensors (biases, `LayerNorm`/`RMSNorm` affine weights) receive `weight_decay=0.0`, preventing regularization drift in normalization layers.
- Clear gradients with `optimizer.zero_grad(set_to_none=True)` and divide loss by `grad_accum_steps` before `.backward()`, guarding every step with `torch.isfinite(loss)` so a corrupted batch never overwrites model weights.

### 2. Reproducibility, Schedule Discipline & Atomic Checkpointing
- Persist complete resumable training state — `model.state_dict()`, `optimizer.state_dict()`, `scaler.state_dict()`, `global_step`, `config`, and RNG states — and write to a temp file followed by atomic `Path.replace` so preemption never corrupts the last good checkpoint.
- Decouple learning-rate scheduling (linear warmup followed by cosine decay down to `min_lr_ratio * base_lr`) from epoch length by stepping on `global_step` (optimizer steps, not microbatches).
- Log scalar metrics (`train_loss`, `grad_norm`, `lr`, `tokens_per_sec`, `max_memory_allocated`) cleanly after each optimizer step using `.detach().item()` so GPU tensors never leak into Python history lists.
- Verify every new architecture with an intentional single-batch overfit smoke test (confirming loss drives near zero) before launching multi-hour distributed runs.

### 3. Reference Pattern (`src/training/train_step.py`)

```python3
from __future__ import annotations

import dataclasses, math
from pathlib import Path
from typing import Any, Iterable
import torch
from torch import nn

@dataclasses.dataclass(frozen=True)
class TrainingConfig:
    base_lr: float = 3e-4
    min_lr_ratio: float = 0.1
    weight_decay: float = 0.01
    max_grad_norm: float = 1.0
    grad_accum_steps: int = 4
    warmup_steps: int = 500
    total_steps: int = 10_000
    amp_dtype: torch.dtype = torch.bfloat16

def build_adamw(model: nn.Module, cfg: TrainingConfig) -> torch.optim.AdamW:
    decay, no_decay = [], []
    for name, param in model.named_parameters():
        if not param.requires_grad:
            continue
        (no_decay if (param.ndim < 2 or name.endswith(".bias") or "norm" in name.lower()) else decay).append(param)
    return torch.optim.AdamW(
        [{"params": decay, "weight_decay": cfg.weight_decay}, {"params": no_decay, "weight_decay": 0.0}],
        lr=cfg.base_lr, betas=(0.9, 0.95), eps=1e-8,
    )

def cosine_lr(step: int, cfg: TrainingConfig) -> float:
    if step < cfg.warmup_steps:
        return cfg.base_lr * float(step + 1) / float(max(1, cfg.warmup_steps))
    progress = min(1.0, (step - cfg.warmup_steps) / float(max(1, cfg.total_steps - cfg.warmup_steps)))
    return cfg.base_lr * (cfg.min_lr_ratio + (1.0 - cfg.min_lr_ratio) * 0.5 * (1.0 + math.cos(math.pi * progress)))

def run_accumulated_step(
    model: nn.Module, optimizer: torch.optim.Optimizer, scaler: torch.amp.GradScaler,
    microbatches: Iterable[tuple[torch.Tensor, torch.Tensor]], loss_fn: nn.Module,
    cfg: TrainingConfig, *, global_step: int, device_type: str = "cuda",
) -> dict[str, float]:
    model.train()
    optimizer.zero_grad(set_to_none=True)
    lr = cosine_lr(global_step, cfg)
    for group in optimizer.param_groups:
        group["lr"] = lr
    total_loss = 0.0
    for inputs, targets in microbatches:
        with torch.amp.autocast(device_type=device_type, dtype=cfg.amp_dtype):
            loss = loss_fn(model(inputs), targets) / float(cfg.grad_accum_steps)
        if not torch.isfinite(loss):
            optimizer.zero_grad(set_to_none=True)
            raise FloatingPointError(f"Non-finite loss detected at step {global_step}")
        scaler.scale(loss).backward()
        total_loss += float(loss.detach().item())
    scaler.unscale_(optimizer)
    grad_norm = float(torch.nn.utils.clip_grad_norm_(model.parameters(), cfg.max_grad_norm).item())
    scaler.step(optimizer)
    scaler.update()
    return {"loss": total_loss, "grad_norm": grad_norm, "lr": lr}

def save_checkpoint_atomic(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    torch.save(payload, tmp_path)
    tmp_path.replace(path)
```

## Deep Learning Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Deep Learning modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Deep Learning architectural gates (`adamwBiasAndNormWeightDecaySplit`, `ampAutocastFiniteLossAndUnscaleBeforeClip`, `atomicTmpCheckpointSave`, `noClipGradBeforeUnscaleInAmpHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/deep-learning/scripts/check-deep-learning.mjs --json
```

*(If this skill was loaded from `.cursor/skills/deep-learning`, `.claude/skills/deep-learning`, `.windsurf/skills/deep-learning`, or `skills/deep-learning`, replace `.agents/skills/deep-learning` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`pytorchTrainingPyprojectReady`, `targetFilesFound`, `adamwBiasAndNormWeightDecaySplit`, `ampAutocastFiniteLossAndUnscaleBeforeClip`, `atomicTmpCheckpointSave`, `noClipGradBeforeUnscaleInAmpHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `pytorchTrainingPyprojectReady`, `targetFilesFound`, `adamwBiasAndNormWeightDecaySplit`, `ampAutocastFiniteLossAndUnscaleBeforeClip`, `atomicTmpCheckpointSave`, or `noClipGradBeforeUnscaleInAmpHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Deep Learning manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/deep-learning/scripts/check-deep-learning.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect model parameter dtypes, DataLoader split boundaries, mixed-precision configuration, and checkpoint restore paths before modifying training loops.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/deep-learning/scripts/check-deep-learning.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

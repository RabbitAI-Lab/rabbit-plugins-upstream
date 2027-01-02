# Deep Learning — Detailed Architecture Guide (Python / PyTorch 2 AMP (bfloat16/fp16), AdamW Decay Split, Grad Clipping & Atomic Checkpoints)

## 1. Numerical Stability, Mixed Precision & Parameter-Group Hygiene

- Prefer `torch.bfloat16` under `torch.amp.autocast` on Ampere+ GPUs (requiring `GradScaler(enabled=False)`), and enable `GradScaler(enabled=(amp_dtype == torch.float16))` strictly for fp16 to avoid silent underflow.
- Always call `scaler.unscale_(optimizer)` BEFORE `torch.nn.utils.clip_grad_norm_(model.parameters(), max_grad_norm)` so gradient norms are clipped on true unscaled magnitudes rather than scaled fp16 values.
- Split `AdamW` parameters into decay vs no-decay groups so 1D tensors (biases, `LayerNorm`/`RMSNorm` affine weights) receive `weight_decay=0.0`, preventing regularization drift in normalization layers.
- Clear gradients with `optimizer.zero_grad(set_to_none=True)` and divide loss by `grad_accum_steps` before `.backward()`, guarding every step with `torch.isfinite(loss)` so a corrupted batch never overwrites model weights.
- Keep loss reductions, softmax log-probabilities, and EMA weight updates in `torch.float32` even when forward matmuls run in `bfloat16`/`float16`.
- Wrap all validation and inference passes in `model.train(False)` plus `with torch.inference_mode():` so dropout disables, BatchNorm running stats freeze, and autograd graphs do not accumulate VRAM.
- Guard `DataLoader` pipelines with `pin_memory=True`, `persistent_workers=True`, explicit `worker_init_fn` seeds, and train/val split isolation before fitting any scalers or tokenizers.

## 2. Reproducibility, Schedule Discipline & Atomic Checkpointing

- Persist complete resumable training state — `model.state_dict()`, `optimizer.state_dict()`, `scaler.state_dict()`, `global_step`, `config`, and RNG states — and write to a temp file followed by atomic `Path.replace` so preemption never corrupts the last good checkpoint.
- Decouple learning-rate scheduling (linear warmup followed by cosine decay down to `min_lr_ratio * base_lr`) from epoch length by stepping on `global_step` (optimizer steps, not microbatches).
- Log scalar metrics (`train_loss`, `grad_norm`, `lr`, `tokens_per_sec`, `max_memory_allocated`) cleanly after each optimizer step using `.detach().item()` so GPU tensors never leak into Python history lists.
- Verify every new architecture with an intentional single-batch overfit smoke test (confirming loss drives near zero) before launching multi-hour distributed runs.
- Under DistributedDataParallel (DDP) / FSDP, wrap non-final gradient accumulation microsteps with `model.no_sync()` to eliminate redundant AllReduce synchronization traffic.
- Use `torch.compile(model)` only after validating eager numerical parity, and keep checkpoint saving on unwrapped `orig_mod.state_dict()` so weights stay portable across PyTorch versions.
- Load checkpoints with `weights_only=True` whenever restoring pure model weights to eliminate arbitrary pickle deserialization risks from untrusted artifact stores.

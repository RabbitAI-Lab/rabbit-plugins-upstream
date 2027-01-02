# Deep Learning — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `build_adamw` excludes biases and 1D normalization weights from `weight_decay` (`0.0`).
- [ ] Training loop runs `torch.amp.autocast` paired with `GradScaler`, calling `scaler.unscale_(optimizer)` before `clip_grad_norm_`.
- [ ] Every microbatch checks `torch.isfinite(loss)` before backward accumulation and clears grads via `optimizer.zero_grad(set_to_none=True)`.
- [ ] Validation/inference code wraps forward passes in `model.train(False)` and `torch.inference_mode()` with zero train/val scaler leakage.
- [ ] Checkpoints write to a `.tmp` sibling and commit via atomic `tmp_path.replace(path)` with optimizer, scaler, and step state included.

## 2. Runtime & Reliability Verification

- [ ] Single-batch overfit smoke test drives training loss monotonically toward zero with finite `grad_norm` across steps.
- [ ] Resume-from-checkpoint test restores `global_step`, `lr`, and optimizer momentum cleanly with zero loss spike on restart.
- [ ] Synthetic `NaN` loss injection triggers `FloatingPointError` without corrupting model weights or committing a bad checkpoint.

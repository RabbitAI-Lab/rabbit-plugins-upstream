"""Standalone pure-CPU INT8 ONNX stimulus encoder (onnxruntime + tokenizers, zero PyTorch)."""

from __future__ import annotations

import json
import math
import os
import time
from pathlib import Path
from typing import Any

from emotion_engine import DELTA_DIMS
from storage import get_default_model_dir

DEFAULT_HF_REPO_ID = "jiangsier/hemo-stimulus-mdeberta-v3-int8"
REQUIRED_MODEL_FILES: tuple[str, ...] = (
    "model_int8.onnx",
    "meta.json",
    "tokenizer.json",
)


def resolve_model_repo_id() -> str:
    return os.environ.get("AGENT_EMOTION_MODEL_REPO", "").strip() or DEFAULT_HF_REPO_ID


def is_model_downloaded(model_dir: str | Path | None = None) -> bool:
    target = Path(model_dir) if model_dir is not None else get_default_model_dir()
    return all((target / fname).is_file() for fname in REQUIRED_MODEL_FILES)


def ensure_model_downloaded(
    model_dir: str | Path | None = None,
    *,
    repo_id: str | None = None,
) -> Path:
    """Download the finalized INT8 ONNX bundle from Hugging Face into user runtime home if absent."""
    target = Path(model_dir) if model_dir is not None else get_default_model_dir()
    if is_model_downloaded(target):
        return target

    from huggingface_hub import snapshot_download

    target.mkdir(parents=True, exist_ok=True)
    hub_id = repo_id or resolve_model_repo_id()
    snapshot_download(
        repo_id=hub_id,
        local_dir=str(target),
        allow_patterns=[
            "model_int8.onnx",
            "meta.json",
            "tokenizer.json",
            "tokenizer_config.json",
            "export_report.json",
        ],
    )
    if not is_model_downloaded(target):
        raise RuntimeError(f"Model download incomplete under {target}")
    return target


def _clamp_delta(value: float) -> float:
    return max(-1.0, min(1.0, float(value)))


class StandaloneOnnxEmotionEncoder:
    """Pure-CPU ONNX Runtime stimulus encoder with zero PyTorch or transformers dependencies."""

    def __init__(
        self,
        model_dir: str | Path | None = None,
        *,
        intra_op_num_threads: int = 4,
    ) -> None:
        self.model_dir = Path(model_dir) if model_dir is not None else get_default_model_dir()
        self.intra_op_num_threads = intra_op_num_threads
        self._meta: dict[str, Any] | None = None
        self._tokenizer: Any = None
        self._session: Any = None

    def _ensure_loaded(self) -> None:
        if self._session is not None:
            return
        import onnxruntime as ort
        from tokenizers import Tokenizer

        resolved = ensure_model_downloaded(self.model_dir)
        self._meta = json.loads((resolved / "meta.json").read_text(encoding="utf-8"))
        max_len = int(self._meta.get("max_length", 192))

        tok = Tokenizer.from_file(str(resolved / "tokenizer.json"))
        if hasattr(tok, "enable_truncation"):
            tok.enable_truncation(max_length=max_len)
        self._max_len = max_len
        self._tokenizer = tok.compile() if hasattr(tok, "compile") else tok

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = self.intra_op_num_threads
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        self._session = ort.InferenceSession(
            str(resolved / "model_int8.onnx"),
            sess_options=opts,
            providers=["CPUExecutionProvider"],
        )

    def encode(
        self,
        user_text: str,
        *,
        prev_assistant_text: str = "",
        hours_since_last_turn: float = 0.0,
    ) -> dict[str, Any]:
        import numpy as np

        self._ensure_loaded()
        assert self._meta is not None
        t0 = time.perf_counter()

        prev = prev_assistant_text.strip()
        composed = f"{prev} [SEP] {user_text.strip()}" if prev else user_text.strip()
        enc = self._tokenizer.encode(composed)
        raw_ids = list(enc.ids)
        raw_mask = list(enc.attention_mask)
        if len(raw_ids) > self._max_len:
            # Preserve trailing special [SEP] token when truncating
            raw_ids = [*raw_ids[: self._max_len - 1], raw_ids[-1]]
            raw_mask = raw_mask[: self._max_len]
        ids = np.array([raw_ids], dtype=np.int64)
        mask = np.array([raw_mask], dtype=np.int64)
        dt_arr = np.array([[math.log1p(max(0.0, float(hours_since_last_turn)))]], dtype=np.float32)

        reg_out, gate_prob, cue_prob = self._session.run(
            None,
            {
                "input_ids": ids,
                "attention_mask": mask,
                "dt_feat": dt_arr,
            },
        )

        raw_preds = [float(x) for x in reg_out[0]]
        g_probs = [float(x) for x in gate_prob[0]]
        c_probs = [float(x) for x in cue_prob[0]]

        if self._meta.get("has_gate_head", True):
            g_thrs = [float(x) for x in self._meta.get("gate_thresholds", [0.35] * 6)]
            floor = float(self._meta.get("magnitude_floor", 0.05))
            gated = [
                round(_clamp_delta(v), 4) if (gp >= gt and abs(v) >= floor) else 0.0
                for v, gp, gt in zip(raw_preds, g_probs, g_thrs, strict=True)
            ]
        else:
            gated = [round(_clamp_delta(v), 4) for v in raw_preds]

        delta = dict(zip(DELTA_DIMS, gated, strict=True))
        c_thr = float(self._meta.get("cue_threshold", 0.60))
        signal_cues = list(self._meta.get("signal_cues") or [])
        has_non_neutral = any(abs(v) > 0.0 for v in gated)
        observed_signals: list[str] = []
        if has_non_neutral:
            for cue_name, prob in zip(signal_cues, c_probs, strict=True):
                if prob >= c_thr:
                    observed_signals.append(cue_name)

        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return {
            "delta": delta,
            "observed_signals": observed_signals,
            "gate_probabilities": {
                k.replace("_delta", ""): round(p, 4)
                for k, p in zip(DELTA_DIMS, g_probs, strict=True)
            },
            "cue_probabilities": {
                k: round(p, 4) for k, p in zip(signal_cues, c_probs, strict=True)
            },
            "latency_ms": latency_ms,
        }

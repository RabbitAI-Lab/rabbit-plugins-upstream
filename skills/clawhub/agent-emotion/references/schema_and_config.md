# Output JSON Schema & Configuration Reference

## 1. `encode` Structured JSON Output

```json
{
  "ok": true,
  "profile": {
    "name": "Luna",
    "preset": "warm",
    "is_default": true,
    "turn_index": 4
  },
  "language": {
    "detected": "zh",
    "explanation_language": "zh",
    "fallback_applied": false
  },
  "hours_since_last_turn": 1.25,
  "stimulus_delta": {
    "dopamine_delta": 0.42,
    "cortisol_delta": -0.21,
    "oxytocin_delta": 0.51,
    "arousal_delta": 0.0,
    "attachment_gap_delta": -0.38,
    "self_worth_delta": 0.35
  },
  "observed_signals": ["warm_positive_cue"],
  "emotion_indices": {
    "dopamine": 0.7421,
    "cortisol": 0.1184,
    "oxytocin": 0.7953,
    "arousal": 0.3912,
    "attachment_gap": 0.0,
    "self_worth": 0.7796
  },
  "relational_indices": {
    "bond_intimacy": 0.2412,
    "guardedness": 0.0725,
    "romantic_pull": 0.0984
  },
  "relational_delta": {
    "bond_intimacy": 0.0212,
    "guardedness": -0.0075,
    "romantic_pull": 0.0184
  },
  "relational_oxytocin_boost": 0.016,
  "drive": {
    "code": "warm_engagement",
    "label": "温暖陪伴"
  },
  "emotion_explanation": "...",
  "impulse_explanation": "...",
  "state_explanation": "...",
  "relational_explanation": "...",
  "response_guidance": "...",
  "encoder_latency_ms": 9.1
}
```

## 2. Supported Languages

- Native deterministic explanations & guidance (`<1 ms`, zero LLM calls): **`en`**, **`zh`**, **`ja`**.
- Any other detected language (e.g., Korean, Spanish, French, German, Russian, Arabic) automatically falls back to **`en`** with `"fallback_applied": true`.

## 3. Optional Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `AGENT_EMOTION_HOME` | `~/.agent-emotion` | Directory for `agent_emotion.db` and downloaded ONNX model |
| `AGENT_EMOTION_MODEL_REPO` | `jiangsier/hemo-stimulus-mdeberta-v3-int8` | Hugging Face Hub repo ID for the INT8 ONNX model |
| `HF_ENDPOINT` | `https://huggingface.co` | Optional mirror endpoint for model download |
| `PIP_INDEX_URL` | PyPI default | Optional package mirror for `setup.sh` / `bootstrap.py` |

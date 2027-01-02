# Agent Emotion Skill

A completely standalone, pure-CPU **Agent Skill** for 6-dimensional homeostatic emotion
perception, persistent multi-profile emotional state tracking (SQLite), and deterministic
trilingual (`en` / `zh` / `ja`, fallback `en`) emotion explanation.

- **Zero dependency on parent repository**: Copy `skill/agent-emotion/` anywhere and run it independently.
- **Zero PyTorch / zero LLM cost at runtime**: Powered by [`jiangsier/hemo-stimulus-mdeberta-v3-int8`](https://huggingface.co/jiangsier/hemo-stimulus-mdeberta-v3-int8) (`onnxruntime` + Rust `tokenizers`, 322.8 MB INT8 ONNX, ~9 ms CPU p50).
- **Safe user-scoped persistence**: Virtual environment lives inside `.venv/`; SQLite database (`agent_emotion.db`) and downloaded ONNX model live in `~/.agent-emotion/` (overrideable via `AGENT_EMOTION_HOME`), so upgrading the skill folder never erases user Emotion Profiles.

## Quick Setup

```bash
bash scripts/setup.sh
```

Then create your first Emotion Profile (automatically set as default):

```bash
.venv/bin/python scripts/agent_emotion.py profile create --name Luna --preset warm
```

Encode and explain a message using the default profile:

```bash
.venv/bin/python scripts/agent_emotion.py encode --text "Thank you so much for staying up with me tonight!"
```

See [SKILL.md](./SKILL.md) for the complete Agent Skill prompt, natural-language profile
intent rules, CLI reference, and JSON output contract.

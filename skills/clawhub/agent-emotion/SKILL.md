---
name: agent-emotion
description: >-
  Standalone 6D homeostatic emotion + 3D zero-decay relational ledger skill powered
  by a local pure-CPU INT8 ONNX model (jiangsier/hemo-stimulus-mdeberta-v3-int8).
  Use when an agent needs persistent cross-turn emotional state, structured emotion
  indices and explanations (en/zh/ja, fallback en), or named Emotion Profiles.
---

# Agent Emotion

Self-contained pure-CPU emotional perception and stateful homeostatic memory skill.
Resolve all relative paths below against the directory containing this `SKILL.md` (`<SKILL_DIR>`).

## Quick Hot Path (Normal Turns)

1. **Preflight check once per session**:
   - If `<SKILL_DIR>/.venv/bin/python` does **not** exist, **STOP and read `references/setup_and_onboarding.md`** to run first-time installation and onboarding.
   - Otherwise run a lightweight status preflight:
     ```bash
     "<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" status
     ```
   - If `status` returns `"model_ready": false` or `"needs_first_profile": true`, **STOP and read `references/setup_and_onboarding.md`** to finish setup/onboarding before encoding.
2. **Encode & explain an incoming user turn** (uses the default Emotion Profile automatically when `--profile` is omitted):
   ```bash
   "<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" encode \
     --text "<USER_MESSAGE>"
   ```
   - Optional flags: `--profile "<NAME>"`, `--prev-assistant "<TEXT>"`, `--lang auto|en|zh|ja`, `--hours-elapsed <FLOAT>`.
   - If `encode` returns `"needs_first_profile": true`, **read `references/setup_and_onboarding.md`** and complete onboarding first.
3. **Optionally record your reply** (stores context for next turn + gentle settling):
   ```bash
   "<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" record-reply \
     --text "<ASSISTANT_REPLY>"
   ```
4. **Respond using the JSON result**:
   - Return structured `emotion_indices` (6D fast mood), `relational_indices` (3D zero-decay bond/guardedness/romantic pull), `stimulus_delta`, `drive`, `emotion_explanation`, and `response_guidance` in `language.explanation_language` (`en`/`zh`/`ja`, auto-fallback to `en`).
   - When replying in character, let `response_guidance` shape tone naturally without reciting raw numbers unless asked.

## Profile Commands (Quick Reference)

- List profiles: `agent_emotion.py profile list`
- Inspect default (or named) profile: `agent_emotion.py profile get [--name "<NAME>"]`
- Create profile: `agent_emotion.py profile create --name "<NAME>" [--preset balanced|warm|direct|sensitive] [--description "<DESC>"] [--set-default]`
- Switch default only: `agent_emotion.py profile set-default --name "<NAME>"`

## Progressive References (Load Only When Needed)

- **First-time install, missing `.venv` / model, or `needs_first_profile: true`** → read [references/setup_and_onboarding.md](./references/setup_and_onboarding.md)
- **Natural-language profile creation/switching rules, presets, reset/delete** → read [references/profile_management.md](./references/profile_management.md)
- **Full JSON output schema and optional environment variables** → read [references/schema_and_config.md](./references/schema_and_config.md)

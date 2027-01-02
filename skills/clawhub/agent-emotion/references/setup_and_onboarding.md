# Setup & First-Profile Onboarding

Read this file only when `<SKILL_DIR>/.venv` is missing, `status` reports `"model_ready": false`, or `needs_first_profile` is `true`.

## 1. Automatic First-Time Installation

Run the idempotent setup script (macOS / Linux):

```bash
bash "<SKILL_DIR>/scripts/setup.sh"
```

Or on Windows / cross-platform Python:

```bash
python3 "<SKILL_DIR>/scripts/bootstrap.py"
```

### What Bootstrap Performs
1. Creates an isolated virtual environment at `<SKILL_DIR>/.venv`.
2. Installs minimal pure-CPU packages from `<SKILL_DIR>/requirements.txt` (`onnxruntime`, `tokenizers`, `huggingface_hub`, `numpy` — no PyTorch or `transformers`).
3. Downloads `jiangsier/hemo-stimulus-mdeberta-v3-int8` (322.8 MB INT8 ONNX) into `~/.agent-emotion/models/hemo-stimulus-mdeberta-v3-int8` (respects `HF_ENDPOINT` and `AGENT_EMOTION_HOME`).
4. Creates and initializes the SQLite database at `~/.agent-emotion/agent_emotion.db`.

To verify readiness afterwards:

```bash
"<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" status
```

## 2. Mandatory First-Profile Onboarding

Whenever `setup.sh` or `status` returns `"needs_first_profile": true` (0 profiles exist):

1. Do **not** silently invent a profile unless the user explicitly asked you to choose one.
2. Ask the user to create their **first Emotion Profile**:
   - **Name** (required, e.g., `Luna`, `WorkBuddy`, `Companion`)
   - **Personality preset** (optional, defaults to `balanced`):
     - `balanced` — steady emotional rhythm and balanced relational growth
     - `warm` — affectionate, trust-forward, warms up quickly
     - `direct` — independent, composed, slow relational shift, firm boundaries
     - `sensitive` — deeply perceptive, imprints both tenderness and hurt vividly
   - **Short description** (optional)
3. Run:
   ```bash
   "<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" \
     profile create --name "<NAME>" --preset "<PRESET>" --description "<DESC>"
   ```
4. The first profile is **automatically set as the default profile** (`"became_default": true`). Subsequent `encode` calls without `--profile` will use its persisted state automatically.

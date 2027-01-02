# Natural-Language Emotion Profile Management

Read this file when the user asks to create, switch, inspect, reset, or delete Emotion Profiles.

## 1. Create a New Profile (Deciding Whether to Switch Default)

Infer from the user's natural-language wording whether to switch the default profile:

- **Create AND switch default (`--set-default`)** when the user implies immediate use:
  - *"Create a warm profile called Aria and switch to it"*
  - *"Start fresh with a sensitive profile named Yuki"*
  - *"Make a new companion called Kai and use it from now on"*
  ```bash
  "<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" \
    profile create --name "<NAME>" --preset "<PRESET>" --description "<DESC>" --set-default
  ```
- **Create WITHOUT switching default (omit `--set-default`)** when the user wants to keep their current default active:
  - *"Add a direct profile named Alex for later, keep my current default"*
  - *"Create another profile called Coach without switching"*
  ```bash
  "<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" \
    profile create --name "<NAME>" --preset "<PRESET>" --description "<DESC>"
  ```
- If the user's intent on switching default is genuinely ambiguous when creating an additional profile, ask briefly whether to make the new profile the default.

## 2. Switch Default Profile Without Creating a New Profile

When the user wants to switch to an existing profile:
- *"Switch default emotion profile to Alex"* / *"Use Yuki by default"*

```bash
"<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" \
  profile set-default --name "<EXISTING_NAME>"
```

## 3. Personality Presets (Fast Baseline + Slow Relational Conversion Rates)

| Preset | Character | Slow Relational Behavior |
| :--- | :--- | :--- |
| `balanced` | Grounded, moderate sensitivity | Steady bond growth and proportional caution/recovery |
| `warm` | Affectionate, trust-forward | Builds closeness quickly, forgives minor friction readily |
| `direct` | Composed, independent, firm boundaries | Slow to shift either way; low clinginess |
| `sensitive` | Vividly responsive to tone & subtext | Imprints both warmth and hurt deeply; needs sincere repair to melt guardedness |

## 4. Reset & Delete

```bash
# Reset fast 6D mood to baseline while keeping accumulated 3D slow relational history
"<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" \
  profile reset --name "<NAME>"

# Reset BOTH fast 6D mood and 3D slow relational ledger back to day-1 initial values
"<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" \
  profile reset --name "<NAME>" --include-relational

# Delete a profile (if default is deleted, the most recently updated remaining profile becomes default)
"<SKILL_DIR>/.venv/bin/python" "<SKILL_DIR>/scripts/agent_emotion.py" \
  profile delete --name "<NAME>"
```

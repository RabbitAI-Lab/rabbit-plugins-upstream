# CLI reference

Install: `curl -fsSL https://cli.inference.sh | sh`

## Global

| Command | Action |
|---|---|
| `belt help` | Help |
| `belt version` | CLI version |
| `belt update` | Update to latest |
| `belt login` | Log in |
| `belt me` | Current user |

## Apps: list and search

| Command | Action |
|---|---|
| `belt app list` | Your deployed apps; also browses the public store |
| `belt app list --search <query>` | Search in your apps |
| `belt app search <query>` | Search shortcut (your apps and the store) |
| `belt app list --category <cat>` | Filter: image, video, audio, text, other |
| `belt app list --featured` | Featured apps |
| `belt app list --new` | Newest first |
| `belt app list --page <n>` | Page n |
| `belt app list -l` | Detail table |
| `belt app list --save <file>` | Write to JSON file |
| `belt app get <app>` | App details |
| `belt app get <app> --json` | App details as JSON |

## Apps: run

| Command | Action |
|---|---|
| `belt app run <app> --input <file>` | Run with input file |
| `belt app run <app> --input '<json>'` | Run with JSON string |
| `belt app run <app> --input <file> --no-wait` | Submit, do not wait |
| `belt app sample <app>` | Print sample input |
| `belt app sample <app> --save <file>` | Write sample to file |

## Tasks

| Command | Action |
|---|---|
| `belt task get <task-id>` | Status and result |
| `belt task get <task-id> --json` | Same, as JSON |
| `belt task get <task-id> --save <file>` | Write result to file |

## App development

| Command | Action |
|---|---|
| `belt app init` | New app, interactive |
| `belt app init <name>` | New app with a name |
| `belt app test --input <file>` | Local test |
| `belt app deploy` | Deploy |
| `belt app deploy --dry-run` | Validate only |
| `belt app pull <id>` | Download app source |
| `belt app pull --all` | Download source of all your apps |

## Environment variables

| Variable | Meaning |
|---|---|
| `INFERENCE_API_KEY` | API key; overrides config; the SDKs read the same variable |
| `INFSH_API_KEY` | Deprecated fallback; older belt versions read only this |

## Shell completions

```bash
# Bash
belt completion bash > /etc/bash_completion.d/infsh

# Zsh
belt completion zsh > "${fpath[1]}/_infsh"

# Fish
belt completion fish > ~/.config/fish/completions/infsh.fish
```

## App id format

Format: `namespace/app-name`. Pin a version with `namespace/app-name@version`.

| Id | App |
|---|---|
| `falai/flux-dev-lora` | fal.ai FLUX 2 Dev |
| `google/veo-3-1` | Google Veo 3 |
| `infsh/sdxl` | inference.sh SDXL |
| `bytedance/seedance-2-0` | ByteDance Seedance 2.0 |
| `bytedance/seedance-2-0-fast` | ByteDance Seedance 2.0 Fast |
| `xai/grok-imagine-image` | xAI Grok |

## Docs

- [CLI setup](https://inference.sh/docs/extend/cli-setup)
- [Running apps](https://inference.sh/docs/apps/running)
- [Creating an app](https://inference.sh/docs/extend/creating-app)
- [Deploying](https://inference.sh/docs/extend/deploying)

# CLI Reference

Install: `curl -fsSL https://cli.inference.sh | sh`

## Global

`belt help`, `belt version`, `belt update` (to latest), `belt login`, `belt me` (current user).

## Apps

| Command | Action |
|---|---|
| `belt app list` | Your deployed apps and the public store |
| `belt app list --search <query>` | Search own apps |
| `belt app search <query>` | Search (shortcut; also searches the store) |
| `belt app list -l` | Detailed table |
| `belt app list --category <cat>` | Filter: image, video, audio, text, other |
| `belt app list --featured` | Featured apps |
| `belt app list --new` | Newest first |
| `belt app list --page <n>` | Page n |
| `belt app list --save <file>` | Save as JSON |
| `belt app get <app>` | App details |
| `belt app get <app> --json` | App details as JSON |

## Execution

| Command | Action |
|---|---|
| `belt app run <app> --input <file>` | Run with an input file |
| `belt app run <app> --input '<json>'` | Inline JSON input |
| `belt app run <app> --input <file> --no-wait` | Return before completion |
| `belt app sample <app>` | Print sample input |
| `belt app sample <app> --save <file>` | Save sample input |

## Tasks

`belt task get <task-id>` prints status and result. Add `--json` for JSON or `--save <file>` to save the result.

## Development

| Command | Action |
|---|---|
| `belt app init` | New app (interactive) |
| `belt app init <name>` | New app with a name |
| `belt app test --input <file>` | Test locally |
| `belt app deploy` | Deploy |
| `belt app deploy --dry-run` | Validate only |
| `belt app pull <id>` / `--all` | Get source of one app / all own apps |

## Environment variables

| Variable | Meaning |
|---|---|
| `INFERENCE_API_KEY` | API key; overrides config; the SDKs read it too |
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

Examples: `falai/flux-dev-lora` (fal.ai FLUX 2 Dev), `google/veo-3-1` (Google Veo 3), `infsh/sdxl` (inference.sh SDXL), `bytedance/seedance-2-0`, `bytedance/seedance-2-0-fast` (ByteDance Seedance 2.0 / Fast), `xai/grok-imagine-image` (xAI Grok).

## Documentation

https://inference.sh/docs/extend/cli-setup, https://inference.sh/docs/apps/running, https://inference.sh/docs/extend/creating-app, https://inference.sh/docs/extend/deploying

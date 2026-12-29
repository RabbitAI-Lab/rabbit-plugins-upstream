# CLI Command Reference

## Prerequisites

| App type | Tool | Install |
|---|---|---|
| Python | uv (required) | macOS/Linux: `curl -LsSf https://astral.sh/uv/install.sh \| sh`. Windows: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 \| iex"` |
| Node.js | Node.js v20+ (required) | fnm: `curl -fsSL https://fnm.vercel.app/install \| bash` then `fnm install 22`. nvm: `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.0/install.sh \| bash` then `nvm install 22` |

Hardware: CPU apps run on any machine. GPU apps need an NVIDIA CUDA GPU.

Install belt: `curl -fsSL https://cli.inference.sh | sh`, then `belt login`. `belt me` shows the current user.

## App commands

```bash
belt app init my-app              # Python (default), non-interactive
belt app init my-app --lang node  # Node.js, non-interactive
belt app init                     # interactive
belt app test                     # input.json
belt app test --input '{"k":"v"}' # inline JSON
belt app test --input in.json     # input file
belt app test --save-example      # write sample input.json
belt app deploy                   # deploy current directory
belt app deploy --dry-run         # validate only
belt app run user/app --input input.json
belt app run user/app@version --input '{"prompt": "hello"}'
belt app sample user/app [--save input.json]
belt app list                     # own apps, or browse the store
belt app list -l                  # detailed
belt app list --featured
belt app list --category image
belt app get user/app [--json]    # info and schemas
belt app pull [id]
belt app pull --all [--force]     # --force overwrites
belt app credentials list         # credential keys valid in inf.yml
```

## General commands

`belt help`, `belt [command] --help`, `belt version`, `belt update`, `belt completion bash` (bash/zsh/fish).

## Environment variables

| Variable | Meaning |
|---|---|
| `INFERENCE_API_KEY` | API key. Overrides the config file. The SDKs read the same variable |
| `INFSH_API_KEY` | Deprecated fallback. Older belt versions read only this one |

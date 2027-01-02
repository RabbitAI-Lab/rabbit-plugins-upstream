# Env Key Diff (env-key-diff)

[English](#english) | [中文](#中文)

## English

Compare variable names between a .env file and a .env.example template to find missing or extra configuration before deployment. The tool prints key names only, never their values.

This is an agent skill and a command-line tool written entirely with the Python 3 standard library. No third-party packages are required.

## 中文

对比 .env 与 .env.example 中的环境变量键名，在开发或部署前发现遗漏和多余的配置。仅输出键名，不输出变量值。

本项目可用作 AI Agent Skill，也可直接作为命令行工具使用。仅依赖 Python 3 标准库，无需安装第三方包。

## Quick start / 快速开始

Install the skill from this repository with the skills CLI:

```bash
npx skills add ruslaimob/env-key-diff-skill
```

To use the command-line script directly, download the source archive of this repository from its GitHub page and unpack it, then run the commands below from the unpacked folder.

```bash
tmp=$(mktemp -d)
printf 'APP_ENV=dev\nDATABASE_URL=example\n' > "$tmp/demo.env"
printf 'APP_ENV=\nAPI_KEY=\n' > "$tmp/demo.env.example"
python3 scripts/env_key_diff.py "$tmp/demo.env" "$tmp/demo.env.example"
rm -rf "$tmp"
```

To use it with an AI agent, copy this repository into your agent's skills directory as env-key-diff (for example, Claude Code's ~/.claude/skills/env-key-diff). The agent instructions are in [SKILL.md](SKILL.md).

作为 AI Agent 技能使用时，将本仓库复制到 Agent 的技能目录，命名为 env-key-diff（例如 Claude Code 的 ~/.claude/skills/env-key-diff）。详细中文说明见 [中文快速上手手册](references/中文快速上手手册.md)。

## CLI usage / 命令行用法

Usage / 用法:

    python3 scripts/env_key_diff.py LEFT_FILE RIGHT_FILE [--json]

- LEFT_FILE, RIGHT_FILE: the two files to compare. / 要对比的两个文件。
- --json: print machine-readable JSON. / 输出 JSON。

Exit codes / 退出码:
- 0: key names are identical / 键名完全一致
- 1: key differences found / 存在键名差异
- 2: a file was not found / 文件不存在

```bash
# Compare actual configuration with the template / 对比实际配置与模板
python3 scripts/env_key_diff.py .env .env.example

# JSON output for scripts and CI / 用于脚本和 CI 的 JSON 输出
python3 scripts/env_key_diff.py .env .env.example --json
```

Show help / 查看帮助:

```bash
python3 scripts/env_key_diff.py --help
```

Supports UTF-8 KEY=VALUE lines, an optional export prefix, and comment lines starting with #. Only key names are compared, not values. Never commit real .env files. / 支持 UTF-8 的 KEY=VALUE、可选的 export 前缀及整行注释。仅比较键名，不比较值。请勿提交真实的 .env 文件。

## Tests / 测试

Run from the repository root / 在仓库根目录运行：

```bash
python3 -B -m unittest discover -s tests -v
```

## License / 许可证

Released under the [MIT License](LICENSE). Copyright (c) 2027 Xiaopeng Wei / ruslaimob.

本项目采用 [MIT 许可证](LICENSE) 开源。

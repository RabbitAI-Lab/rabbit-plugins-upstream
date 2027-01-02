# Chinese De-AI Checker Lite (中文去AI味体检)

[English](#english) | [中文](#中文)

## English

Score how template-like a piece of Chinese writing reads (0-100), list cliches, repeated openings and parallel patterns, and give itemised rewrite suggestions plus an HTML score card.

This is an agent skill and a command-line tool written with the Python 3 standard library only. It runs locally on your computer and needs no third-party packages.

## 中文

给中文文案做去AI味体检打分，点名套话、重复开头和排比三段式，给出逐条改写建议，可生成 HTML 分数卡。

本项目可用作 AI Agent Skill，也可直接作为命令行工具使用。仅使用 Python 3 标准库，在你自己的电脑上本地运行，无需安装第三方包。

## Quick start / 快速开始

Install the skill from this repository with the skills CLI:

```bash
npx skills add ruslaimob/cn-deai-checker-lite-skill
```

To use the command-line script directly, download the source archive of this repository from its GitHub page and unpack it, then run the commands below from the unpacked folder.

```bash
python3 scripts/deai_check.py examples/sample-ai-text.txt
```

To use it with an AI agent, copy this repository into your agent's skills directory as cn-deai-checker-lite (for example, Claude Code's ~/.claude/skills/cn-deai-checker-lite). The agent instructions are in [SKILL.md](SKILL.md).

作为 AI Agent 技能使用时，将本仓库复制到 Agent 的技能目录，命名为 cn-deai-checker-lite（例如 Claude Code 的 ~/.claude/skills/cn-deai-checker-lite）。详细中文说明见 [中文快速上手手册](references/中文快速上手手册.md)。

## Tests / 测试

Run from the repository root / 在仓库根目录运行：

```bash
python3 -B -m unittest discover -s tests -v
```

## License / 许可证

Released under the [MIT License](LICENSE). Copyright (c) 2027 Xiaopeng Wei / ruslaimob.

本项目采用 [MIT 许可证](LICENSE) 开源。

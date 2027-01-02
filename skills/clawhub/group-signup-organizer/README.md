# Group Signup Organizer (群接龙报名名单整理)

[English](#english) | [中文](#中文)

## English

Turn messy WeChat group signup text into a clean list or CSV: extract names, phone numbers and notes, and flag duplicate signups and entries without a phone number.

This is an agent skill and a command-line tool written with the Python 3 standard library only. It runs locally on your computer and needs no third-party packages.

## 中文

把微信群接龙、活动报名的文字整理成整齐名单或表格，提取姓名、手机号和备注，标出重复报名和漏写手机号的人。

本项目可用作 AI Agent Skill，也可直接作为命令行工具使用。仅使用 Python 3 标准库，在你自己的电脑上本地运行，无需安装第三方包。

## Quick start / 快速开始

Install the skill from this repository with the skills CLI:

```bash
npx skills add ruslaimob/group-signup-organizer-skill
```

To use the command-line script directly, download the source archive of this repository from its GitHub page and unpack it, then run the commands below from the unpacked folder.

```bash
python3 scripts/group_signup_organizer.py 接龙.txt -o 名单.csv
```

To use it with an AI agent, copy this repository into your agent's skills directory as group-signup-organizer (for example, Claude Code's ~/.claude/skills/group-signup-organizer). The agent instructions are in [SKILL.md](SKILL.md).

作为 AI Agent 技能使用时，将本仓库复制到 Agent 的技能目录，命名为 group-signup-organizer（例如 Claude Code 的 ~/.claude/skills/group-signup-organizer）。详细中文说明见 [中文快速上手手册](references/中文快速上手手册.md)。

## Tests / 测试

Run from the repository root / 在仓库根目录运行：

```bash
python3 -B -m unittest discover -s tests -v
```

## License / 许可证

Released under the [MIT License](LICENSE). Copyright (c) 2027 Xiaopeng Wei / ruslaimob.

本项目采用 [MIT 许可证](LICENSE) 开源。

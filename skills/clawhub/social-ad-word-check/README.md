# Social Ad Word Check (发文前违禁词自查)

[English](#english) | [中文](#中文)

## English

Check Chinese social-media and ad copy before posting for absolute or exaggerated wording, showing line, column, matched term and a safer suggestion. For self-review only; not a platform moderation decision.

This is an agent skill and a command-line tool written with the Python 3 standard library only. It runs locally on your computer and needs no third-party packages.

## 中文

发小红书、公众号或商品详情前，自查文案里的绝对化用语和夸张承诺，标出位置并给出更稳妥的替换建议。仅供自查，不代表平台审核结论。

本项目可用作 AI Agent Skill，也可直接作为命令行工具使用。仅使用 Python 3 标准库，在你自己的电脑上本地运行，无需安装第三方包。

## Quick start / 快速开始

Install the skill from this repository with the skills CLI:

```bash
npx skills add ruslaimob/social-ad-word-check-skill
```

To use the command-line script directly, download the source archive of this repository from its GitHub page and unpack it, then run the commands below from the unpacked folder.

```bash
python3 scripts/social_ad_word_check.py 文案.txt
```

To use it with an AI agent, copy this repository into your agent's skills directory as social-ad-word-check (for example, Claude Code's ~/.claude/skills/social-ad-word-check). The agent instructions are in [SKILL.md](SKILL.md).

作为 AI Agent 技能使用时，将本仓库复制到 Agent 的技能目录，命名为 social-ad-word-check（例如 Claude Code 的 ~/.claude/skills/social-ad-word-check）。详细中文说明见 [中文快速上手手册](references/中文快速上手手册.md)。

## Tests / 测试

Run from the repository root / 在仓库根目录运行：

```bash
python3 -B -m unittest discover -s tests -v
```

## License / 许可证

Released under the [MIT License](LICENSE). Copyright (c) 2027 Xiaopeng Wei / ruslaimob.

本项目采用 [MIT 许可证](LICENSE) 开源。

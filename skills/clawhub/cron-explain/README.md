# Cron Expression Explainer (cron-explain)

[English](#english) | [中文](#中文)

## English

Validate a standard five-field cron expression, explain it in Chinese and English, and calculate the next run times.

This is an agent skill and a command-line tool written entirely with the Python 3 standard library. No third-party packages are required.

## 中文

校验标准五字段 Cron 定时表达式，用中文和英文解释其含义，并计算接下来的运行时间。

本项目可用作 AI Agent Skill，也可直接作为命令行工具使用。仅依赖 Python 3 标准库，无需安装第三方包。

## Quick start / 快速开始

Install the skill from this repository with the skills CLI:

```bash
npx skills add ruslaimob/cron-explain-skill
```

To use the command-line script directly, download the source archive of this repository from its GitHub page and unpack it, then run the commands below from the unpacked folder.

```bash
python3 scripts/cron_explain.py '*/15 9-18 * * 1-5' --next 3 --from '2027-01-04 08:00'
```

To use it with an AI agent, copy this repository into your agent's skills directory as cron-explain (for example, Claude Code's ~/.claude/skills/cron-explain). The agent instructions are in [SKILL.md](SKILL.md).

作为 AI Agent 技能使用时，将本仓库复制到 Agent 的技能目录，命名为 cron-explain（例如 Claude Code 的 ~/.claude/skills/cron-explain）。详细中文说明见 [中文快速上手手册](references/中文快速上手手册.md)。

## CLI usage / 命令行用法

Usage / 用法:

    python3 scripts/cron_explain.py EXPR [--next N] [--from 'YYYY-MM-DD HH:MM'] [--json]

- EXPR: five fields — minute, hour, day of month, month, day of week. Wrap it in quotes. / 五字段：分、时、日、月、周，请加引号。
- --next N: show the next N run times. / 显示接下来 N 次运行时间。
- --from 'YYYY-MM-DD HH:MM': starting time; defaults to now. / 起始时间，默认为当前时间。
- --json: print JSON. / 输出 JSON。

```bash
# Explain an expression / 解释表达式
python3 scripts/cron_explain.py '0 12 * * *'

# Next three runs / 接下来三次运行时间
python3 scripts/cron_explain.py '0 9 * * 1-5' --next 3

# JSON output / JSON 输出
python3 scripts/cron_explain.py '0 0 1 1 *' --json --next 1
```

Show help / 查看帮助:

```bash
python3 scripts/cron_explain.py --help
```

Supports *, comma lists, ranges, and steps. Both 0 and 7 mean Sunday. Six- or seven-field expressions with seconds or years are not supported. / 支持 *、逗号列表、范围和步长；0 和 7 均表示周日。不支持含秒或年份的六字段、七字段表达式。

## Tests / 测试

Run from the repository root / 在仓库根目录运行：

```bash
python3 -B -m unittest discover -s tests -v
```

## License / 许可证

Released under the [MIT License](LICENSE). Copyright (c) 2027 Xiaopeng Wei / ruslaimob.

本项目采用 [MIT 许可证](LICENSE) 开源。

# Excel/CSV Doctor (表格医生)

[English](#english) | [中文](#中文)

## English

Health-check and clean messy CSV/TSV tables exported from Excel or WPS: detect encoding and delimiter, report blank rows, duplicates, outliers and inconsistent date/amount formats, then write a cleaned copy without touching the original.

This is an agent skill and a command-line tool written with the Python 3 standard library only. It runs locally on your computer and needs no third-party packages.

## 中文

把 Excel/WPS 导出的 CSV 表格先体检再清洗：找出空行、重复行、乱码和日期金额格式不统一的地方，另存一份干净表格，原文件不动。

本项目可用作 AI Agent Skill，也可直接作为命令行工具使用。仅使用 Python 3 标准库，在你自己的电脑上本地运行，无需安装第三方包。

## Quick start / 快速开始

Install the skill from this repository with the skills CLI:

```bash
npx skills add ruslaimob/excel-csv-doctor-skill
```

To use the command-line script directly, download the source archive of this repository from its GitHub page and unpack it, then run the commands below from the unpacked folder.

```bash
python3 scripts/table_doctor.py check examples/messy-sales.csv
```

To use it with an AI agent, copy this repository into your agent's skills directory as excel-csv-doctor (for example, Claude Code's ~/.claude/skills/excel-csv-doctor). The agent instructions are in [SKILL.md](SKILL.md).

作为 AI Agent 技能使用时，将本仓库复制到 Agent 的技能目录，命名为 excel-csv-doctor（例如 Claude Code 的 ~/.claude/skills/excel-csv-doctor）。详细中文说明见 [中文快速上手手册](references/中文快速上手手册.md)。

## Tests / 测试

Run from the repository root / 在仓库根目录运行：

```bash
python3 -B -m unittest discover -s tests -v
```

## License / 许可证

Released under the [MIT License](LICENSE). Copyright (c) 2027 Xiaopeng Wei / ruslaimob.

本项目采用 [MIT 许可证](LICENSE) 开源。

# SRT Subtitle Shifter (srt-shift)

[English](#english) | [中文](#中文)

## English

Shift all timestamps in an SRT subtitle file forward or backward by a given number of milliseconds. Positive values delay subtitles; negative values move them earlier. Timestamps before zero are clamped to 00:00:00,000.

This is an agent skill and a command-line tool written entirely with the Python 3 standard library. No third-party packages are required.

## 中文

将 SRT 字幕文件中的全部时间戳按毫秒整体提前或延后。正数表示延后，负数表示提前；早于零点的时间会调整为 00:00:00,000。适合视频剪辑和字幕校准。

本项目可用作 AI Agent Skill，也可直接作为命令行工具使用。仅依赖 Python 3 标准库，无需安装第三方包。

## Quick start / 快速开始

Install the skill from this repository with the skills CLI:

```bash
npx skills add ruslaimob/srt-shift-skill
```

To use the command-line script directly, download the source archive of this repository from its GitHub page and unpack it, then run the commands below from the unpacked folder.

```bash
python3 scripts/srt_shift.py sample.srt --shift-ms 1500 -o output.srt
```

To use it with an AI agent, copy this repository into your agent's skills directory as srt-shift (for example, Claude Code's ~/.claude/skills/srt-shift). The agent instructions are in [SKILL.md](SKILL.md).

作为 AI Agent 技能使用时，将本仓库复制到 Agent 的技能目录，命名为 srt-shift（例如 Claude Code 的 ~/.claude/skills/srt-shift）。详细中文说明见 [中文快速上手手册](references/中文快速上手手册.md)。

## CLI usage / 命令行用法

Usage / 用法:

    python3 scripts/srt_shift.py INPUT --shift-ms N [-o OUTPUT]

- INPUT: input SRT file (UTF-8 or UTF-8 with BOM). / 输入字幕文件。
- --shift-ms N: required integer offset in milliseconds. / 必填，平移毫秒数。
- -o OUTPUT: optional output file; defaults to standard output. Choose a different filename to keep the original. / 可选输出文件；省略时输出到标准输出。请使用不同的文件名以保留原文件。

```bash
# Delay subtitles by 1.5 seconds / 字幕延后 1.5 秒
python3 scripts/srt_shift.py input.srt --shift-ms 1500 -o delayed.srt

# Move subtitles 500 ms earlier and print to stdout / 字幕提前 500 毫秒并输出
python3 scripts/srt_shift.py input.srt --shift-ms -500
```

Show help / 查看帮助:

```bash
python3 scripts/srt_shift.py --help
```

A missing input file returns exit code 2. / 找不到输入文件时退出码为 2。

## Tests / 测试

Run from the repository root / 在仓库根目录运行：

```bash
python3 -B -m unittest discover -s tests -v
```

## License / 许可证

Released under the [MIT License](LICENSE). Copyright (c) 2027 Xiaopeng Wei / ruslaimob.

本项目采用 [MIT 许可证](LICENSE) 开源。

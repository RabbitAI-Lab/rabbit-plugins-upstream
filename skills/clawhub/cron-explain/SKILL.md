---
name: cron-explain
display_name: Cron 表达式中文解释器
display_name_en: Cron Expression Explainer
description: 解析 5 字段 Cron 表达式，提供清晰的中文与英文自然语言解释，并计算接下来的运行时间。当用户询问定时任务、Cron 语法或需要验证计划任务时触发。
description_zh: 解析 5 字段 Cron 表达式，提供清晰的中文与英文自然语言解释，并计算接下来的运行时间。
description_en: Parse a 5-field cron expression, explain it in Chinese and English, and list the next run times.
version: 1.0.1
author: 乳来摸
examples_zh:
  - "帮我解释一下 cron 表达式 '*/15 9-18 * * 1-5'"
  - "这个定时任务 '0 0 1 * *' 是什么意思？"
  - "计算一下 '0 12 * * 1' 从 2027-01-01 开始的接下来 3 次运行时间"
examples_en:
  - "Explain cron expression '*/15 9-18 * * 1-5'"
  - "What does cron '0 0 1 * *' mean?"
  - "Calculate next 3 run times for '0 12 * * 1' from 2027-01-01"
---

# Cron 表达式中文解释器 (Cron Expression Explainer)

## 什么时候使用
当用户需要解析、验证或理解标准的 5 字段 Cron 表达式（分、时、日、月、周）时，使用此 Skill 可以秒级输出双语自然语言解释，并可精准计算未来运行时间点。

## 使用方法
通过命令行调用 Python 脚本：

```bash
python3 scripts/cron_explain.py '*/15 9-18 * * 1-5' --next 3 --from '2027-01-04 08:00'
```

### 参数说明
- `EXPR`: 5 字段 Cron 表达式，必填。
- `--next N`: 计算接下来的 N 次运行时间。
- `--from 'YYYY-MM-DD HH:MM'`: 指定计算起始时间（默认当前时间）。
- `--json`: 以 JSON 格式输出结果。

---
name: group-signup-organizer
display_name: 微信群接龙报名名单自动整理去重查漏
display_name_en: Group Signup List Organizer
description: 自动将微信群接龙或活动报名文本整理成整洁的表格，自动识别手机号并完成去重与查漏。
description_zh: 自动将微信群接龙或活动报名文本整理成整洁的表格，自动识别手机号并完成去重与查漏。
description_en: Automatically organize Chinese group signup messages into a clean table with phone extraction, deduplication, and missing data detection.
version: "1.0.0"
author: 乳来摸
examples_zh:
  - 请帮我把这个微信群接龙文本整理成表格，顺便看看谁重复报名了
  - 活动报名收上来一堆乱七八糟的文字，怎么快速去重并导出表格？
  - 这份群接龙里谁没写手机号？帮我查一下并整理好
examples_en:
  - Help me organize this group signup text into a clean table and find duplicates
  - How can I quickly deduplicate messy event signups and export to CSV?
  - Who forgot to leave a phone number in this group signup list?
---

# 微信群接龙报名名单自动整理去重查漏

当您在微信群组织活动、接龙报名时，收到的回复往往格式杂乱、夹杂闲聊，甚至有人重复报名或漏写手机号。本技能可以一键帮您将杂乱的文本整理成清晰的结构化数据。

## 使用场景
- 微信群接龙、活动报名、接龙名单汇总
- 团购统计、课程签到、会议报名整理
- 快速识别重复提交和漏写联系方式的报名者

## 快速使用
在命令行中执行：
```bash
python3 scripts/group_signup_organizer.py input.txt -o output.csv
```

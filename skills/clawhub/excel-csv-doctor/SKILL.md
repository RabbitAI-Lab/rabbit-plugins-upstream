---
name: excel-csv-doctor
display_name: "表格医生 CSV/TSV Doctor"
display_name_en: "CSV/TSV Doctor"
description: "表格医生：本地清洗与体检CSV/TSV，输出空值率、重复行、异常值、日期/金额格式不一致报告，生成清洗后CSV与自包含HTML报告。Excel/WPS文件请先另存为CSV。Use when user has messy CSV/TSV exports to clean locally."
description_zh: "本地体检与清洗脏CSV/TSV：去空行去重、金额去千分位、日期统一格式，生成清洗后CSV与HTML报告，默认不覆盖原文件。"
description_en: "Clean and audit messy CSV/TSV locally: dedupe, trim, normalise amounts and dates, and produce a cleaned CSV plus a self-contained HTML report. Save Excel files as CSV first."
version: "1.0.0"
author: 乳来摸
examples_zh:
  - "这份销售CSV很乱，帮我清洗并出体检报告"
  - "订单导出有重复行和金额格式不一，本地处理别上传"
  - "Excel另存的CSV帮我去重并统一日期格式"
examples_en:
  - "Clean this messy sales CSV and audit it locally"
  - "Dedupe my order export and normalise amounts and dates"
  - "Turn this CSV into a cleaned file plus an HTML report"
---
# 表格医生 CSV/TSV Doctor（Excel/WPS 另存 CSV 后处理）

零依赖 Python 3 脚本，全部本地处理，不上传任何数据。

## 何时用

- 用户给出 CSV/TSV（销售、订单、库存、SkillPay 订单导出等），想知道数据质量如何
- 需要去空行、去重、去空格、金额去千分位/¥、日期统一格式
- 需要一份可分享的 HTML 体检报告
- 清洗后还要做销售/订单/库存分析（见 `references/analysis-prompts.md`）

## xlsx 说明（如实）

`scripts/table_doctor.py` 零依赖，**不直接解析 xlsx/xls**。处理 xlsx 时二选一：

1. 请用户在 Excel/WPS 中「另存为 CSV UTF-8」后把 CSV 交给本脚本；或
2. Agent 若有可用库（如 openpyxl/pandas），先用该库把目标工作表转成 CSV，再跑本脚本清洗与体检，并向用户说明转换步骤。不要虚假宣称脚本原生支持 xlsx。

## 步骤

1. 体检：`python3 scripts/table_doctor.py check <file.csv>`
   输出编码/分隔符探测结果、行列数、每列类型推断、空值率、唯一值数、重复行、数值列 IQR 离群、日期/金额格式不一致提示。
2. 清洗：`python3 scripts/table_doctor.py clean <file.csv> [-o cleaned.csv]`
   去空行、去重、去首尾空格、金额去千分位与 ¥/￥/$ 等符号、日期统一 `YYYY-MM-DD`。默认输出 `<原名>.cleaned.csv`，**不覆盖原文件**；输出已存在时拒绝，需 `--overwrite` 才替换。
3. 报告：`python3 scripts/table_doctor.py report <file.csv> [-o report.html]`
   生成自包含 HTML（内联 CSS、零外部请求、全部内容 HTML 转义防注入）。
4. 分析：清洗后按 `references/analysis-prompts.md` 的模板提问/汇总，先报口径（时间范围、是否含退款、去重规则）再给结论。

## 验收

- check 能报出行列数与每列类型、空值率；重复行与空行计数与人工抽查一致
- clean 后原文件未被改动；金额如 `¥1,299.00` 变为 `1299`，日期如 `2026/1/5`、`2026年1月5日` 变为 `2026-01-05`
- report 的 HTML 断网可打开，单元格中的 `<script>` 等内容以文本显示而非执行
- GBK 编码、TSV/分号分隔文件能被正确探测读取

## 隐私提醒

- 全部本地运行，不联网、不上传；不要把用户的表格内容粘贴到外部服务
- 报告与清洗结果可能含订单号、手机号等敏感字段，分享前提醒用户脱敏
- 不要覆盖原文件；清洗结果另存，保留可回溯的原始导出

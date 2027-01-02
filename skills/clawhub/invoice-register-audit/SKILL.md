---
name: invoice-register-audit
display_name: 发票清单批量汇总检查重复发票和税额
display_name_en: Invoice Register Audit
description: 批量检查发票清单中的重复发票号码、缺失发票号码和金额税额合计不一致，并汇总金额与税额。
description_zh: 批量检查发票清单中的重复发票号码、缺失发票号码和金额税额合计不一致，并汇总金额与税额。
description_en: Audit an invoice register for duplicate or missing invoice numbers, amount-tax mismatches, and totals.
version: "1.0.0"
author: 乳来摸
examples_zh:
  - "我有一张发票清单，帮我检查有没有重复发票和金额算错。"
  - "把这份发票登记表按发票号码汇总，并标出缺失号码。"
  - "核对金额加税额是否等于价税合计，并给出合计。"
examples_en:
  - "Audit my invoice register for duplicate invoice numbers and amount mismatches."
  - "Summarize this invoice list and flag missing invoice numbers."
  - "Check whether amount plus tax equals the gross total and show totals."
---

# 发票清单批量汇总检查重复发票和税额

## 何时使用
当你已经有一份发票登记表，准备做账、报销或交接，想先检查重复发票号码、缺失发票号码，以及“金额 + 税额”和“价税合计”是否对得上时使用。

本工具只检查已录入的发票明细，不做 OCR，不联网，也不与税务系统核验发票真伪。

## 输入要求
表格需包含这些列：`发票号码`、`开票方`、`金额`、`税额`、`价税合计`。支持 Excel/WPS 导出的 UTF-8（可带 BOM）或 GB18030 编码表格。

## 命令
```bash
python3 scripts/invoice_register_audit.py sample.csv
```

## 输出
会显示：重复发票、金额不一致、发票汇总、合计。重复号码只汇总第一次出现的记录；缺失号码的记录也会汇总并标记。发现问题不会导致命令失败。

## 边界
不修改原文件，不上传数据。缺少输入或输入无效时，向错误输出打印提示并返回退出码 2；正常完成返回 0。

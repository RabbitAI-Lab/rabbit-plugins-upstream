# 操作字段与结果

## 检查合同

`contract.inspect` 使用 `multipart/form-data`，上传一个不超过 10 MiB 的 PDF/DOCX；以下背景字段仅在明确知道时提交，未知可省略：

- `contract_type`：`nda`、`service`、`procurement`、`employment`、`lease` 或 `other`
- `party_role`：`first_party`、`second_party`、`employer`、`employee`、`landlord`、`tenant`、`buyer`、`seller` 或 `other`
- `jurisdiction`：真实适用法域

结果包含 `parseable`、`needs_ocr_pages`、`segments`、`checksum`、`clause_directory`、`limitations` 和来源任务 ID；检查结果不包含 `coverage` 字段。扫描 PDF、无文字层内容、加密文件或未决修订不会被静默当作完整合同。

## 分析合同风险

`contract.analyze` 接收 `inspect_task_id`、必填 `business_context` 和可选 `focus_points`。结果包含 `summary`、`key_fields`、`risks`、`rule_results`、`limitations`；每个风险包含 `severity`、`suggestion`、`confidence`、`evidence`、`evidence_status` 与 `disposition`。

## 导出合同审查报告

`contract.export` 接收 `analyze_task_id`，返回私有 Markdown 与 PDF `artifacts`。来源任务必须属于当前用户、同一产品、成功且未超过七日。

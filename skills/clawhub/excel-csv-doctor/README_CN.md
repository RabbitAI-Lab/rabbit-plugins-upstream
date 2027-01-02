# 表格医生 CSV/TSV Doctor（Excel/WPS 另存 CSV 后处理）

零依赖 Python 3 Agent Skill，本地体检与清洗脏 CSV/TSV：自动探测编码
（UTF-8-SIG、GBK 等）与分隔符，输出行列数、每列类型推断、空值率、
重复行、数值 IQR 离群、日期/金额格式不一致；`clean` 生成清洗后 CSV
（去空行、去重、去空格、金额去千分位/¥、日期统一 YYYY-MM-DD），
默认不覆盖原文件；`report` 生成自包含 HTML 报告（无外部请求、
HTML 转义防注入）。

xlsx 如实说明：脚本本身不解析 xlsx，请先另存为 CSV，或由 Agent 用
可用库转换后再处理。全部本地运行，不上传数据。

## 快速开始

```bash
python3 scripts/table_doctor.py check  examples/messy-sales.csv
python3 scripts/table_doctor.py clean  examples/messy-sales.csv
python3 scripts/table_doctor.py report examples/messy-sales.csv
```

## 定价与源码披露

- SkillPay 建议买断价：**¥16.9**（日常实用工具档）。
- 源码披露：源码已以 MIT 协议公开到 GitHub：https://github.com/ruslaimob/excel-csv-doctor-skill 。
- 付费价值：开箱即用的成品包——技能手册、中英双语文档、中文快速
  上手、销售/订单/库存/SkillPay 订单复盘分析模板、脏数据示例与
  单元测试；离线可用，数据不出本机，省去自己拼脚本与踩坑的时间。

## 许可

MIT，见 `LICENSE`。

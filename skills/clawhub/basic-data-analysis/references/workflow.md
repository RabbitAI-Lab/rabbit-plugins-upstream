## 先打开报告 / Review before changing records

向有本地执行能力的 Agent 说“用内置 payments.csv 演示。每行是一笔收款，id 应唯一。先给我看金额影响和 Word 报告，保留原数据。” 无需手写参数。首次运行需 Python 3.10+ 及 requirements.txt 中依赖，缺失时先告知，不自行安装。旧 .xls 另需 xlrd。

```sh
python3 scripts/analyze.py examples/payments.csv --grain payment --key id --amount amount --date date --output-dir preview --word
```

打开 preview/impact.html。原表 3 行合计 500，模拟去掉同键同值的后续记录后为 400，实际仍是 500。quality.html 和 exceptions.csv 列出原表异常，序号为解析后从 1 起的记录序号。decision.json 留存决策和摘要指纹，report.docx 为本次报告。

先向用户说明处理行、金额差异、缺失以及依据。只有明确确认这些记录确属重复导入，才可使用相同输入和参数，把输出改为新目录，追加 --confirm 和预览编号，生成 confirmed.json。编号是防止用错预览的校验值，不是身份认证。业务键可省略，此时不处理。不要用客户姓名或保单号代替逐笔唯一标识。金额须同币种同口径。负值可能是退款，离群值只提示。只支持单列键、平面表和首个工作表。解析后相同不保证原文相同，复核原始编号、前导零、精度及 Excel 格式。副本不保留公式、样式，不能替代原账或财务审核。

Ask for a preview first. A matching ID alone is insufficient. Review the original file, then explicitly confirm exact parsed duplicates in a new folder. Never share sensitive reports publicly.

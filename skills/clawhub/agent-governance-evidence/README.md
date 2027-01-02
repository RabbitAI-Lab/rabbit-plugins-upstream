# Agent 治理证据检查 · BJ-ST-05 Alpha

wuwenbin · MIT-0

给 Agent 开了哪些权限？谁批准了操作？能不能停用和恢复？用五项清单找出还需要查的记录。

## 试一试

> 请用样例区分权限偏差和缺少审批证据，并告诉我应该找谁补什么记录。

样例有 1 项权限偏差、2 项待核、2 项有记录。日志无审批号，只能说明需要向审批人索取关联工单。

解压后将含 SKILL.md 的整个目录交给支持本地技能的助手。纯对话环境可粘贴 SKILL.md，只能手工演示。

## 自己的数据怎么填

复制 assets/demo.json，保留键名，替换虚构数据。case 是案例标题。controls 保留五项，每项填状态及证据编号；evidence 按编号给出出处。仅允许有记录、待核、发现偏差。没有证据就填待核和 null。按偏差、待核、有记录排序。说明材料是用户标注，人工复核是否支持结论。不要自行改权限、停止任务或声称完成安全认证。

在技能目录运行。第一行使用演练数据，第二行从标准输入读取自己的 UTF-8 JSON（最大 64 KiB）。仅用 Python 3.9+ 标准库。Windows cmd 可将 python3 换成 py -3。

```sh
python3 -I -B scripts/run.py
python3 -I -B scripts/run.py --stdin < assets/demo.json
```

脚本只打印结果，不联网、不保存用户输入。宿主可能向模型服务商发送或记录对话；仅使用已授权脱敏资料。每个文本字段限 600 个可打印字符。最多 100 条来源，同日事件最多 100 条。引用编号通过检查不代表内容真实。
本工具不作保险咨询、理赔决定或安全认证。

Review supplied AI agent governance evidence and missing approvals. Run the first command for a synthetic example. Use the second for your redacted JSON. No third-party dependencies.

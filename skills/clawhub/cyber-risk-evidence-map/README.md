# 网络事件证据复盘 · BJ-ST-02 Alpha

wuwenbin · MIT-0

把一堆事件记录排成时间线，标出每条消息的来源，再列出研究网络保险前还缺什么。

## 试一试

> 用演练资料告诉我，订单停摆前后发生了什么？能确定原因吗？

示例中 08:50 有同步任务，09:00 订单中断，15:00 恢复。只凭时间先后无法证明任务导致停摆。

解压后将含 SKILL.md 的整个目录交给支持本地技能的助手。纯对话环境可粘贴 SKILL.md，只能手工演示。

## 自己的数据怎么填

复制 assets/demo.json，保留键名，替换虚构数据。case 是案例标题。同一天、同一时区。events 每行填时间、事件、证据编号；evidence 填来源和出处。按先后列事实、推测与未知。对触发条件、第三方依赖、通知、等待时间、费用凭证及免责逐项列待核材料。只做被动复盘，不访问系统或判定承保。

在技能目录运行。第一行使用演练数据，第二行从标准输入读取自己的 UTF-8 JSON（最大 64 KiB）。仅用 Python 3.9+ 标准库。Windows cmd 可将 python3 换成 py -3。

```sh
python3 -I -B scripts/run.py
python3 -I -B scripts/run.py --stdin < assets/demo.json
```

脚本只打印结果，不联网、不保存用户输入。宿主可能向模型服务商发送或记录对话；仅使用已授权脱敏资料。每个文本字段限 600 个可打印字符。最多 100 条来源，同日事件最多 100 条。引用编号通过检查不代表内容真实。
本工具不作保险咨询、理赔决定或安全认证。

Review cyber incident evidence and insurance research gaps. Run the first command for a synthetic example. Use the second for your redacted JSON. No third-party dependencies.

# 营业中断情景测算 · BJ-ST-03 Alpha

wuwenbin · MIT-0

停业少收的钱，有些后来能追回。算一算补回订单、节约成本和恢复费用后，还差多少。

## 试一试

> 用内置样例算三种情景，解释为什么少收六万元不等于损失六万元。

虚构基准情景为 100000 − 40000 − 20000 − 16000 + 5000 = 29000 元。另两种情景为 17000 和 41000 元。

解压后将含 SKILL.md 的整个目录交给支持本地技能的助手。纯对话环境可粘贴 SKILL.md，只能手工演示。

## 自己的数据怎么填

复制 assets/demo.json，保留键名，替换虚构数据。case 是案例标题。人民币元，最多两位小数。basis 写基准窗口和观察期。expected 为预期，actual 为同期实际，extra 为额外费用。每个情景的 recovered 是未计入实际的后续补回，avoided 是补回后净节约的变动成本。经营影响＝预期－实际－补回－净节约＋额外费用。不得把未知填零，重复计入的收入和费用需人工排查。各情景不可累加，不作赔付或概率判断。

在技能目录运行。第一行使用演练数据，第二行从标准输入读取自己的 UTF-8 JSON（最大 64 KiB）。仅用 Python 3.9+ 标准库。Windows cmd 可将 python3 换成 py -3。

```sh
python3 -I -B scripts/run.py
python3 -I -B scripts/run.py --stdin < assets/demo.json
```

脚本只打印结果，不联网、不保存用户输入。宿主可能向模型服务商发送或记录对话；仅使用已授权脱敏资料。每个文本字段限 600 个可打印字符。最多 50 个不同名情景，金额非负且不超过一万亿元，补回与节约之和不得超过缺口。
本工具不作保险咨询、理赔决定或安全认证。

Estimate business interruption scenarios, not insurance payouts. Run the first command for a synthetic example. Use the second for your redacted JSON. No third-party dependencies.

---
name: sofagent-ratchet
slug: sofagent-ratchet
version: 1.0.0
displayName: ratchet 自迭代循环
description: 要给 LLM 系统定义 release plan、搭台账（ledger）、定义 plan，或派 fresh sub agent 施工、审查、收口跑各类 loop 时使用。
summary: 可治理的 LLM 自迭代循环：plan · run · verify · replan。
tags:
  - llm
  - self-improvement
  - loop-governance
  - agent
license: LicenseRef-MITNC-1.1
homepage: https://github.com/KongFangXun/sofagent-ratchet
---

# sofagent-ratchet · 循环治理与流程编排顾问

ratchet 是可治理自迭代循环的方法论与 CLI：和 Agent 讨论 / 推进四件事——定义 release plan、台账先行、定 plan、开 sub agent 跑 loop。

本件随本仓版本（v1.0.0）；Node ≥ 22，零第三方依赖。

## 1. 何时用

- 要给一个 LLM 系统建可治理的自迭代循环，或已有循环要接棒跑一轮时。
- 要把愿望落成可签收的目标卡 / 台账条目，或要定义 plan（维度、范围盒、runner、policy、首批 points）时。
- 要派 fresh subagent 施工 / 审查 / 收口，或复核读数、判晋级、看前沿状态时。
- 不触发：造循环引擎框架（SIA / DSPy / A-Evolve 一类已做完，本仓只补「怎么不翻车」）；模型训练教程；一次性脚本；用 LLM 当裁判、自审同人、影子期替换在役。

## 2. 步骤

1. 定义 release plan：按 `templates/release-plan.md` 填 goal / metric / constraints / feedback
   （`handbook/00-plan.md` §1 四要素）。
   四要素：结果 / 度量 / 约束 / 反馈路径；示例 `toy/goal-card.yaml`。缺一项不开跑，产出可签收的目标卡。
2. 先搭台账：按 `templates/ledger.md` 八槽（id / 任务一句 / check / 边界 / 依赖 / 状态 / kind / 三态）与卡头签收栏（签收人 / 签收 sha）。
   跑 `ledger lint` 四查：有 check / check 可复算 / 有边界 / 依赖无环，列「仍是愿望」条目；合规台账顶层 `schema: ledger/v1` · `rp`（可选）· `entries[]`。
3. 定义 plan：把四要素落 dims（每维 `id` / `dir` up|down / `box[lo,hi]`）；
   `plan init` 从目标卡或台账出骨架，外部尺子 `--ruler-cmd` 进 external 模式。
4. 产出 `plan.json`：goal · dims[] · target · runner · policy · points[] · ruler · base_sha · epoch · ruler_version。
   状态住 `--state-dir`；一批跑满后 `replan` 读前沿只换 points + 留痕。
5. 开 sub agent 跑 loop：满足自动档三条件时宿主顶层不亲跑——现核基线 → 写协调官任务卡 → 开一个常驻协调官（S3），
   由它每棒开 fresh S1 / S2 / R1、终局 fresh S3 复核（`handbook/02-loop.md` §7.1）；无 subagent 仍走换 session 档。
   角色与 fresh 三条照 `handbook/02-loop.md` §1 · §7，运行时五条照 `handbook/02-loop-runtime.md`。
   五条：worktree 隔离 / 进程回收 / 基线三查 / 越界即拒 / 宪法尺子 hash。
6. `run` 单跑一点、`loop` 连跑、`status` 看轮次前沿、`verify` 第三方复算。
   回执 `receipts/<id>.json` 或拒签留痕 `rejects/<id>.json`；verdict=frontier 的点 cherry-pick 回流主树。
   回流推进 `last_good_sha`；dominated / 拒收不回流、副本清掉。

角色分工：S1 施工（改产物）· S2 审查（判 PASS/FAIL）· S3 编排（派单收口台账）· R1 红队（自我声明级隔离）· 担责人（签核收口）；S1/S2/R1 不得同上下文兼任，单人仓 S3 可由担责人兼。

fresh 三条硬条件：① 新上下文（禁 resume、禁以父对话摘要起头）② 自包含 prompt（只从任务卡、判据文件路径、对象三处取材）③ 不带作者材料（回执、辩护、推理过程不进 prompt）。

```sh
node tools/ratchet.mjs plan init --from-card <goal-card.yaml> --out plan.json
node tools/ratchet.mjs ledger lint <ledger.json>
node tools/ratchet.mjs plan init --from-ledger --ledger <ledger.json> --out plan.json
node tools/ratchet.mjs run --plan plan.json --state-dir <state-dir> --point <id>
node tools/ratchet.mjs loop --plan plan.json --state-dir <state-dir> --budget <n>
node tools/ratchet.mjs status --state-dir <state-dir> --json
node tools/ratchet.mjs verify --plan plan.json --receipt <receipt.json> --frontier <frontier.json>
node tools/ratchet.mjs replan --plan plan.json --state-dir <state-dir>
```

## 3. 最小判据

- 四要素齐：结果可交付、度量可复算、约束可观测、反馈路径真实存在；缺一项不开跑。
- 尺子 sha 已冻结；改尺子与用尺子不是同一个人；读数带分母、参照值、时点；量不到写 `not-measured`（字面，不计 0），不报「应该 / 大概」。
- 退出码：`0` 成功；`1` verify 判废；`2` 用法/校验错；`3` 闸红（尺子脏、台账不合规等）；`4` 拒绝类（缺签收件 / 坏 sha 等）。停机态再调 `loop` rc=0、`run`/`replan` rc=2。
- `ledger lint`：合规 rc=0；形状不合 schema rc=2；缺 check / 恒真 check / 边界为空 / 依赖成环 rc=3。
- `plan init` 尺子脏闸：尺子三件 + external 首 token 有未提交改动即 rc=3（读数取 HEAD 旧尺，先提交再 init）。
- `run` 无新 commit 即空转闸；`verify` 篡改 items / ruler / gap / ci / verdict 即判废；逐字段相同才 rc=0。

## 4. 反例

- 目标只有结果没有约束；度量没分母；反馈写「人工看」却说不出是哪类判断错。
- 尺子不冻结就开跑；台账 check 恒真、边界为空、依赖成环 → `ledger lint` rc=3。
- 同一个人既改又审又签：审查退化成自我确认，读数不作数；同一上下文兼任 S1+S2+R1。
- 用 LLM 当裁判；报均分（晋级判据是通过集合不缩小，不是均分上升）；把 `not-measured` 写成 0。
- 一批没跑满就 `replan`；未跑满即拒。

## 5. 下一步读哪里

`handbook/00-plan.md`（目标与工序）· `handbook/02-loop.md`（一轮骨架 + 角色 + fresh 条件 + 编排启动 §7.1）·
`handbook/02-loop-runtime.md`（运行时五条）。

`handbook/03-frontier.md`（晋级门）· `handbook/04-reading.md`（读数）· `handbook/05-roles.md`（角色边界）。

模板：`templates/release-plan.md`（发布计划卡）· `ledger.md`（台账卡）· `task-card.md`（任务卡）· `receipt.md`（回执）。

若同一工作本仓与 fdeing 仓两份 skill 都用，由你把工作区文件路径带给对方人工转写；两仓 schema 不通，不自动直连。

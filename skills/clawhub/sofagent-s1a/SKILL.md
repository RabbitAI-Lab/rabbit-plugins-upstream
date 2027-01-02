---
name: sofagent-s1a
slug: sofagent-s1a
version: 1.0.0
displayName: s1a 门控
description: 要跑 s1a 门控（gate run）看输入被判 local / escalate / ask，要建库、自检，或要查任务转人记录时使用。
summary: 单文件 SQLite 的任务账本与门控骨架。
tags:
  - gate
  - task-ledger
  - sqlite
  - agent
license: LicenseRef-MITNC-1.1
homepage: https://github.com/KongFangXun/sofagent-s1a
---

# sofagent-s1a · 任务账本与门控骨架

s1a 是单文件 SQLite 任务账本加门控：输入经判据 → 判定 → 阈值 → 路由，逐步落账可复算。
本件随本仓版本（1.0.0）；Node ≥ 22，依赖 `better-sqlite3`。

## 1. 何时用

- 要对一条输入跑门控，读出 `action` / `verdict` / `state`，或验证「未签判据只能转人」。
- 要从零建库（`migrate`）、临时库（`seed`）或自检十一表（`doctor`）。
- 不触发：只读任务状态（不跑门控）；要出 MCP 工具（已裁不做）。

## 2. 步骤

1. 先建库：临时演练用 `seed`，长期落盘用 `migrate`（库落 `S1A_HOME`，未设则 `./.s1a/`）。
2. 指环境：`S1A_HOME` 与 `S1A_CRITERIA_DIR` 都指向 seed 打印的路径，缺一则 `gate run` 退出。
3. 找任务 id：seed 库自带 `seed-task-1`；自建库走 `task ensure`（幂等），没有 `task create`。
4. 跑门控：`node bin/s1a.js gate run --task <id> --input <文本>`，逐行读 split → route → judgment。
5. 自检：`node bin/s1a.js doctor` 逐表逐 trigger 打 `ok`；任一条不是 ok 即库坏了。

```sh
node bin/s1a.js seed
```

→ 末行 `seed: ok · home=<tmp> · db=… · criteria=… · tasks=1 …`，rc=0。
再带两个环境变量跑 `gate run --task seed-task-1 --input "seed …"`（判据匹配子串 `seed`）：
出 `action=ask verdict=abstain threshold_version=NULL state=provisional`
与 `route: ask→awaiting_human`，rc=0——示例判据未签入注册表，只能转人，不能 pass 或 veto。

## 3. 最小判据

- 退出码：`0` pass 或转人（`ask` / `rate-limited`）；`2` 拦截 / 否决 / 运行时错 / 下游失败；
  `1` 用法错。
- 命中判据必有 `judgment: <id>` 行，`judgments` 表新增一行
  （只追加，UPDATE / DELETE 被 trigger 拒）。
- `state=provisional` 且 `verdict=abstain` 伴随 `route: ask→awaiting_human`，rc 仍 0：
  转人非失败也非通过。
- `doctor` 全绿 rc=0；无库态 stdout 输出 `s1a doctor: database not found at <S1A_HOME>/s1a.db`（stderr 为空），rc=2，先 `migrate`。
- 零命中（`split: (empty)`）走直通：无 judgment 行，路由恒 `pass-through local`。

## 4. 反例

- 把 `ask` 当 pass：`awaiting_human` 的任务不可派发，再跑 `gate run` 报 `not dispatchable` rc=2。
- 没设 `S1A_CRITERIA_DIR`：报 `S1A_CRITERIA_DIR not set` rc=2，不是「无判据直通」。
- 没设 `S1A_HOME`：报 `no such table: tasks` rc=2，不是「HOME not set」。
- 用 `task create`：子命令不存在，rc=1；新任务只走 `trigger tick` 或 `task ensure`。
- Node 24 下直接跑：`better-sqlite3` 报 NODE_MODULE_VERSION 不匹配，是环境错不是业务红。

## 5. 下一步读哪里

`README.md §2 Quickstart`（环境变量与判据匹配规则）
· `AGENTS.md §3 五条硬线`（列名冻结、状态只走 `task_event`）。

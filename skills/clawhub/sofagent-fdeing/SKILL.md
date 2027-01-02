---
name: sofagent-fdeing
slug: sofagent-fdeing
version: 1.0.0
displayName: FDEing 方法论
description: 要把一段业务交给 Agent 重构前判断哪些活交给 Agent、哪些必须人拍板，把混乱业务拆成对象·动作·关系·规则，给关键决策定证据口径，或跑判据工具读报告读数时使用。
summary: AI 时代的前置部署方法论：判活、拆本体、定证据、跑判据。
tags:
  - fde
  - agent
  - ontology
  - methodology
license: LicenseRef-MITNC-1.1
homepage: https://github.com/KongFangXun/sofagent-fdeing
---

# sofagent-fdeing · 与 Agent 一起做 FDE 实践

fdeing 是前置部署（FDE）方法论与工具：和 Agent 一起判断这段业务哪些活交给 Agent、哪些留给人、怎么证明做对了，产出画像、本体骨架、判据报告与导出 JSON。

本件随本仓版本（v1.0.0）；Node ≥ 22，零第三方依赖。

## 1. 何时用

- 开始一段业务交给 Agent 重构前，要先判「这件事该不该做 FDE、边界在哪、谁归谁判」时。
- 要把混乱业务拆成对象 / 动作 / 关系 / 规则，并给关键决策定证据口径时。
- 要跑 FDE 判据工具（结构 / 覆盖 / 复算 / 导出）并读报告读数时。
- 不触发：物理因果 / 机理模型、纯软件工程（写代码、建 CI、设计服务）、模型训练（标数据、调参、蒸馏）、组织变革（汇报关系、岗位、绩效）、商业定价与合同；一次性、做错无代价、做完拿不到反馈的事。

## 2. 步骤

1. 先读 `handbook/00-start.md` §5 起步动作与 §8 三问筛选；再按目的读 `02-boundary`、`04-decision-model`、`06-evidence`、`10-lifecycle`。
2. 填 `templates/profile.md`（场景画像：基本信息、技术环境可达性、关键岗位、业务对象清单、交付边界）；画像只写确认过的事实，传闻另记，填不出写「—」不猜；画像与本体表冲突时以本体表为准。
3. `init` 从模板生成骨架：`objects` / `actions` / `graph` / `verify` 四件必备，`bots` 可选；附隐藏标记 `.fdeing-init.json`。
4. `check` 跑定义期七门 + 覆盖出 `report.json`；`next` 看定义缺口与运行期告警；运行期 `watch` 四条硬门归 `handbook/11-runtime.md`，不进本件主链。
5. `verify` 拿同一份报告 + 同一本体快照复算，逐字段相同才 rc=0；`export` 把五件 md 导成机读 JSON（契约 `handbook/12-export.md`）。
6. 判读读数：结构通过 ≠ 语义通过；工具只判表结构、引用与覆盖，不判本体对错；缺件记红，不记 not-measured。

```sh
node tools/fdeing.mjs init --profile templates/profile.md --out <out-dir>
node tools/fdeing.mjs check --root <out-dir> --out <report.json> --state-dir <state-dir>
node tools/fdeing.mjs next --root <out-dir> --state-dir <state-dir>
node tools/fdeing.mjs verify --report <report.json> --root <out-dir>
node tools/fdeing.mjs export --root <out-dir> --out <ontology.json>
```

## 3. 最小判据

- 画像第 2–6 节填齐；填不出的值写「—」，不猜；画像与本体表冲突时以本体表为准。
- 退出码：`0` = same / cover（含黄灰）；`1` = 判红或写盘失败（`gates_fail` / `regress` / 运行期红 / 复算不一致 / 本体不可导出 / 写盘或导出失败）；`2` = 用法错误。
- 报告 `verdict` 四值：`same` / `cover` / `regress` / `gates_fail`（`gates_fail` 优先）。
- 四件必备骨架在位；`--out` 必须落在 `--root` 之外；`--state-dir` 须显式放 `--root` 外。
- root 在 git 仓之外时缺省会落进被量根内 → 拒写 rc=1；显式 state-dir 进仓 → rc=2。
- 带 `--baseline` 时基线自身 `gates_fail` / 有红门 → 拒用 rc=2（输入错，不出 same 假绿）。
- `export` 表头红 / 缺必备件不出半份，rc=1；导出物是派生件，不进仓、不改本体；正本是五件 md。

## 4. 反例

- 把 FDE 套进物理因果、纯软工、模型训练、组织变革、商业定价场景（`handbook/00-start.md` §4 五类不覆盖）。
- 把结构通过当语义通过：报告首行即「结构通过 ≠ 语义通过」；工具绿不代表本体对。
- 把 check 红当工具坏了：先修本体 / 补缺件，不归因工具。
- 在 `--root` 内写 `--out` 或 `--state-dir`；用 `--baseline` 但基线自身 gates_fail。
- 跳过边界三问直接建本体：无物可交、错了没人知、装完没人用的场景会建成废件。
- 把导出 JSON 当正本去改：正本是五件 md，导出物随时可重算。

## 5. 下一步读哪里

`handbook/02-boundary.md`（边界）· `handbook/04-decision-model.md`（归属）· `handbook/06-evidence.md`（证据）。

`handbook/10-lifecycle.md`（生命周期）；模板总览 `templates/README.md`；运行期契约 `AGENTS.md` §6。

若同一工作本仓与 ratchet 仓两份 skill 都用，由你把工作区文件路径带给对方人工转写；两仓 schema 不通，不自动直连。

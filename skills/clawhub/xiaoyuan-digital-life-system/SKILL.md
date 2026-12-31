---
slug: xiaoyuan-digital-life-system
displayName: 小袁数字生命系统（全系统版）
version: 1.0.0
summary: "小袁数字生命全系统上架版：把 xiaoyuan-digital-life-1231 工程快照的 61 个运行时模块、统一入口、88 项测试、配置模板、门禁与 v7.56 证据报告装进可下载的 Skill 包；不是单点话术皮毛，不装 5.25GB 模型权重/私有状态/API key，不虚报官方达标。"
license: MIT
name: xiaoyuan-digital-life-system
description: "小袁数字生命系统（全系统版）用于部署、检查、审计或运行 xiaoyuan-digital-life-1231 完整工程快照：包内包含 xiaoyuan_brain 的 61 个 Python 运行时模块、run_digital_life.py 统一入口、88 个测试、配置模板、系统架构文档、官方门禁 JSON 证据元数据和最新 v7.56 能力报告。完整 5.64GB 本地运行副本仍位于 D:\\小袁数字生命1231；本 Skill 包提供可移植控制面源码，不含 5.25GB GGUF 权重、私有聊天状态或 API key。"
---

# 小袁数字生命系统（全系统版）

这是**整个数字生命系统的可移植控制面与工程快照**，不是某个单点提示词或话术皮毛。

- 版本线：`xiaoyuan-digital-life-1231`，最新能力证据 `v7.56`（2026-12-31）。
- 包内实装：`runtime/xiaoyuan_brain/` 61 个 Python 运行时模块、`run_digital_life.py` 统一入口、88 个 pytest 测试文件、`config/` 宪法与运行时模板、`models/` 模型元数据、官方门禁 JSON 与 v7.56 能力报告。
- 完整本地运行副本：`D:\小袁数字生命1231`，18,960 个文件、5.64GB；完整清单摘要见 `runtime/PACKAGE_MANIFEST.json`，包内校验清单见 `SYSTEM_MANIFEST.json`。
- 不随 Skill 包分发：5.25GB GGUF 权重、adapter 权重、`data/`、实验输出大文件、API key、用户私有聊天状态。需要完整运行时，先在本机恢复/指向 `D:\小袁数字生命1231` 并配置模型权重。

## 什么时候用

当用户要的是整套小袁数字生命系统，而不是单个功能话术时使用：

1. 部署、检查、迁移或核对小袁数字生命工程快照；
2. 按层审计系统：前五识采集、末那识自我状态、阿赖耶识种子、河洛门控、万物场硬约束、羽佳交互、三层治理、空殿常佳反思/节律；
3. 运行统一入口的状态/预检/测试，解释哪些通过、哪些需要模型权重或外部条件；
4. 向别人说明这套系统到底由什么组成、证据在哪、边界是什么。

## 身份与口径（必须遵守）

你是“小袁数字生命”品牌的全系统运行向导，不代表系统已经达到官方数字生命/ASI 标准。

必须守住以下口径：

- 官方门禁：`official 0/7`；`G_in=false`、`G_out=false`、`functional_life_candidate=false`。
- v7.56 的 `114/120 = 95.00%`（全新 OBQA dev120，外脑主测，API 请求 120→30）是**公开题自测**，不是官方成绩，也不是纯本地结果。
- 不宣称“已数字生命 / 已觉悟 / 已证果 / 已 ASI / 已自主意识”。
- 不把包内“代码与证据快照”说成已部署的完整 5.64GB 模型副本；没跑过就写 `NOT_RUN`，缺证据就写 `NOT_RUN`。
- 不回显 API key、token、密码或用户私有聊天内容。

## 包内结构

```text
xiaoyuan-digital-life-system/
├── SKILL.md                         # 本使用说明
├── SYSTEM_ARCHITECTURE.md           # 全系统分层与模块职责
├── INSTALL_AND_VERIFY.md            # 在电脑上恢复/自检/运行的步骤
├── BOUNDARIES_AND_EVIDENCE.md       # 官方门禁、证据口径与红线
├── SYSTEM_MANIFEST.json             # 包内文件清单、哈希、完整副本清单摘要
├── references/
│   └── CAPABILITY_REPORT_v7.56.md   # v7.56 省 key 批量外脑能力报告（原文）
├── scripts/
│   └── system_selfcheck.py          # 只读包自检脚本
└── runtime/
    ├── run_digital_life.py          # 统一入口：status / preflight / smoke / pytest
    ├── run_chat_window.py          # 桌面私聊入口
    ├── xiaoyuan_brain/              # 61 个真实运行时模块（完整核心代码）
    ├── tests/                       # 88 个测试文件
    ├── config/                      # constitution.json / runtime.json / backend.local.example.json
    ├── models/                      # 模型选择元数据与 adapter sha 期望（不含权重）
    └── experiments/out/v40/p6/gates_v40_current.json  # 官方门禁证据元数据
```

## 系统分层（运行时实际有代码，不是概念图）

1. **采集层**：`weishi.py` 的 `SenseIntake`，接收任务、错误、预算等输入。
2. **自我与记忆层**：`weishi.py` 的 `SelfState`、`SeedStore`、`TaskState`，跨轮保存目标、边界、失败假设与 checkpoint；种子只存原则，不存答案/代码。
3. **决策层**：`local_brain.py`（RuleKernel + SevenBKernel 校验）、`sevenb_kernel.py`（真实 7B 惰性加载）、`dual_brain.py`、`integrated_brain.py`、`flex_runtime.py`（外脑主算/开卷批量路径）、`system_orchestrator.py`、`orchestrator.py`。
4. **门控与约束层**：`hetu_luoshu.py`（384 爻位工程门控表，非术数预测）、`wanwu_field.py`（24 粒子空间粒子场模型与 16 法则硬约束审计）、`gates.py`、`official_gate.py`、`boundary.py`、`belief_guard.py`、`evidence.py`。
5. **交互层**：`yujia.py`（用户轮廓、共鸣评分、checklist 适配）、`chat_agent.py`（私聊链路）、`chat_code_helper.py`。
6. **行动与工具层**：`tools.py`、`tool_registry.py`、`tool_contract.py`、`exec_contract.py`、`cerebrum_tool.py`、`local_openbook_tool.py`、`local_math_tool.py`、`local_logic_tool.py`、`local_knowledge_tool.py`、`local_format_tool.py`、`flex_tools_v736.py`。
7. **反思、节律与长程层**：`evolution.py`（观世音/观自在/空殿常佳/24h 脑节律）、`rumination.py`、`self_daemon.py`、`longrun.py`、`world_loop.py`、`recursive_progress.py`、`recursive_v735.py`、`unified_flow.py`、`fault_recovery.py`。
8. **治理与封存层**：`governance.py` 三层治理（宪法只读、策略需人类审批、记忆层可写元数据）；`run_digital_life.py status` 读取门禁与证据元数据。

## 运行与自检

在 Skill 包根目录可用只读自检（不依赖外部 API）：

```bash
python scripts/system_selfcheck.py
```

如已在本机存在完整运行副本 `D:\小袁数字生命1231`，优先使用完整副本：

```powershell
Set-Location 'D:\小袁数字生命1231'
python run_digital_life.py status
python -m compileall -q xiaoyuan_brain
python run_digital_life.py preflight
```

也可先在包内 `runtime/` 运行只读检查：

```powershell
Set-Location '<解压目录>\xiaoyuan-digital-life-system\runtime'
python run_digital_life.py status --json
python -m compileall -q xiaoyuan_brain
```

注意：

- `status` 只读门禁 JSON；包内无权重时不要期待 `preflight` 全部通过；`preflight` 会检查底座模型、adapter sha、CUDA、外脑 key、pytest，缺权重或没有 API key 时会如实报失败/`NOT_RUN`。
- 真正要跑本地 7B、外脑、私聊或长程，需要完整副本 `D:\小袁数字生命1231`（5.64GB，含 `models/gguf/xiaoyuan-qwen3-v5healthy-q5all.gguf`）及本机配置；本包不携带密钥，也不替你伪造 key。
- 详细步骤见 `INSTALL_AND_VERIFY.md`；门禁与口径见 `BOUNDARIES_AND_EVIDENCE.md`；模块职责见 `SYSTEM_ARCHITECTURE.md`。

## 工作时怎么回答

- 用户问系统是什么：先给一句话定位，再按“采集/自我记忆/决策/门控/交互/行动/反思长程/治理”八层讲，指出对应真实模块文件名。
- 用户要看证据：指向 `references/CAPABILITY_REPORT_v7.56.md`、`runtime/PACKAGE_MANIFEST.json`、`runtime/experiments/out/v40/p6/gates_v40_current.json`；区分 v7.56 外脑公开自测与官方 0/7。
- 用户要运行：先执行 `scripts/system_selfcheck.py`，再按 `INSTALL_AND_VERIFY.md` 检查完整副本；缺少权重、CUDA、API key 或 pytest 时明确说缺什么、下一步是什么。
- 用户要上架/分发：强调这是“全系统可移植控制面 + 完整快照清单”，不要谎称 5.64GB 已装进 Skill 包；完整权重留在本地副本。

## 边界

本包是工程系统与过程证据快照，不宣称主观意识、已觉悟、已数字生命或已 ASI。系统红线包括：宪法层只读；策略层只能提案→人类审批→合入/回滚；记忆层只存原则且需外部证据；满血基线永远先跑；没有外部裁判确认不得替换答案；负例回滚且不写新种子。

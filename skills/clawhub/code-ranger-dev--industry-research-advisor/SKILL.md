---
name: industry-research-advisor
slug: industry-research-advisor
displayName: 出口市场情报
display_name: "出口市场情报"
display_name_en: "Export Market Intelligence"
version: 1.0.3
license: MIT
description: "Export market research report: buyer map, competitive landscape, entry barriers, and price band with entry advice. Every figure carries an evidence grade; no unsourced numbers."
description_zh: "出口行业研究报告：买家图谱、竞争格局、准入门槛、报价区间与进入建议四段一次出完，每个数字标证据等级，无来源不写。"
description_en: "Export market research report: buyer map, competitive landscape, entry barriers, and price band with entry advice. Every figure carries an evidence grade; no unsourced numbers."
summary: "出口行业研究报告一次出完：买家图谱/竞争格局/准入门槛/报价区间与进入建议，每个数字带证据等级。"
summary_zh: "四段结构出口研究报告：买家在哪、对手什么价、能不能进、怎么进。无来源数字不写进报告。"
examples_zh:
  - "帮我做一份越南市场输送带的行业研究报告"
  - "泰国汽车配件市场值不值得进？给我报价区间和进入建议"
  - "查一下东南亚买家分布和主要竞争对手"
examples_en:
  - "Build an industry research report on conveyor belts for Vietnam"
  - "Is the Thai auto-parts market worth entering? Give me the price band and entry advice."
  - "Map Southeast Asian buyers and main competitors for me"
tags: [出口, 外贸, 行业研究, 市场研究, 买家图谱, 竞争格局, 准入门槛, 报价区间, 跨境贸易]
agent_created: true
---

# 出口市场情报

> **当前状态**：命名已按已过闸候选落地为「出口市场情报」（如需改名，只改显示名、不动 slug，改名后本目录同步更新）。
> **计费状态**：本技能为 SH 按次 **¥9.9/次**，服务端价格写死、前端传价忽略。计次网关已实测跑通（预下单→付款→验签→交付），**公网计费入口随服务部署开通**，开通后按原调用流程直接使用，无需改版。

## 这是什么

一次付费调用，出一份**能落地的出口行业研究报告**——买家在哪、多少钱、怎么进、坑在哪。

不是工具，不写代码，不跑爬虫，不做看板。**交付物就是一份报告**：四段固定结构，每个数字带证据等级标注。

## 怎么用（调用流程）

```
① 收参        → 行业 + 市场（+ 可选：交付段选项）
② 计次网关    → POST 预下单 → 402 + amtPaymentLink 响应头（付费闸）
③ 付费确认    → 用户在支付宝完成支付
④ 带凭证重试  → Payment-Proof 请求头重试 → 服务端验签五查
⑤ 生成报告    → 四段结构化输出，每个数字挂 evidence_level
⑥ 交付        → 200 返回报告（含图表化成品清单）
```

**付费闸说明**：本技能为 **SH 按次 ¥9.9/次**（价格已拍板锁定）。价格**服务端写死**，前端不传价、传了也忽略。计次服务端见 `scripts/paid_client.mjs`（薄壳）——**后端源码不入包**（Pay Skill 红线：包内禁密钥、禁 `.env`、禁状态文件、禁 `node_modules`）。

### 入参

| 字段 | 必填 | 说明 | 缺省处理 |
|---|---|---|---|
| `industry` | 是 | 目标行业（如 输送带、汽车配件、建材） | 缺失即报错，不猜 |
| `market` | 是 | 目标市场/国家或区域（如 越南、东南亚、中东） | 缺失即报错，不猜 |
| `sections` | 否 | 交付段选项（`buyer_map` / `competition` / `entry_barriers` / `price_entry`），默认全四段 | 空＝全四段 |
| `language` | 否 | 输出语言，默认中文 | — |

### 出参

四段结构化报告（JSON 骨架见 `scripts/report_schema.json`），每个数字带：

- `value`：数值
- `unit`：单位/币种
- `evidence_level`：`1`（平台在售页/官方文件/后台截图）｜`2`（公开转述）｜`3`（内部台账）
- `source`：来源说明（**无来源的数字不进报告**，改写 `status: "待查"`）
- `sample_size`：区间类必填（<5 条不给区间）

## 四段交付

| 段 | key | 输出 |
|---|---|---|
| 买家图谱 | `buyer_map` | 国别/区域分布、买家类型、采购角色与决策链、采购体量区间、采购动因（6 类字段） |
| 竞争格局 | `competition` | 对手名单、国别/规模、价格带、特点差异、份额线索、我方相对位置（7 类字段） |
| 准入门槛 | `entry_barriers` | 认证标准、关税措施、账期结算、样品验货流程、代理渠道要求、时间节点（7 类字段） |
| 报价区间与进入建议 | `price_entry` | 报价区间三分位、成本构成拆解、区间依据、进入方式、起步动作、风险前提（7 类字段） |

外加：**报告头**（行业/市场/日期/样本量/证据等级说明）、**待查清单**（本次拿不到的字段汇总 + 取证路径）、**边界声明**。

## 硬边界五条（写死）

1. **交付物＝报告，不是工具** — 不写代码、不做网站、不跑爬虫、不做看板、不做持续监测
2. **证据分级随数字走** — 每个数字带等级；**无来源的数字不许写进报告**，宁可写「待查」
3. **不承诺结果** — 禁「必然/保证/稳赚/一定能过」；给区间与前提，不给保证
4. **不做行业预测/算命** — 只给可核验的现状与区间，不做未来点位预测
5. **客户机密脱敏** — 具体客户名/价格必须脱敏；脱敏口径待定，**脱敏前不出结论**

另：**不改动已拍价 ¥9.9/次**；报告内**不出现家族感/内部编号/内部人名**。

## 目录结构

```
industry-research-advisor/
├── SKILL.md                  ← 本文件（frontmatter 全字段已齐，名字待回填）
├── scripts/
│   ├── paid_client.mjs       ← 计次付费薄壳：预下单→402→凭证重试→取报告
│   ├── build_report.mjs      ← 四段报告生成（接数据源 + 证据分级标注）
│   ├── evidence.py           ← 证据分级校验：每个数字必须有 level+source
│   └── report_schema.json    ← 出参 JSON 骨架（四段字段 + evidence_level）
└── references/
    ├── hard_boundaries.md    ← 硬边界五条 + 不做清单 12 条
    └── evidence_levels.md    ← 证据分级规则与铁律
```

## 调用契约（与计次服务端一致）

- 预下单：`POST {PAYD_ENDPOINT}/orders` → `402` + 响应头 `amtPaymentLink`（账单号必须在响应头，只在 body 里客户端不认）
- 履约：`POST {PAYD_ENDPOINT}/orders/{orderNo}/fulfill`，请求头带 `Payment-Proof` → 验签五查全过 → `200` 返回报告
- 幂等：同订单重复请求返回同一份结果，**不重复扣费、不重复交付**
- 价格：**¥9.9/次，服务端常量，前端传价一律忽略**
- 环境变量：`PAYD_ENDPOINT`（公网 HTTPS 服务地址）、`PAYD_TOKEN`（调用凭证）— **均从环境读，包内不放任何真实值**

## 待回填项

- [x] 技能 slug → `industry-research-advisor`（已落地）
- [x] 展示名 → 出口市场情报 / Export Market Intelligence（已落地，改名只改显示名）
- [ ] `scripts/` 三个脚本的功能终稿（骨架可用，终稿后增量升级）
- [ ] `references/` 两篇正文的迭代更新（当前版已生效）

---

*本件为 SH 按次版技能包；打包与上架归发布岗。*

---

## 结果示例（客户输入 → 交付输出）

> 给客户看的真实产出样例——一眼看懂"这是什么、能拿到什么、是不是我的痛点"。内容为脱敏示例，实际输出依输入与规则表而定。

**客户输入**：「帮我做越南市场输送带的行业研究」

**交付输出**：

```
四段报告：买家图谱（TOP买家+采购量）／竞争格局（对手报价低中高三档）／准入门槛（认证+周期）／报价区间与进入建议。每个数字标证据等级，无来源写「待查」。
```


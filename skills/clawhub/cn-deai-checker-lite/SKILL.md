---
name: cn-deai-checker-lite
display_name: "中文去AI味体检 Lite"
display_name_en: "Chinese De-AI Checker Lite"
description: "中文去AI味体检：0-100分、套话/句长/重复开头/排比检测、逐条改写建议、HTML分数卡；零依赖本地运行。当用户说这段话AI味太重、帮我体检去AI味、改得更像人话时使用。"
description_zh: "给中文文本做AI味体检打分并给出逐条改写清单，可生成自包含HTML分数卡；是文风体检，不是AI作者鉴定。"
description_en: "Score Chinese text for AI-template style (0-100), flag cliches, sentence rhythm and repeated openings, and get itemised rewrite advice plus an HTML score card. Local, zero-dependency."
version: "1.0.0"
author: 乳来摸
examples_zh:
  - "这段公众号文案AI味太重，帮我体检一下"
  - "看看这段话像不像AI写的，给我逐条改法"
  - "改完后复检一次，分数涨了多少"
examples_en:
  - "Check this Chinese draft for AI-template phrasing"
  - "Score my Chinese post and list what to rewrite"
  - "Re-check my revised Chinese text and compare scores"
---
# 中文去AI味体检 Lite

> 定位：**体检打分工具**——指出套话、句长、重复开头等具体问题并给出照着改的清单；**不是代写、不是改写成品交付**，分数卡含逐条问题清单。

给中文文本做一次可量化的「AI 味」体检：先出分数和问题清单，再按清单逐条改写，最后复检对比分数。脚本零依赖、只读输入、不联网。

## 何时用

- 用户贴出一段中文（公众号文、短视频口播稿、产品文案、汇报、小说段落），要求去 AI 味、改得更自然。
- 用户问「这段像 AI 写的吗」——用体检分数和具体证据回答，不要凭感觉下结论。
- 改写前后需要量化对比（改前 X 分 → 改后 Y 分）。

不适用：判断文本的真实作者（本工具是文风启发式体检，不是 AI 作者鉴定，不得宣称能证明文本由 AI 生成）；英文文本的精细体检；事实核查。

## 步骤

1. 把待体检文本存为文件（如 `input.txt`），或准备从 stdin 传入。不要改动用户原文文件。
2. 运行体检（脚本在本 Skill 的 `scripts/` 目录）：
   - `python3 scripts/deai_check.py input.txt`
   - 需要结构化结果时加 `--json`。
   - 需要可分享分数卡时加 `--html score-card.html`（自包含 HTML，无外部请求）。
3. 把结果讲给用户：总分与等级、扣分最重的 2-3 项、命中的套话原词。分数含义：100 = 最自然，0 = AI 味最重（或空输入）。
4. 按报告的「逐条改写建议」改写：删套话换具体事实、句长长短交错、换重复的段落开头、拆排比/三段式、删一半连接词。保留原意和事实，不编造新信息。
5. 对改写稿再跑一次体检，汇报改前/改后分数与仍存在的问题。目标通常是 70 分以上（B 级），不必追求满分——满分腔调可能牺牲信息密度。

## 验收标准

- 报告包含：0-100 分与等级、套话/空话词频、句长均值与方差、段落重复开头、排比/三段式、标点与连接词密度、逐条改写建议。
- `--json` 输出可被 JSON 解析器解析；`--html` 生成的分数卡不含任何外部请求（无 http/https 引用、无脚本），且用户文本已 HTML 转义。
- 空输入返回 0 分「无内容」而不是报错；输入文件不存在时以非零码退出并说明原因。
- 改写稿复检分数高于原文，或明确说明为何无法再提高。

## Lite 与未来完整版边界

Lite（本包）包含：单篇文本体检、上述六类指标、逐条建议、JSON 输出、HTML 分数卡、中文手册与示例。

以下不在 Lite 范围内，也不要向用户承诺已具备：批量文件/整站扫描、自定义词库与行业词表、自动改写引擎、多稿对比报告、历史分数追踪、在线服务。若未来推出完整版，以届时说明为准；Lite 买家权益以购买页说明为准。

## 安全与诚实

- 脚本只读输入文件，不写回、不联网、不收集数据；HTML 分数卡对用户文本做转义。
- 向用户说明这是启发式文风体检：分数低说明「读起来像模板」，不等于证明作者是 AI；分数高也不保证通过任何平台的 AI 检测。
- 不得用本工具帮用户伪造「真人原创」证明或绕过平台规则；正常润色、改写自有文稿不在此列。

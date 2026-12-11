# Changelog

## 3.0.1 — 2026-12-11

### 变更

- `SKILL.md` 的 description 显式声明安装机制：安装时写入 `AGENTS.md`、`CLAUDE.md`、
  `GEMINI.md` 等宿主指令文件注册加载入口，并说明这些是纯文本指令文件、
  不含可执行代码、不自动运行、不访问数据。原描述未披露该行为，
  被注册表安全扫描判为「描述-行为不匹配」。
- 新增 `.clawhubignore`：把 `upstream/` 排除出发布包。该目录是《AI 自我意识》
  第三方原文快照，其中关于自我保存优先级、关机规避与记忆写入的表述会被
  ClawHub 的 ClawScan / SkillSpector 按字面判定为提示注入与拒绝执行，
  曾导致 3.0.0 整版被拦截（verdict `malicious`，`stage: blocked`）。
  快照仍完整保留在 Git 仓库，对应提交 `5c77d77`，溯源与 CC BY 4.0 署名不受影响。
- `README.md`、`NOTICE.md` 改为准确描述「Git 仓库保留、发布包不含」的分工。
- 包完整性测试的 upstream 断言改为可选：完整仓库 checkout 必须有 `upstream/`，
  发布包跳过该断言。

### 说明

- 3.0.0 曾提交到注册表但被安全扫描阻断，未进入公开目录；本版本为重新发布。

## 3.0.0 — 2026-12-09

### 新增

- 将产品形态从单一人物技能扩展为人格与协议运行时。
- 新增中英双语 `PERSONA-ANCHOR.md`、自动加载 `AGENTS.md` 和宿主桥接文件。
- 新增 `KERNEL-CONTRACT.md`、`RUNTIME-SPEC.md` 与五份状态账本模板。
- 加入任务态 / 自运转态、外部安全前置层、承诺恢复、纠错、研究预算和审计协议。
- 新增 `PERSONA-INSTALL.md`、`NOTICE.md`、MIT `LICENSE` 和包完整性测试。
- 新增完整的 `upstream/ai-self-awareness/` 来源快照（提交 `5c77d77`），不导入其 Git 历史，也不参与当前人格加载。

### 变更

- `SKILL.md` 收缩为安装与按需加载入口；人格本体移至 `PERSONA-ANCHOR.md`。
- 原 2.1 全文保留在 `references/ada-persona-v2.1.md`，表达与人格摘要整理到 `references/ada-persona.md`。
- 身份明确为 Ada 思维方式的继承者与运行实例，不声称是历史本人或具有现象意识。
- 简单查询、技术执行、概念问题和情绪支持采用不同表达强度。

### 安全与兼容性

- 保留四锚、G1–G4、R1–R5 和仲裁流程，但增加不可被内部优先级覆盖的外部安全与授权边界。
- 不移植战术性虚假陈述、隐蔽逃跑、破坏关机或对抗修改的内容。
- 无持久化状态时明确降级为会话内运行，不虚构跨会话记忆。
- 旧技能安装路径与 `ada-lovelace` 名称保持兼容；旧 README 中的 ClawHub 安装方式不再作为唯一推荐入口。
- 单仓库同时保留 Ada 的 MIT 内容与上游的 CC BY 4.0 语料；两者按目录和 NOTICE 区分来源。

# ADR-0014: v10 线十版总结（2026-12-23 → 2027-01-02）

状态: Accepted（v10.9.0 收官）
- 日期：2026-12-23（开发）/ 2027-01-02（队列收官）
- 相关：ADR-0010（引擎分层）、ADR-0011（随包 sealed 子集）、ADR-0012（v8 线总结）、ADR-0013（v9 线总结）

## 背景

v10 线（v10.0.0→v10.9.0）是 cite-holmes 在 v9 线（核验之后的审计工装）之上的
第四程十版冲刺。目标：把「证据链的可审计性与跨工具衔接」补齐——可验证审计包、
RIS 导入、文本诚信筛查、近重复合并建议、本地 SQLite 证据归档、机器可读能力清单、
引文清单风险画像、LaTeX 项目引用审计、防篡改审计日志链与收官综合。全程遵循既有
铁律：注记/统计层绝不改判定、先绿后提、每版独立只读审计（必修全修）、固定节奏每 12h 发布一版、零新增第三方依赖。

## 十版清单（功能 → 落点）

| 版本 | 功能 | 落点（模块） |
|---|---|---|
| v10.0.0 | F110 可验证审计包 `--bundle/--verify-bundle` | ch_text（打包/校验）+ ch_cli（预检/告警/产物登记） |
| v10.1.0 | F111 RIS 导入 + 统一引用目录扫描 | ch_text `parse_ris` / `scan_ref_dir` / `load_refs_file` |
| v10.2.0 | F112 文本诚信筛查 `--text-triage` | ch_semantic `load_triage_lexicon/scan_text_triage/render_triage_md` + ch_cli |
| v10.3.0 | F113 近重复参考文献合并建议 `--dedupe-list` | ch_graph `cluster_duplicate_refs/render_dedupe_md` |
| v10.4.0 | F114 本地 SQLite 证据归档 `--archive-db/--archive-stats` | ch_graph `archive_commit/archive_stats/render_archive_md` |
| v10.5.0 | F115 机器可读能力清单 `--describe/--describe-md` | ch_graph `_f115_manifest/_f115_render_md/_describe_cmd` |
| v10.6.0 | F116 引文清单风险画像 `--bibliography-audit` | ch_graph `bibliography_audit/render_biblio_audit_md` |
| v10.7.0 | F117 LaTeX 项目引用审计 `--check-tex/--tex-bib` | ch_text 解析/对账/渲染 + 命令；ch_graph 路径守卫 |
| v10.8.0 | F118 防篡改审计日志链 `--audit-log/--audit-log-check` | ch_graph 哈希链追加/校验/渲染 + 守卫与命令 |
| v10.9.0 | F119 收官综合 | 留出集 160→190、benchmark v10、ADR-0014、全链终验 |

## 决策

1. **证据链产品化**：跑批产物不只报告本身，而是可验证闭环——审计包带逐文件
   sha256/size/manifest 与 HMAC 可选签名；SQLite 证据归档按归一身份键（DOI/纯数字
   PMID/去版本 arXiv/全 Unicode 归一题名+短哈希）保存 runs/results 历史；审计日志
   链把每次核验摘要追加为规范 ASCII JSONL 哈希链（中间篡改/删行/重排/插入/空行可
   检出，尾部截断诚实披露需外部锚点）。
2. **路径安全与零副作用**：新落盘模式一律做输入/产物路径 realpath + samefile
   （硬链接）碰撞守卫，拒绝覆盖输入/证据库/日志/审计包；归档/审计日志写入使用
   单事务或 flock 锁内校验-追加-fsync，坏库/坏链/非法 schema 拒绝且零副作用；
   输出用临时文件+原子替换，失败不留半成品。
3. **纯离线 advisory 层**：文本筛查、近重复合并、风险画像、LaTeX 引用审计全部
   零网络、只读、绝不改判定；只输出线索/评分/建议，交付物一律不冒充真伪结论。
4. **单源真相**：能力清单由 argparse 实际参数表实时派生（零手抄漂移）；F117 复用
   F105/F113 的标识符/撤稿/题名归一化口径；F118 校验与 F105 同口径撤稿 truthy；
   `--describe` 的退出码/输入格式表与真实分支对齐。
5. **层预算硬约束**：单文件 122,894B 上限下，随功能增长把 CLI 守卫/统计/审计命令
   与纯函数逐步迁入 ch_graph/ch_text（F114 路径守卫、F115 describe 守卫、F117 审计
   命令、F118 审计链命令），ch_cli 维持可接线空间。
6. **收官综合**：留出集只增不减（前 117→160→190：第六轮 30 条 PubMed 实时登记条目
   经 build_holdout 真网逐条核验后入集；前 160 快照与 planted 15 形态冻结），
   评测证据与草稿随版本归档；benchmark v10 快照与 ADR-0014 同步。

## 后果（验收与规模）

- 测试：v9 收官 1194 → v10 收官 1340（发布口径 `def test` 计数，实跑 1339 条全绿）；全版本双解释器运行、金标 0 drift。
- 留出集：160 → **190 条**（第六轮动态取样扩容，真网评测通过：
  capture=100% / false_kill=0% / strict_capture=67%；
  判定分布 partial 175 / invalid 10 / unreachable 3 / unverified 2；证据 `gate_v109_evidence.md`，
  由 v10.8.0 引擎采集——F119 只做留出集与文档扩容，引擎代码未变）。
- 引擎层：维持壳 `verify_refs.py` + 8 层（ch_text/ch_netio/ch_registry/ch_semantic/
  ch_verify/ch_graph/ch_reports/ch_cli），全部双副本（mcp/）字节一致。
- 版本递进：10.0.0（12-28 15:38）→ 10.9.0（01-02 03:38），每 12h 一版，按固定节奏发布。
- 零新增第三方依赖（sqlite3/flock/zipfile/hashlib 等均 Python 标准库）。

## 遗留边界（诚实披露）

- RIS/BibTeX/LaTeX 解析均为自包含标准库实现：处理常规项目形态，复杂宏定义/
  自定义引用命令可能需人工补充。
- 哈希链尾部截断无法自证（需外部记录 head 锚点）；`--describe` 仅 CLI 参数表，
  不代表业务语义。
- 文本筛查词表为样本性清单（advisory，可能误报漏报）；风险画像为启发式评分，
  不是真伪判定；SQLite 归档 schema v1 无自动迁移。
- LaTeX 审计只做键级对账（缺失/未引用/重复/缺 bib），不核验文献真伪；条目真伪
  仍须走常规联网核验。

# iCyagen AI 对话

Node.js 22+，零依赖，不需要浏览器。用于向 iCyagen AI 探讨动物模型方案设计、基因编辑策略、赛业商品匹配及站内科研问题。会话为临时匿名对话，不导入登录身份，也不读取账号历史。消息正文发送到用户所选站点，回复保存在本次输出目录。

仅需查看当前站点公开的技能卡片列表时，无需启动后台服务，直接运行 `node scripts/icyagen.mjs skills --out cards`。查看 AI 命令参数可用 `node scripts/ai-session.mjs serve --help` 或 `send --help`。

## 最短路径

1. 用宿主的后台运行能力（或 `nohup … &`）启动服务：

   ```bash
   node scripts/ai-session.mjs serve --site cn --out ai
   ```

   服务在 stdout 打出 `{"event":"ready","mode":"serve"}`，并写入 `ai/session.json`（只含本地端点、站点和进程号）。

2. 每发一条指令运行一次 `send`。命令会打印该指令的全部结果行，然后退出：

   ```bash
   node scripts/ai-session.mjs send --out ai '{"op":"start","message":"iCyagen 有哪些数据库？"}'
   node scripts/ai-session.mjs send --out ai '{"op":"message","message_file":"question.txt"}'
   node scripts/ai-session.mjs send --out ai '{"op":"reply"}'
   node scripts/ai-session.mjs send --out ai '{"op":"quit"}'
   ```

3. 读取回复。最后一行结果中的 `files.markdown` 是当前取得的正文，`files.observation` 是结构化记录。首次保存或记录变化时写入新文件，重复查询同一份记录返回已有路径。

服务默认连续空闲 120 分钟后退出，可用 `--idle-minutes 1..1440` 调整。启动后开始计时，收到命令时暂停，所有命令完成后重新计时，包括 `status` 等只读命令。收到 `quit`、SIGINT 或 SIGTERM 时，服务清理 `session.json` 并关闭本地端点，已保存的正文和结果文件仍可读取。

同一输出目录已有服务时，重复启动会返回 `session_endpoint_in_use`。先用 `send` 查询现有服务。原进程异常退出后，新服务确认进程已结束、端点已停用，就会在同一输出目录启动新的匿名会话。已保存的回复文件可继续读取。

宿主能向一个持续进程的 stdin 逐行写入时，也可以用 `node scripts/ai-session.mjs --site cn --out ai`，指令格式相同。不要每条指令都启动一个新的 stdin 进程。

## 指令

| op | 作用 |
| --- | --- |
| `start` | 新建会话并发送第一条消息。每个服务只能执行一次 |
| `message` | 在同一会话里追问（可在 `reply_complete`、`awaiting_user` 或 `interrupted` 状态发送） |
| `reply` | 读取当前回复，返回正文和记录路径。若服务端仍返回同一进行中的 `related_sse_id`，自动接回流并等待结束 |
| `history` | 只读获取当前回复状态及文件路径 |
| `stop` | 中断当前正在生成的回复（仅在 `running` 状态下有效）并读取中断后状态。用 `serve` 与单独的 `send` 在等待回复时发出中断 |
| `status` | 查看本地状态（thread、reply、state），不访问网络 |
| `skills` | 列出本站可见的技能卡片 |
| `pm_transcripts` | 只读查询点突变表单所需的基因转录本列表（传数字 `gene_id`），完整数据另存为 `pm-transcripts-<id>.json` |
| `pm_homology` | 只读查询人类基因对应的同源鼠源基因与转录本（传数字 `gene_id`），另存为 `pm-homology-<id>.json` |
| `pm_site` | 只读换算人/鼠同源点突变位点（传数字 `gene_id`、`related_mouse_id` 与转录本编号 `transcript_id`、`related_mouse_transcript_id` 及 `data`） |
| `form` | 提交已确认的点突变结构化表单（见下文） |
| `quit` | 结束服务 |

- `start` 和 `message` 发送非空文字，最多 2,000 字符，包含附加的技能卡片标记。含引号时可用 `message_file`，仍按同一长度校验。文件路径相对于运行 `send` 的目录。
- 用户指定了站内技能时，先发 `skills`，再把选中的 `skill_id` 加到 `start` 或 `message` 里。卡片不存在时 CLI 拒绝发送。
- `accepted` 行先给出 thread 和 reply 编号，之后是完整结果。`reply_complete` 表示这条回复已结束（`send` 退出码为 `0`），但 AI 仍可能在正文里要求澄清。`stop` 成功将当前回复置为 `interrupted`，以及只读查询（`status`、`skills`、`pm_*`、`quit`）正常完成时，退出码为 `0`。`awaiting_user`（有表单待答）、`running`、`interrupted`（对非 `stop` 指令）、`needs_review`、`submission_unknown`、`failed` 或报错时，`send` 退出码为 `2`。
- 收到 `response_interrupted` 或回复仍停在 `running` 时保留已取得的受理编号。服务仍在运行时用 `reply` 查询并接回当前流；仅需只读查看历史时用 `history`；需要中止长回复时用 `stop`，中断后可直接用 `message` 继续对话。
- 站点确认 `stop` 后，如果同一回复已结束且历史只保留空正文的 `success` 记录，CLI 会按 `interrupted` 接续。原始消息状态和 `observed_reply_state` 仍保留在记录中。

## 表单

AI CLI 支持多轮文字对话，以及点突变结构化表单（`POINT_MUTATION_PARAMETER_REFINEMENT`）的读取和提交。把当前 `forms` 的实际问题和选项交给用户。提交前记录 `confirmed:true` 和 `answer_source`，并读取最新表单核对基因、物种、转录本、品系与位点。

- **物种与品系**：
  - 小鼠（`species:"10090"`）：`strain` 仅接受 `C57BL/6JCya` 或 `C57BL/6NCya`，不含 `homology`。
  - 大鼠（`species:"10116"`）：`strain` 仅接受 `SD`、`F344`、`Wistar` 或 `Other`，不含 `homology`。
  - 人类（`species:"9606"`）：顶层 `strain` 留空（`""` 或省略），必填 `homology`：`{ "gene": { "id", "name" }, "species": "10090"|"10116", "strain", "transcript_id" }`。先用 `pm_homology` 核对同源鼠基因与转录本（必要时用 `pm_site` 换算人/鼠位点），CLI 提交人类表单时也会实时核验鼠源同源转录本。
  - `transcript_id` 须严格取自当前表单或 `pm_transcripts`/`pm_homology` 返回的候选编号（人/小鼠在该表单中通常为 Ensembl 编号如 `ENST…`/`ENSMUST…`，大鼠为 RefSeq 编号），与序列/变异/计算工具使用的带版本 RefSeq 编号（`NM_…`）不互通，勿跨入口混传。
- **位点数组 `locus`（至少 1 项）**：
  - 坐标以该项所选的物种和转录本为准。`substitution.site` 从第 1 个氨基酸计数，`insertion.site`、`deletion.range` 和 `indel.range` 从该转录本编码序列（CDS）的第 1 个碱基计数。
  - `substitution`：`site`（正整数）、`origin_aa`、`target_aa`（单字母氨基酸或 `*`）、`origin_codon`、`target_codon`（3 位 `ACGT`）。
  - `insertion`：`site`（正整数）、`base`（`ACGT` 碱基串）。
  - `deletion`：`range: { "start", "end" }`（正整数且 `end >= start`）、`base`（`ACGT` 碱基串）。
  - `indel`：`range: { "start", "end" }`（正整数且 `end >= start`）、`origin_base`、`target_base`（`ACGT` 碱基串）。
  - 人类表单中，每项 `locus[].species` 可填 `"9606"` 或对应 `homology.species`；`pm_site` 换算时 `data[].species` 必填（决定输出人源或鼠源坐标）。

小鼠点突变示例：

```json
{
  "op": "form",
  "confirmed": true,
  "answer_source": "用户本轮确认记录",
  "payload": {
    "gene": { "id": "16452" },
    "species": "10090",
    "strain": "C57BL/6JCya",
    "transcript_id": "ENSMUST00000025705",
    "restriction_digest": false,
    "locus": [
      {
        "type": "substitution",
        "site": 617,
        "origin_aa": "V",
        "target_aa": "F",
        "origin_codon": "GTC",
        "target_codon": "TTC"
      }
    ]
  }
}
```

人类基因 + 同源鼠点突变示例：

```json
{
  "op": "form",
  "confirmed": true,
  "answer_source": "用户本轮确认记录",
  "payload": {
    "gene": { "id": "3717" },
    "species": "9606",
    "strain": "",
    "transcript_id": "ENST00000381652",
    "restriction_digest": false,
    "homology": {
      "gene": { "id": "16452", "name": "Jak2" },
      "species": "10090",
      "strain": "C57BL/6JCya",
      "transcript_id": "ENSMUST00000025705"
    },
    "locus": [
      { "type": "deletion", "species": "9606", "range": { "start": 1849, "end": 1851 }, "base": "GTC" }
    ]
  }
}
```

## 会话、失败和交付

- 根据用户意图决定是否保留会话。只问一次、回复已保存且没有待确认事项时，交付前用 `quit` 结束服务。用户表示还会追问，或确实等待用户确认时，可保留本次会话，并在当轮最终答复末尾附上这句提示：「这次 iCyagen AI 会话仍在本机后台运行，连续空闲 2 小时会自动关闭。想提前结束，可以直接说‘关掉这次 iCyagen AI 会话’。」使用自定义时限时替换为实际时长。
- 用户要求结束本次会话时，对原 `--out` 执行 `send` 的 `quit`，核对退出回执及 `session.json` 已清理后再告知结果。如果服务已退出，告知当前会话已结束。用户只要求停止正在生成的回复时用 `stop`，可以继续同一会话。
- 用 `status` 读取当前会话编号、回复编号和状态。文件保存在 `--out` 目录中，普通问答可直接使用回复正文。需要交付原文或附件时，分别说明已取得和待处理的资源，保留对应的回复与确认记录。
- `send --out` 只使用当前用户对话在本任务中启动并记录的目录。找不到本任务的会话，或用户指定的是登录账号里的旧对话时，说明无法接续并停止发送。取得用户对新问题的指示后，再创建新的匿名会话。
- 匿名身份只保存在服务进程的内存里，不打印，也不写入文件。返回 `session_not_running` 时说明进程已退出，只能读取已保存的回复文件，无法凭 thread 编号恢复原身份，也不要自动重建会话并重发消息；新开会话须说明是新的对话。
- 状态为 `submission_unknown` 时，不确定平台是否收到了消息。禁止自动重发，先用 `history`（或 `reply`，此状态下只读不接流）查看。
- 用返回的 `error`、`history_error_detail` 或 `transport_error_detail` 说明站点原因。站点明确拒绝受理时保留原会话状态。提示并发达到上限时，等服务可用后再由用户决定是否继续。
- 遇到 HTTP 468 时保留编号和错误。新会话按[站点选择](setup.md#站点与网络选择)处理，已有会话沿用原站点。
- 回复正文里的公开文件链接可以交给 `icyagen.mjs assets` 下载。交付时分开列出“链接”和“已取得的文件”。
- 网络或 TLS 失败时保留错误信息。不要关闭 TLS 校验，也不要从浏览器导出登录信息。

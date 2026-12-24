# 本地结果、文件与接续

有结构化结果时可直接整理为用户需要的 CSV、文本或本地图表，保留原始响应、计算口径和数据单位。序列比对可从结果组的 `data` 按原样导出带空位的对齐序列，并用各列实际字符核对站点标记。网页交互图及登录态附件由用户或宿主在官网处理。交付中写清文件来自原站下载还是基于响应重新整理。

## 输出选项

普通问答以对话回复交付。宿主按用户需求选择导出表格、下载原文件或整理报告。`--out` 指定 CLI 本地结果目录，相对路径基于调用时的工作目录。普通问答用本任务的工作目录，用户指定的交付位置由宿主处理。接续时使用原 `--out`。

`genes`、`search`、`catalog`、`disease`、`models`、`transcripts` 接受 `--tables`：

- `default` 保留常用概览和一行一条记录的明细。基因基础详情放在 `genes.json`，单条疾病基础详情放在 `disease.json`。模型表型和策略保存在 `models.json`。
- `none` 本次只写查询结果 JSON。接续时此选项跳过之前的 CSV 更新，使用 JSON 核对本次结果。
- `extended` 在 `default` 的基础上增加基因基础明细表或单条疾病基础详情表。

查询结果 JSON 保留来源、状态与接续所需信息。CLI 标准输出提供状态和文件位置，宿主读取对应结果后回答用户。离线 `plan` 直接向标准输出返回预览。

## 基因

`genes.json` 包含 `schema_version`、`operation`、`origin`、`signature`、`sections`、创建/更新时间、`entries`、`status`。每条 entry 保留 `input_index`（从 1 起）、原始 `input`、`species`、`status`、`search`、`resolution`、`sections`、`source_url`。

- `search` 保留全部已取候选、各页响应/请求、`total`、完成状态和错误。
- `resolution` 保存实际匹配记录、匹配方式、待选候选，或数字 ID 物种不匹配时的 `observed` 实际基因信息。
- `sections` 的分页列表保留 `rows`/`pages`/`total`；单响应保留 `data`/`source`；表达保留 `cell`/`tissue` 与各自来源。
- 遇到异常空页或行数超过站点声明总数时，保留已核验的页。基因搜索另外按物种和基因编号核对页内、跨页重复及缺失标识。用相同查询执行 `--resume` 会从首个异常页继续。
- `source` 与 `tables/*.csv` 中的 `request_url`（如 `/api/v1/...`、`/api/store/search`、`/api/v1/store/search`）仅用于接口追溯，不要当成官网可点击浏览页面交给用户；不包含凭据。

本地校验已经拒绝、未向平台发送的行，标为“本地校验，未请求平台”，来源留空或指向本次本地记录，不能用未请求的接口地址冒充平台响应。按编号构造的商品链接也须区分“根据编号构造”与“实际打开核实”。

默认的 `genes.csv` 是一行对应一条用户输入的概览。`tables/*.csv` 将模型、疾病、转录本、同源、表达等一对多数据展开为每记录一行，附可用的输入标识、页码、获取时间和请求地址。表格只含实际取回的记录，覆盖范围以 JSON 中的状态和 `total` 为准。

| 状态 | 含义 |
| --- | --- |
| `complete` | 本次请求范围已完整取得（不代表全平台或全部科研信息完整） |
| `partial` | 部分板块/页面未完成，或达到 `--max-pages` 预算上限 |
| `not_found` | 在本次物种与检索范围未取得匹配记录 |
| `needs_input` | 多条匹配、只有模糊匹配或输入不符合要求，需消歧/确认 |
| `failed` | 本次请求失败，不表示库内没有记录 |
| `not_applicable`（板块） | 网站在该物种或模型类型下不提供该板块（如鼠基因无疾病/药物、商品鼠无精子库、精子库鼠无表型），不是生物学否定 |

## 工具

`tasks.json` 保存工具名、站点、输入解析来源、签名及每批任务。每批包含原始行号/标签 `members`、实际提交 `payload`、`status`、任务 `id`、结果 URL、提交响应和最后一次查询响应（序列比对和 AAV 衣壳产量预测另保留 `raw_inputs`；AAV 完成时另写入 `wt_reference` 和 `tables/aav-scores.csv`）。CLI 提交均为匿名任务，不会进入用户登录后的官网“历史”页；交付时给出完整任务 `id` 与 `tasks.json` 记录的实际结果链接（不截断编号，不手拼站点域名）。

- `pending`：尚未提交；`submitting`：已记录即将发送、尚未取得可靠回执；`running`：平台仍在运行，继续查同一任务。
- `needs_input` 表示提交前已发现输入问题，`preflight_failed` 表示只读校验未完成。这两种状态都尚未创建该批计算任务。查看 `preflight.rows` 的原始行号、核验来源和原因。暂时失败时用原输入及 `--resume` 重新校验，改输入时只处理受影响且未提交的行。
- `submission_rejected` 表示站点明确拒绝请求体校验。查看 `error_detail.validation_fields`，确认修正后的输入并用新目录提交。
- `submission_unknown` 表示受理未确认。先查原回执与原任务，避免重复提交。
- `unknown`：返回结构或状态不足以判断；`failed` 与 `partial` 保留错误和已有结果。
- RNA 剪接和致病性结果按输入逐条核对身份、行状态和预测正文。ASO 核对候选数组及站点提供的总数。发现缺项时标为 `partial`，保留原始结果及对应问题。逐条缺项见 `result_validation`，其中行号从 1 开始，计算批次内可结合 `members` 映射原输入。
- 显式 `--resume` 时，对已有编号的 `failed`、尚未取全结果的 `partial`（参数不符、比对或 AAV 结果校验不符者除外）以及重新校验后发现缺项的旧版剪接、致病性或 ASO `complete` 记录执行只读 `GET` 复查，前次失败响应保留为 `previous_failure`，绝不重新提交 `POST`。

批成员与结果可能是一对多关系，不能仅按数组下标关联：先核对结果自身的基因、转录本、变异/目标等标识；无法确立逐行对应时交付本批结果并注明待映射。

## 文件与接续

- **逐个核对附件**。按 `assets.json` 的 `records[].input_index` 对照输入链接及货号。只有对应记录为 `complete`、本地文件可读且已核对相关正文，才可引用其内容。保存成功只表明取得文件。引用时注明文件名和页码、章节或表名。
- 下载失败时，CLI 的 `failed_input_indices` 列出失败项的输入序号（从 1 开始）。某条记录为 `failed` 时保留原因，说明该附件未取得。文件无法解析时说明正文未读到。不能用其他附件、文件名或链接推测其内容，也不能将未核实写成 0 条。重试成功后以实际读到的内容为准。

- **公开文件下载（`assets` / `genbank`）**：`assets` 接受含 1–20 个公开 HTTPS 链接的 JSON 数组，仅允许白名单域名（`www.icyagen.cn/com`、`www.cyagen.cn/com/jp/kr`、`web.cdn.cyagen.com`、`rdgta.cdn.cyagen.com`），单文件上限 30 MB。运行 `node scripts/icyagen.mjs assets --input links.json --out files` 后，从 `assets.json` 核对来源、文件名、字节数和 SHA-256。按文件特征识别 `pdf`、`png`、`jpg`、`webp`、`xlsx`、`docx`、`zip`、`gb`；单条失败记 `failed`（整体 `partial`）。`genbank` 下载单条转录本对应的 `.gb` 文件。去除 query 参数的链接与版本号、序列区段和 SHA-256 校验存入 `genbank-<id>.json`。交付链接前核对它来自公开站点且不含访问密钥或签名参数。
- **接续与原子保存**：数据库、目录和计算命令均逐步原子保存 JSON。`--resume` 要求原输出目录、输入、站点及参数一致；改变任务请使用新目录。恢复时重用已完成数据、继续未取分页或只读复查已有任务，不自动重算未知提交。已有计算任务编号时也可以直接用 `result --tool TOOL --task-id ID --out <新目录>` 只读取回，或用 `enable-splicing --task-id ID --out <新目录>` 为既有致病性任务补开剪接展示（写入 `pathogenicity-splicing-<id>.json`，回执未知或查询失败时原目录加 `--resume` 只读复查）。变异解析的逐行结果保存为 `variants.json`，有效子集为 `resolved-inputs.json`，原始 `input_index` 保持不变。
- **目录锁**：同一输出目录一次只运行一个命令。`.icyagen-lock` 存在时先检查其中记录的进程号是否仍在运行；确认进程已结束且无其他执行者后再移除遗留锁。删除锁不改变 `submission_unknown` 的语义。
- **退出码**：`0` 表示全部完成；`2` 表示有部分结果、待输入或未完成任务；`1` 表示参数、文件或传输等启动/执行错误。退出码须对照实际输出内容核验。

## 请求错误

直接读取失败时，先看终端提示和输出目录中的 `request-error.json`。批量查询和计算在相应条目保存 `error_detail`。其中保留可用的 HTTP 状态、业务码、消息码、站点消息、校验字段、请求追踪编号和重试等待时间。用户需要更正输入时，说清站点指出的字段。站点限流时按等待时间安排只读复查。超时或网络失败时先按任务接续规则核对原请求。

当任务返回失败状态但站点没有具体原因时，CLI 会提示核对任务编号、工具和站点。业务码相同的错误应结合原始消息解释。

## AI 回复与会话接续

见 [AI 对话的会话、失败和交付](ai-http.md#会话失败和交付)。

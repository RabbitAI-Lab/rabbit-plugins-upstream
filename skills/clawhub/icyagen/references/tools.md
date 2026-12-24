# 工具任务：输入到结果

序列查看和突变查看属于资料读取。序列比对、AAV 衣壳产量预测、RNA 剪接、致病性预测和 ASO 设计会在平台新建计算任务。

## 最短路径

| 目标 | 命令 | 读哪里 |
| --- | --- | --- |
| 查基因的转录本外显子/CDS 坐标与 ASO 范围 | `transcripts --id GENE_ID --mode tool\|all --out exons` | `transcripts-<id>.json`、`tables/transcripts.csv` 和 `tables/transcript-exons.csv` |
| 取一条转录本的序列 | `sequence --id GENE_ID --transcript NM_… --type CDS\|mRNA\|protein\|pre-mRNA --out seq` | `sequence-<id>.json` 的 `response.data.sequence` |
| 一键生成并下载 GenBank `.gb` 文件 | `genbank --id GENE_ID --transcript NM_… --type mRNA\|Protein --out gb` | `gb/asset-1.gb`、`genbank-<id>.json`（含 `gb_check`）和 `assets.json` |
| 列出转录本上的变异 | `mutations --id GENE_ID --transcript NM_… --type transcript\|protein --out muts` | `mutations-<id>.json` 的 `response.data` |
| 按编号查单条/多条变异详情 | `mutations --id GENE_ID --transcript NM_… --mutation-id ID[,ID2] --out info` | `mutations-info-<id>.json` 的 `response.data` |
| 把编码转录本 HGVS `c.` 解析成可提交的输入 | `resolve --input variants.json --out parsed` | `parsed/variants.json`（每行结果）和 `parsed/resolved-inputs.json`（只含成功行） |
| 提交剪接、致病性或 ASO 计算 | `tools --tool rna-splicer\|pathogenicity\|aso --input parsed/resolved-inputs.json --out run` | `run/tasks.json` |
| 比对自定义或数据库序列 | `tools --tool sequence-alignment --input alignment.json --out align` | `align/tasks.json` |
| 预测 AAV2/AAV9 衣壳相对产量 | `tools --tool aav-viability --input aav.json --out aav` | `aav/tasks.json` 和 `tables/aav-scores.csv` |
| 取回已有任务 | `result --tool TOOL --task-id ID --out recovered` | `recovered/result-<id>.json`（AAV 另生成 `tables/aav-scores.csv`） |
| 为已有致病性任务事后开启 RNA 剪接展示 | `enable-splicing --task-id TASK_ID --out splicing-enabled` | `pathogenicity-splicing-<id>.json` |

`plan --tool … --input …` 只在本地预览分批和提交参数，不发请求。用户只给了基因名时，先按[数据库指南](database.md)确定基因编号和转录本。

`sequence`、`genbank` 和 `mutations` 会先在该基因的转录本目录中核对完整编号。未匹配时返回 `needs_input`，从结果的 `transcript_lookup` 查看可用编号和查询来源。

| 工具 | 站点页面 | 限制 |
| --- | --- | --- |
| 序列比对 | `/tools/sequence-alignment` | 2–10 条同类具名序列（支持自定义与数据库序列混合） |
| AAV 衣壳产量预测 | `/tools/aav-viability` | AAV2/AAV9，1–20 条 21–30 nt（3 的倍数）ATGC 序列 |
| RNA 剪接 | `/tools/rna-splicer` | 每批 5 条，结果中的同源位点可转投新任务 |
| 致病性预测 | `/tools/pathogenicity` | 每批 5 条，可同步或事后开启 RNA 剪接 |
| ASO 设计 | `/tools/aso` | 每个任务一条；外显子跳跃、包含或 mRNA 降解 |

## 先整理用户的一批数据

- 保留每条输入的原始行号或标签。确认物种、转录本及版本、变异写法和分析目标。
- VCF、基因组坐标、HGVS `c.`、蛋白坐标、转录本 mRNA 坐标和平台基因相对坐标不能混用；交付外显子表、GenBank 文件或位点说明时，也须写明数值所属坐标系。
- 缺少会改变结果的参数时，先问用户。网页的默认转录本或默认剂量不等于实验推荐。
- 超出单次限制时分批提交，并保留每条输入的归属。不要静默丢弃无效行，单独列出来。对于组内强耦合任务（`sequence-alignment`、`aav-viability`），或单批变异（≤5 条）中存在 `needs_input` 行时，先列出异常行请用户确认修正后同批提交或确认剔除，不要擅自丢弃异常行直接提交子集。

## 解析变异：`resolve`

输入是 JSON 数组，支持人（`human`/`9606`）、小鼠（`mouse`/`10090`）和大鼠（`rat`/`10116`）基因。每行写明 `mutation` 和目标 `transcript_id`（含版本）；`species` 可逐行填写或通过 `--species` 设整批默认物种，`label` 可选，`--max-pages` 可调整基因检索页数上限：

```json
[
  { "mutation": "TP53:c.215C>G", "species": "human", "transcript_id": "NM_000546.6", "label": "第1行" },
  { "mutation": "TP53:c.96+15_96+26del", "species": "human", "transcript_id": "NM_000546.6", "label": "第2行" }
]
```

支持 `基因或转录本:c.` 开头的以下写法，可以带内含子偏移（`96+1`）以及 UTR 前缀（`-28`、`*569`）：

| 类型 | 例子 | 平台返回的 alt |
| --- | --- | --- |
| 替换 | `c.215C>G` | 替换后的碱基 |
| 缺失 | `c.96+1del`、`c.1_3delCGT` | 空，结果自动带 `deletion_confirmed:true` |
| 重复 | `c.88_96+1dup` | ref 重复一次 |
| 插入 | `c.1014_1015insT`（必须写两个相邻位置） | 锚定碱基加插入序列 |
| 缺失插入 | `c.1043_1051delinsG` | 写明的新序列 |
| 倒位 | `c.993+12_993+13inv` | ref 的反向互补 |

变异前后必须确有变化。插入的两个边界须在基因相对坐标中按顺序相邻。CLI 用目标转录本的外显子和 CDS 注释核对，识别编号连续但实际隔着内含子的情况。跨接点或缺少能证明相邻的注释时，保留原输入并标为 `needs_input`。

这些写法交给平台的 `/api/v1/mutation/analyze` 解析，CLI 不在本地换算坐标。只有以下检查全部通过的行，才会写入 `resolved-inputs.json`：

- 基因、物种和转录本与请求一致。
- 返回一个连续的参考区间，按 `end - start + 1` 计最多 50 bp。变异后的序列最多 100 bp，插入包含一个锚定碱基。解析入口有时会返回超长结果，仍需按提交范围检查。
- ref 等于返回序列在该区间的碱基。
- alt 符合上表的平台规则。
- 平台没有返回警告。

使用转录本作前缀时，CLI 先按完整编号核对候选基因的转录本目录。基因检索失败时保留原请求错误。

`resolve` 遇到 `p.`、基因组坐标或 VCF 会标为 `needs_input`。官网只读解析能识别部分 `p.` 和 `g.`。蛋白定位还要核对具体核苷酸变化，染色体位置还要核对组装版本、链方向和目标转录本。请提供经核对的 `c.` 写法或已有平台基因相对坐标与等位基因。当用户仅提供蛋白写法（`p.`）时，由于密码子简并（如终止密码子 `Ter`/`*` 可对应 `TAA`/`TAG`/`TGA`），即使在平台突变库查到某条 `c.` 记录，提交计算前也须先向用户确认具体的核苷酸变化与目标转录本，不要自行代选后直接提交。VCF 先根据确切记录和参考版本取得上述信息。平台明确拒绝跨外显子等输入时，保留拒绝原因和原行，逐条交付处理状态。

## 提交计算：`tools`

```bash
node scripts/icyagen.mjs plan --tool rna-splicer --input parsed/resolved-inputs.json
node scripts/icyagen.mjs tools --tool rna-splicer --input parsed/resolved-inputs.json --out splicing --wait-seconds 60
node scripts/icyagen.mjs tools --tool rna-splicer --input parsed/resolved-inputs.json --out splicing --resume
```

- 解析和提交必须使用同一站点。手写的输入文件也要带 `validation`（`confirmed`、`source_url`、`checked_at`；使用基因相对坐标的剪接、致病性及 ASO `exon.mode:"coordinate"` 另须写 `coordinate_system:"icyagen_gene_relative"`），变异类任务各行写 `gene_id, gene_name, transcript_id, gene_pos, ref, alt`。`validation` 只说明来源，不代表生物学验证。
- `plan` 离线检查格式并预览分批。`tools` 在新建 RNA 剪接、致病性或 ASO 任务前，读取同站点的基因和转录本数据。剪接和致病性核对确切转录本版本、参考区间及 `ref`。ASO 核对确切转录本版本、外显子编号或坐标范围，非空的选填变异另经站点只读解析。
- 校验问题见 `tasks.json` 的 `preflight.rows`。有异常的批次先留在原目录，独立且通过检查的批次可以提交。修正输入时只取未提交且需修正的行重新核对。查询暂时失败可用原输入和目录执行 `--resume`。
- 致病性预测与 ASO 的官网工具支持人类基因（`9606`）。RNA 剪接支持人、小鼠和大鼠。查询或解析到小鼠和大鼠基因后，可用于相应的 RNA 剪接任务。
- 致病性预测在输入文件顶层写 `sync:true`，才会同步展示 RNA 剪接。如果提交时未开 `sync:true`，事后经用户确认可用 `enable-splicing --task-id ID --out dir` 开启同一任务的剪接结果展示并回取最新响应（属于写操作，仅在用户需要时调用）。
- 手写剪接或致病性任务须填正整数的基因相对起点（字符串）。`ref` 为 1–50 个碱基，可含 `N`，以站点参考序列为准。`alt` 最多 100 个碱基，只接受 A/C/G/T。遇到不确定的替代碱基先核实，避免删改原始输入。空 `alt` 只用于确认过的缺失，须带 `deletion_confirmed:true`。
- 回查展示设置时，`show_rna_splicer` 仅表示展示开关，`splicing_results_available` 才表示已取得剪接正文；开关为真但正文未就绪时须如实说明并提示复查，不能据此交付剪接结论。
- 补开剪接时，回执丢失或结果读取失败会保存在原输出目录。用同一命令加 `--resume` 只查询原任务的展示开关和结果。
- RNA 剪接跨物种同源预测：已完成的结果中若返回 `orthologs[]`，每条已包含同源物种的 `gene_id`、`gene_name`、`transcript_id`、`gene_pos`、`ref`、`alt`（采用平台基因相对坐标）。经用户确认后，按需提取为 `inputs[]` 并附带 `validation`（`source_url` 指向原任务结果接口、`coordinate_system:"icyagen_gene_relative"`）即可直接提交新一轮 `tools --tool rna-splicer`。
- ASO：每行写 `gene_id, gene_name, transcript_id, mode`。
  - `skip_exon` / `include_exon`：需要 `aso_length`（15–30），以及 `exon:{mode:"number",number}` 或 `exon:{mode:"coordinate",coordinates:{start,end}}`。外显子编号和坐标区间可用 `transcripts --id GENE_ID --mode tool --out exons` 查得，查看 `tables/transcripts.csv` 的 `aso_coord_min`–`aso_coord_max` 与 `tables/transcript-exons.csv` 的逐外显子基因相对坐标。
  - 坐标模式使用正整数，按平台表单判定 `end - start ≤ 500`。范围和编号随转录本变化。选填 `mutation` 最多 200 个字符，具体可解析的写法由站点确认。
  - `degradation_mrna` 的转染方式为 `Electroporation`、`Gymnosis`、`Lipofection` 或 `Other`。CLI 接收 1–100,000 nM 的整数剂量，按用户提供的参数填写。糖基修饰与骨架修饰须是官网同组的 API 值：

    | `sugar_mods` | 对应的 `backbone_mods` |
    | --- | --- |
    | `5xMOE,10xDNA,5xMOE` | `19xPS` 或 `5xPS,9xPO,5xPS` |
    | `3xcEt,10xDNA,3xcEt` | `15xPS` 或 `3xPS,9xPO,3xPS` |
    | `2xLNA,12xDNA,2xLNA` | `15xPS` 或 `2xPS,11xPO,2xPS` |

- 每轮计算等待默认为 60 秒（可设 1–900），提交前的只读校验另计。未完成时退出码为 2，之后用 `--resume` 查同一任务。停止等待不会取消服务器上的任务。
- 平台仍报运行中时，即使进度已满，CLI 也会继续等待任务结束。
- `--resume` 需要原输出目录里的 `tasks.json`。找不到记录时先定位原目录，或使用已有任务编号执行 `result`。
- CLI 会把返回的 `arguments` 与本批提交参数对照，不一致时标为 `partial`。
- 一批输入可能对应多条结果，要按结果里的基因、转录本和变异核对，不能只按数组下标对应。
- 解读 RNA 剪接结果时，按接口返回的原顺序逐一报告 `result[].result.cut_infos[]` 的全部模式。平台优先按 `level_score` 降序，同分再按 `sort_level` 升序。保留原顺序，不要按单个字段重排或只总结顶层 `spliceai_acceptor` / `spliceai_donor`。
  - 每个模式列出类型、缺失和插入长度（`del_len`、`insert_len`）、移码（`frame_shift`）、是否提前终止（`stop_early`）及发生时的位置（`stop_early_pos`）。
  - 逐个核对 `cut_info.cut_site[]`。报告 DanQ（`org_pred_score` → `pred_score`）、SPTransformer（`wt_sp_score` → `mt_sp_score`）和序列特异性（`regular_p`）。SPTransformer 的两个数组都从 0 开始计数，受体 `acceptor` 取下标 1，供体 `donor` 取下标 2。缺少位点类型、对应分数或其他字段时标明该项未提供，保留真实的 0，不猜测或补零。
- 同一结果中的注释可能互相冲突，例如页面上的蛋白注释和 JSON 里的氨基酸字段不一致。遇到这种情况两边都保留，不要自行选定一方。

若 `submission_rejected` 附有校验字段，请先修正并核对输入，再用新目录提交。状态为 `submission_unknown` 时，平台可能已经收到但没有返回编号。不要换目录重新提交，先找回原任务。确实需要重算时，由用户决定，并说明可能产生重复任务。`failed` 或 `partial` 不会自动重算。已知编号的 `failed` 或尚未取全结果的 `partial` 任务可以用 `--resume` 只读复查（参数或比对校验不符的 `partial` 除外）。致病性任务刚提交时可能先返回通用 `ERROR`，CLI 会在本轮等待时间内再读取同一任务两次；之后仍是错误的，可以稍后用 `--resume` 复查。

CLI 取得的是 API 原始 JSON。用户需要平台的 Excel 或图示时，到结果页下载。由 Agent 生成的表格要标明"根据平台结果整理"。

## 序列比对

每批输入 2–10 条同类序列，可混用 `type:"custom"`（默认）与 `type:"database"`。CLI 保留原始输入，每条一次校验；核酸上限 90,000 个字符，接受 A/C/G/T/U。蛋白上限 30,000 个字符，接受标准氨基酸单字母、X 和一个可选的末尾 `*`。长度扣除空白，蛋白的末尾 `*` 在规范化时移除。条目名称须为 1–200 字符的单行文字，同批不可重复。

```json
{
  "type": "nucleotide",
  "inputs": [
    { "type": "database", "gene_id": "7157", "transcript_id": "NM_000546.6", "sequence_type": "CDS", "region": "all" },
    { "type": "custom", "name": "Mutant_CDS", "sequence": "ATGGAGGAGCCGCAGTCAGATCCTAGC..." }
  ]
}
```

- `database` 条目必填 `gene_id`（数字）、`transcript_id`（精确版本号）和 `sequence_type`（`nucleotide` 支持 `mRNA`、`CDS`、`pre-mRNA`；`amino_acid` 支持 `protein`）。`region` 默认 `"all"`，`pre-mRNA` 另支持 `"exon_N"` 或 `"intron_N"` 切片。
- `database` 条目可省略 `sequence` 和 `name`。新建任务时，CLI 会核对每项的转录本，即使已提供 `sequence`。省略序列时直接用 `tools` 在线校验并从站点自动拉取及按所选区域切片（跳过离线 `plan`，不必改回 `custom` 手工粘贴）；`intron_N` 只给有实际碱基的间隙编号。编辑过的序列用 `custom`。离线 `plan` 需要填 `sequence`。
- CLI 按网页规则把核酸中的 U 转成 T，并去掉蛋白序列末尾的终止符。原始输入和规范化后的输入都会保存。
- 用原输入接续数据库比对时会复用原任务保存的序列。自动查询的转录本、序列和坐标来源见 `tasks.json` 中的 `sequence_lookups`。
- 超过 10 条时，先和用户确认取哪些样本，或改用别的工具。
- 读结果时：`-` 表示空位；比对位置按列计数（包含空位），序列位置按原序列计数。数据库序列项在结果 JSON 中另保留后端返回的 `gene_id`、`cds` 和 `utr` 坐标注释。
- CLI 会按名称核对去掉空位后的序列和站点返回的数据库标识。校验未通过时保留原始结果并标记 `partial`。
- 核酸结果附带 `marker_check`，给出误标为匹配的列（从 1 开始计数）。标记行缺失或宽度不符时，`marker_check.status` 为 `unavailable`，仍可交付已校验的对齐序列。原始标记保留在响应中。
- 站内交互式比对图由宿主或用户在官网查看。参见[中文用户指南](https://www.icyagen.cn/learn/sequence-alignment-guide)。

## AAV 衣壳产量预测

指定血清型 `serotype`（`aav2` 或 `aav9`），并用 `inputs` 数组或 `fasta` 文本二选一提供 1–20 条 DNA 序列：

```json
{"serotype":"aav2","inputs":[{"name":"sequence 1","sequence":"TTTGATTTGGCGCTTACTAATACG"},{"name":"sequence 2","sequence":"CCTGGGACTTCTTTTCTGGTG"}]}
```

```json
{"serotype":"aav9","fasta":">seq1\nTCGGCCCAGCCGCATGAGGGGAGTAGTCGT\n>seq2\nAGTGACCAACCGATTCTGCTGGAGAAGGCT\n"}
```

- 每条序列仅允许 DNA 碱基 `A/T/C/G`，长度须为 21–30 nt 且为 3 的倍数（即 21、24、27 或 30 nt）。名称单行 1–200 字符、组内唯一、无英文逗号，首字符使用 `#` 和 `>` 之外的字符。`fasta` 文本中 `#` 开头行为注释，空名称自动编号为 `sequence N`。
- 官网后端对单次超过 20 条的输入会只取前 20 条，CLI 会直接拒绝超过 20 条的输入；超出时按需筛选或分成多批（每批不超过 20 条）分别提交，各批 `rank` 仅在批内排序。同批存在不合规序列时，先列出异常行请用户确认（补齐/修正后同批提交，或确认剔除后再提交）。
- `score` 是对数尺度的相对产量预测分（非绝对病毒滴度），可与同批 `wt_reference_score` 对照，`rank` 仅限批内比较；该模型仅适用于官网指定位点的 7–10 aa 肽段插入变体，氨基酸替换或其他位点改造不可直接套用（具体插入位点与参考序列见指南）。
- 任务完成后，CLI 按名称和序列逐条核对返回的 `score` 与 `rank`，校验通过后在输出目录写入 `tables/aav-scores.csv`（含 `wt_reference_score`）。参见[中文用户指南](https://www.icyagen.cn/learn/aav-capsid-production-prediction-guide)。

## 序列和变异详情

- 突变列表中的位点和标签只是线索。必须按确切的变异核对，不能借用同一位点上近似记录的结论。
- 用 `node scripts/icyagen.mjs mutations --id GENE_ID --transcript NM_… --mutation-id ID[,ID2] --out info` 查询最多 50 个不同的数字 ClinVar 编号。结果保存在 `mutations-info-<id>.json`。有编号未返回或记录无法匹配时状态为 `partial`，缺失编号见 `mutation_lookup.missing_ids`。结合返回的参考和替代碱基核对变异。
- 用 `node scripts/icyagen.mjs genbank --id GENE_ID --transcript NM_… --type mRNA|Protein --out gb` 下载原站 GenBank 文件，`type` 区分大小写。CLI 核对转录本或蛋白的版本号及序列区段，完整文件通过 `gb_file` 交付。校验结果及 SHA-256 保存在 `genbank-<id>.json` 的 `gb_check`。交付 mRNA `.gb` 时注明其内部坐标为转录本坐标（与网页基因相对坐标不同）；平台简化输出可能缺少 `DEFINITION`/`SOURCE`，且负链基因 mRNA 文件中的 `complement(...)` 修饰不可直接按基因组负链再次反向互补，须结合实际序列与翻译方向核对。
- 查转录本外显子/CDS 相对坐标：运行 `node scripts/icyagen.mjs transcripts --id GENE_ID --mode tool --out exons`（默认 `tool`，可选 `all`），输出 `transcripts-<id>.json` 以及 `tables/transcripts.csv`（含 ASO 坐标合法范围 `aso_coord_min`–`aso_coord_max`）和 `tables/transcript-exons.csv`。

## 没有 Node 时的 HTTP 格式

以下都在同一站点下请求。响应要先确认 HTTP 成功且 `code:200`，再读 `data`。

- 转录本外显子/CDS：`GET /api/v1/gene/transcripts?id=&type=tool`（或 `type=all`）
- 序列：`GET /api/v1/sequence?gene_id=&transcript_id=&type=`
- GenBank 生成：`POST /api/v1/sequences/entrance`，JSON 为 `{id, transcript_id, type}`（`type` 为 `mRNA` 或 `Protein`），再下载 `data.file_gb`
- 突变列表：`POST /api/v1/mutations`，JSON 为 `{id, transcript_id, type}`
- 突变详情：`POST /api/v1/mutations/info`，JSON 为 `{gene_id, transcript_id, ids:[...]}`
- 已知任务：`GET /api/v1/{tool}/{task_id}`，核对 `data.status`、`data.arguments` 和完整的 `data.result`，按[结果与接续](results.md#工具)交付部分结果或缺项
- 致病性事后补开剪接展示：`PUT /api/v1/pathogenicity/rna-splicer`，JSON 为 `{id: task_id}`，随后再 `GET /api/v1/pathogenicity/{task_id}`
- 序列比对提交：`POST /api/v1/sequence-alignment/submit`，JSON 为 `{"inputs":[{"type":…,"data":[...]}]}`（支持 `type:"custom"` 或 `type:"database"`）。保存返回的 `data.id`。
- AAV 衣壳产量预测提交：`POST /api/v1/aav-viability/submit`，JSON 为 `{"inputs":[{"serotype":"aav2"|"aav9","data":[{"name":…,"sequence":…,"status":"SUCCESS","message":""}]}]}`。保存返回的 `data.id`。

只查询用户提供的任务编号或本次产生的编号，不要枚举其他任务。

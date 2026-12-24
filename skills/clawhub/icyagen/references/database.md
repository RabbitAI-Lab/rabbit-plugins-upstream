# 批量数据库检索与获取

## 最短路径

```bash
node scripts/icyagen.mjs genes --gene TP53 --species human --sections basic,models,diseases,transcripts --out gene-results
node scripts/icyagen.mjs genes --input genes.csv --sections basic,models --out gene-results
```

1. 看命令输出的 `status` 和 `counts`，再看 `gene-results/genes.csv`。这份概览每行对应一条用户输入，`issue` 列写明未完成的原因。
2. 整理明细时读 `gene-results/tables/`。每条记录一行，并带上 `input_index, input, species, query_gene_id, query_gene_symbol, page, retrieved_at, request_url`。

   | 文件 | 内容 |
   | --- | --- |
   | `basic.csv` | 基因基本信息 |
   | `models.csv`、`diseases.csv`、`drugs.csv`、`references.csv`、`protein-interaction.csv` | 分页列表，每行注明所在页 |
   | `transcripts.csv` | 转录本，编号含版本 |
   | `homologys.csv` | 同源基因，`homolog_taxonomy_id` 为目标物种 |
   | `expression-tissue.csv` / `expression-cell.csv` | 表达，`unit` 列分别为 RPKM 和 nTPM |

   数据字段与上下文列重名时，数据字段改名为 `row_<字段>`。
3. 需要原始响应、候选列表或错误详情时，读 `genes.json`。

可查的板块：`basic, models, diseases, transcripts, homologys, expression, protein-interaction, drugs, references`。只取任务需要的板块。用户只说"相关资料"时，先取基础信息和与其目标直接相关的板块，并说明取了哪些。

## 输入与物种

- `--gene` 接受一个或多个以逗号分隔的符号或数字编号。`--input` 接受 TXT（一行一条）、JSON 数组和带表头的 CSV/TSV（`gene`、`symbol`、`id` 三者选一，`species` 列可选）。Excel 先由宿主转成 CSV 或 JSON。
- 物种支持 human/人类/9606、mouse/小鼠/10090、rat/大鼠/10116，可以逐行不同。
- 没有指定物种时，按任务背景判断。判断不了就问用户，不要默认人类。人类 TP53 和小鼠 Trp53 是两条不同的记录。
- 重复的输入各自保留行号，已完成的相同输入会复用结果。
- 检索结果按物种过滤，再核对编号、正式名称或别名。多条匹配或只有模糊结果时，状态为 `needs_input`。把候选交给用户，不要自动取第一条。

## 基因染色体带区

`genes` 随基础信息计算带区。`genes.csv` 的 `cytoband_*` 列和 `cytobands` 列提供方法、状态、坐标、命中的带区和来源。`genes.json` 的 `entries[].cytoband` 保存相同结果及适用的参考表 SHA-256。原始平台响应仍在 `entries[].sections.basic.data`。

- 回复基因位置时，注明组装版本、坐标和带区的计算方法。人类 GRCh38 主染色体使用 `interval_overlap`，按完整基因区间与 UCSC 带区表求交。`multiple_bands` 时按坐标顺序列出 `bands` 中的全部带区。 [UCSC GRCh38 染色体带区及原始数据说明](https://genome.ucsc.edu/cgi-bin/hgTrackUi?db=hg38&g=cytoBand)
- 小鼠 GRCm39 和大鼠 GRCr8 使用 `gene_start`，与 iCyagen 前台一致。用图中基因区间的起点，在当前染色体带区列表中查找首个闭区间命中。交付时写为「基因区间起点所在的带区」。
- `unverified` 时说明原因。有可用坐标时可单独报告坐标。平台原始 `genetics[].chromosome.data` 是整条染色体的带区列表。

## 分页与接续

`--max-pages` 为每个列表的读取预算，默认 20，允许 1–1000 页，每页请求 10 条。达到上限还有记录时，标为 `partial`。用户需要完整结果时，用相同的输入、板块和站点加 `--resume`，并提高页数：

```bash
node scripts/icyagen.mjs genes --input genes.csv --sections basic,models,diseases,transcripts --out gene-results --resume --max-pages 50
```

接续时如果列表总数变了，CLI 会停止该列表（`total_changed_resume_in_new_output`），这时应换新目录重新获取。总数没变，也不能证明内容没有更新。

## 整理时核对

- 区分四种情况：字段缺失、板块不适用（`not_applicable`，例如鼠基因没有疾病和药物板块）、获取失败、确实返回空列表。不要都写成 0 或"无关联"。
- 同源模型单独列出，不能称为目标人类基因的同物种模型。
- RPKM（组织）和 nTPM（细胞）不能直接比较高低。
- 细胞表达和组织表达分别保存。一个请求失败时，仍可使用已取回的数据和对应的明细表。`--resume` 继续读取缺失的一组。
- 一对多的数据保留各自编号和来源，不要合并成一段文字。
- 以下数量各自保留，不能互相代替：基因库的关联模型总数、商城检索命中数、本地筛选后的候选数，以及详情页概览计数与列表的 `total`。
- 列表可能出现重复的模型编号。返回条数不等于唯一模型数，需要时另算唯一数，并说明原因未知。
- 不同板块对同一转录本给出不同的外显子数时，两列都保留并注明来源。
- 做交集、差集或多基因比较时，先说明按什么键匹配（模型和疾病用编号，转录本含版本），再在本地连接 `tables/` 中的表。只取了一页数据时，结论只适用于已取的范围。

## 原始 JSON 的结构

`genes.json` 中每个 `entry.sections` 的结构：

| 板块 | 位置 |
| --- | --- |
| models / diseases / drugs / references / protein-interaction | `rows`，分页原始响应在 `pages`，总数在 `total` |
| transcripts | `data.data` |
| homologys | `data[物种编号]`，基因编号在 `id` |
| expression | `cell.data.data`、`tissue.data.data`，单位在 `units`。`cell.status` 或 `tissue.status` 为 `no_data` 时，表示该板块查询成功，站点没有可展示的记录。 |
| basic | `data` |

路径或类型不符时，标为结构待核对，不要用默认的空数组冒充"平台没有数据"。

## 不使用 Node 时的 HTTP 格式

使用用户选定的站点。要求 HTTP 成功、返回 JSON 且 `code:200`，数据在 `data`。这些是网站前台接口，不是正式的开放 API。被拒绝访问不等于没有数据。

| 资料 | 请求 |
| --- | --- |
| 基因检索 | `POST /api/v1/search`，JSON 为 `{"type":"gene","keyword":"TP53","filters":[{"field":"taxonomy_id","value":"9606"}],"number":1,"limit":10}` |
| 基本资料 | `GET /api/v1/gene/{id}`，核对 `data.id` 和 `data.species` |
| 转录本 | `GET /api/v1/gene/{id}/transcripts`，列表在 `data.data` |
| 关联列表 | `POST /api/v1/gene/{id}/{section}`，JSON 为 `{"filters":[],"number":1,"limit":10}`；列表在 `data.data`，总数在 `data.meta.total`，递增 `number` 翻页 |
| 表达 | `GET /api/v1/gene/{id}/expression`（细胞），加 `?mode=organization` 为组织 |

这些 POST 只用于查资料。同样的重试方式不能用在计算提交或 AI 对话上。

# 从疾病、模型、突变、工具目录或学习中心开始查找

## 最短路径

```bash
node scripts/icyagen.mjs catalog --out tools-catalog
node scripts/icyagen.mjs search --type gene --keyword TP53 --out gene-search
node scripts/icyagen.mjs search --type disease --keyword Li-Fraumeni --out disease-search
node scripts/icyagen.mjs disease --id ATS013 --sections basic,genes,models,drugs,representations,references --max-pages 3 --out disease-details
node scripts/icyagen.mjs search --type model --keyword Trp53 --out model-search
node scripts/icyagen.mjs models --input model-ids.json --sections basic,phenotypes,sperm-bank,references --out model-details
node scripts/icyagen.mjs search --type variant --filters '[{"field":"gene","value":"7157"}]' --out variant-search
node scripts/icyagen.mjs search --type article --keyword 序列比对 --out guide-search
node scripts/icyagen.mjs article --id sequence-alignment-guide --out guide
```

- `catalog` 读取当前站点公开展示的工具目录，保存 `catalog.json` 并生成 `tables/catalog.csv`。
- `search` 支持六种类型：`gene`（基因库模糊检索）、`disease`、`model`、`mutation`（综合突变检索）、`variant`（突变查看页专用检索，走 `/api/v1/search/mutations`，必须提供非空 `--filters`，如 `gene` 填数字基因编号、`disease` 填疾病编号、`mutation`、`mutation_type`、`state`）和 `article`（学习中心文章），结果表在 `tables/search.csv`。
- 排序参数 `--sort-key FIELD --sort-value asc|desc` 仅支持 `model`（`related_reference_number`、`related_gene_name`）和 `variant`（`related_gene`、`related_transcript`、`mutation_transcript`、`mutation_protein`、`frequency`、`related_diseases`、`related_reference`、`clinical_significance`）。
- `disease` 和 `models` 支持单条 `--id` 或批量 `--input`（JSON 数组），拉取多板块详情。默认导出常用明细表，模型表型从 `models.json` 读取。CSV 输出可按需选择，见[输出选项](results.md#输出选项)。核对单个模型的基础详情与赛业商品对应可用 `model --id ID --out dir`（写入 `model-<id>.json`）。
- 各板块的请求来源和返回数据保存在 `<命令>.json`。模型文献空列表保留原业务码。
- 查询赛业商品、获取对应语言（中/英/日/韩）商城链接，或按需补充 iCyagen 模型库中的赛业商品鼠时，可用独立的 [智鼠商城与 MouseAtlas 检索](models.md#智鼠商城检索)，保留实际查询来源。

## 使用要点

- 搜索前去掉关键词首尾空白。浏览类检索可用空关键词，搜索特定对象时优先用名称、别名或编号。官网公共搜索框限制 200 字符，CLI 查询以站点回包为准。结果可能有多个候选，核对名称、编号和匹配条件后再取详情。
- `disease`、`models` 和 `article` 接受 `--id`，或接受含已核对编号（文章为 slug）的 JSON 数组。
- `--filters` 传当前站点确认过的 `[{"field":"…","value":"…"}]`。同一字段重复出现表示多选。不知道有哪些筛选项时，可先用 `--max-pages 1` 检索一次，从 `search.json` 的 `results.pages[0].data.meta.filters` 查看该类目的合法字段与取值；或在本地对已完整取回的结果筛选，并说明筛选范围。先核对筛选项再解读零结果；未识别的筛选字段也可能返回空列表。
- `--max-pages` 默认 20，允许 1–1000 页，每页请求 10 条。它控制本地读取预算。达到页数预算时，用原命令加 `--resume`，并提高预算。模型文献首页明确返回空列表时记为 `complete`，`total` 为 `0`。其他业务错误仍保留为请求问题。
- 疾病详情页上的模型合计，和模型列表的分页总数，各自保留。
- 模型的表型、策略和精子库资料，按基础信息中的 `type` 区分：`mice-bank`（精子库鼠）拉取 `sperm-bank` 并将 `phenotypes` 标为 `not_applicable`；其他商品鼠/普通模型拉取 `phenotypes` 并将 `sperm-bank` 标为 `not_applicable`。只有账号可见的资料，交给用户或宿主处理。
- 接续旧输出目录时，CLI 按基础信息复核板块适用性，重新生成受影响的明细表。旧表中的错配记录会被移除。
- 学习中心文章的正文在 `entries[].sections.basic.response.data.content`，是 HTML 字符串。按需要提取正文、标题、日期和真实页面地址，不要执行其中的脚本。文章不生成 CSV 表。
- 需要带走文章插图或模型附件时，从详情响应中找公开链接，再用 [`assets`](results.md#文件与接续) 保存。没有找到附件地址时，说明有哪些资源未取得。

## 没有 Node 时

按[数据库指南](database.md#不使用-node-时的-http-格式)的分页格式请求：

- 工具目录：`GET /api/v1/tools`。
- 综合搜索：`POST /api/v1/search`，`type` 填 `gene`、`disease`、`model` 或 `mutation`（仅 `model` 支持 `sort_key`=`related_reference_number`/`related_gene_name` 与 `sort_value`=`asc`/`desc`）。
- 突变查看检索：`POST /api/v1/search/mutations`（不传 `type`，须提供非空 `filters`，其中 `gene` 为数字基因编号；可选 `sort_key`、`sort_value`）。
- 文章：列表 `POST /api/v1/textbooks`，详情 `GET /api/v1/textbooks/{slug}`。
- 疾病和模型详情：`GET /api/v1/disease/{id}`、`GET /api/v1/model/{id}`。
- 模型的 `phenotypes` 和 `sperm-bank` 用 GET，其余分页板块用 POST。务必先读 `GET /api/v1/model/{id}` 的 `data.type`：仅当 `type === "mice-bank"` 时请求 `sperm-bank`（不请求 `phenotypes`），其他模型只请求 `phenotypes`（不请求 `sperm-bank`）。
- `POST /api/v1/model/{id}/references` 第 1 页返回 HTTP 200 且 `code: 4041`、`msg_code: "M404110001"` 表示该模型暂无关联文献（0 条），不是请求失败。

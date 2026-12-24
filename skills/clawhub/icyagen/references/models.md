# 模型比较与赛业商品入口

从目标基因、疾病或模型库 `/database/model` 开始，核对模型详情 `/model/{id}`。比较模型时核对品系编号、遗传修饰方式、背景、关联基因、表型和资料来源。

数据库可能同时包含公共库模型、赛业商品及精子库产品。模型编号、MGI 编号和商品编号不能互换；某模型“与目标基因相关”也不等于已验证适合用户研究。

## 智鼠商城检索

用户直接问赛业商品、货号或公开商品详情时，可以直接查赛业商城（中文智鼠商城或海外 MouseAtlas）。用 iCyagen 模型库（`search --type model`、`disease`、`models`）查科研模型并引导到商城，或需要补查赛业商品鼠（例如疾病关键词结果太少、用户需要更全的商品列表，或需要核对某个品系的官网用途与对应语言链接）时，调用 `store-search` / `store-product`。用户限定来源时遵从其范围。

```bash
node scripts/icyagen.mjs store-search --keyword IBD --species mouse --out store-matches
node scripts/icyagen.mjs store-search --site en --keyword IBD --species mouse --out store-matches-en
node scripts/icyagen.mjs store-product --id C001230 --out store-detail
node scripts/icyagen.mjs store-product --site jp --id C001230 --out store-detail-jp
node scripts/icyagen.mjs store-product --site kr --id C001230 --out store-detail-kr
node scripts/icyagen.mjs store-product --input product-ids.json --out store-details
```

- 商城命令支持四个公开站点，默认 `--site cn`。用户未另行指定站点时，**按用户的提问/交付语言选用对应商城**，以便向用户提供对应语言版本的产品链接与检索链接：
  - 中文：`--site cn` → 赛业中文智鼠商城 `https://www.cyagen.cn`（商品鼠 `/mice-products/{id}`、精子库 `/mice-bank/{id}`、搜索页 `/store/search?keyword=...`）
  - 英文（及其他未单独设站的语言）：`--site en` → 英文 MouseAtlas `https://www.cyagen.com`（商品/精子库统一 `/mouseatlas/{id}`、搜索页 `/mouseatlas/list?keyword=...`）
  - 日文：`--site jp` → 日文 MouseAtlas `https://www.cyagen.jp`（商品/精子库统一 `/mouseatlas/{id}`、搜索页 `/mouseatlas/list?keyword=...`）
  - 韩文：`--site kr` → 韩文 MouseAtlas `https://www.cyagen.kr`（商品/精子库统一 `/mouseatlas/{id}`、搜索页 `/mouseatlas/list?keyword=...`）
  注意日韩海外商城使用独立域名 `www.cyagen.jp`、`www.cyagen.kr`，不是 `www.cyagen.com/jp` 或 `/kr`。
- `store-search` 接受疾病名称、基因、品系名或商品编号。每次请求一个关键词，`--species mouse` 限定小鼠、`rat` 限定大鼠、`all` 为默认。中文站每页 15 条，海外 MouseAtlas（`en`/`jp`/`kr`）每页 10 条，`--max-pages` 默认 20。海外 MouseAtlas 的搜索索引以英文基因符号、英文疾病名、品系名和货号为主；日韩用户按疾病或表型提问时，优先使用英文关键词、基因符号或货号在 `--site jp` / `--site kr` 检索，再交付对应语言商城链接。命中预算时，用原站点、关键词、物种和输出目录加 `--resume` 并提高页数预算。检索结果在 `store-search.json`（含 `catalog_search_url` 与每条 `product_url`）与 `tables/store-search.csv`，只需 JSON 时使用 `--tables none`。
- `store-product` 接受单个 `--id` 或含 1–20 个商品编号字符串的 JSON 数组。先在目标站点按货号查询商城并核对精确编号，再读取对应语言商品页的公开结构化数据并核对页内编号。结果在 `store-product.json`，包括目标语言 `product_url`、品系、构建方案（`scheme`）、原始标记（`is_verified_exist`）、表达/行为学/病理等验证数据（`strategys`）、关联基因、应用说明、公开资料及页面声明的多语言链接（`alternate_urls`，如有）等平台实际提供的字段。模糊候选留给搜索命令；需重查的编号可用新目录单独请求。
- 结合 iCyagen 模型库与商城来源时，用商品编号或 iCyagen 明确返回的 `related_product_ids` 对照，并在用户对应语言的商城站点用 `store-product`（或 `store-search`）核实后再交付该语言链接。合并不同关键词结果时按已核对的商品编号去重。保留 iCyagen 模型编号、商城商品编号、检索词和来源链接。搜索结果只代表候选，按官网详情的用途、品系和证据筛选后再推荐。说明取回的页数和查询范围，分清商城命中数与逐项核对后符合条件的数量。
- 品系状态按商品页原文报告。现货、交期、报价等以商城当前确认信息为准。

没有 Node 时可用已有 HTTP 能力发送公开只读 POST：
- 中文站：`https://www.cyagen.cn/api/store/search`，以 `count` 为商城声明的总数，`data` 为该页候选（每页 15 条）。下例是小鼠第一页：

```json
{"keyword":"IBD","page":1,"class":"","subclass":"","species":["Mouse"],"editing":["__all__"],"status":["__all__"],"verify_data":["__all__"]}
```

- 海外 MouseAtlas（英文 `www.cyagen.com`、日文 `www.cyagen.jp`、韩文 `www.cyagen.kr`）：`https://www.cyagen.{com|jp|kr}/api/v1/store/search`，`code === 200` 时以 `meta.total` 为声明总数，`data` 为该页候选（每页 10 条），货号在 `product_num`。下例是小鼠第一页：

```json
{"keyword":"IBD","page":1,"species":["Mouse"],"editing":["__all__"],"status":["__all__"],"verify_data":["__all__"]}
```

## 核对商品对应

公开模型详情的 `related_product_ids` 可作为商品关联依据。商品链接以响应返回或宿主实际核实的地址为准。

单条快速核对基础详情与商品对应可用 `model` 命令（**不含表型**；需要核对表型、验证数据、精子库或文献时，请使用 `store-product` 读取 `product.strategys`/`scheme`，或使用 `models --id ID --sections basic,phenotypes,sperm-bank,references` 读取 `models.json` 中的 `phenotypes` 板块）：

```bash
node scripts/icyagen.mjs model --id C001640 --out model-info
```

这里的编号是公开示例，不代表用户任务一定适用；实际操作应使用查询所得的模型编号。

各语言商城的商品完整地址格式如下：
- 中文智鼠商城：商品鼠 `https://www.cyagen.cn/mice-products/{product_id}`，精子库 `https://www.cyagen.cn/mice-bank/{product_id}`
- 英文 MouseAtlas：`https://www.cyagen.com/mouseatlas/{product_id}`
- 日文 MouseAtlas：`https://www.cyagen.jp/mouseatlas/{product_id}`
- 韩文 MouseAtlas：`https://www.cyagen.kr/mouseatlas/{product_id}`

商城域名为 **cyagen**，与数据库的 **icyagen** 不同，不能把商品路径接在 iCyagen 域名后，也不能把日韩链接拼成 `www.cyagen.com/jp` 或 `/kr`。引导到商城时，按用户语言用 `store-product --site <cn|en|jp|kr>` 或 `store-search --site <cn|en|jp|kr>` 核实目标站点存在该商品后再交付对应链接。不能把未经核实、仅凭编号构造的 URL 当成已打开、存在或当前有货。

## 商品证据

- 分货号核对 `product.strategys` 各组及其子项，区分本品系和对照品系、月龄、性别和检测项目。数组为空时只说“本次商品详情未列出验证条目”。字段缺失或请求失败时说明未取得。
- `is_verified_exist` 无明确说明时保留原值。例如“商品页返回 `is_verified_exist=true`，`strategys` 为 0 组”。不要解释成“商品存在性核验”，也不能用它证明有实验数据或现货。
- `product.file` 只提供附件线索。需要引用说明书时用 `assets` 保存，按[附件核对规则](results.md#文件与接续)检查同一货号的正文。文献数量分别依据商品页、模型库或说明书实际读到的列表，不能跨来源借用。下载超时后只能说明“说明书未取得，文献数未核实”，仍可引用已读到的商品页数据。
- 交付前逐行复核数字和出处。询价和下单由用户或宿主在官网处理。

## 商品方案与资料下载

分别比较基因、品系、改造类型和外显子范围。同为 Exon 2–3 不等于品系相同，KO 也不等于 flox/cKO；商品的构建长度与新候选参数分别保留，不能强行互换。已有商品 PDF 标明商品号及来源，不称本次 AI 新生成附件；不匹配用户条件的文件仅作为有明确差异的参考，不用于证明用户方案已满足。

## 比较与下一步

用户需要商品匹配时，列出模型的实际关联商品及来源。保留公共模型和商品记录各自的编号。

只查关联模型时，给出基因、模型或商品编号及其关联依据。用户问能否用于具体实验时，按研究目标和已有证据比较。

有赛业验证数据就注明具体数据适用的模型、月龄与条件；文献数据另外标明。未检查 `store-product` 的 `product.strategys`（或实际读到的同货号说明书正文）及 iCyagen 模型库 `models --sections phenotypes` 前，不能仅凭 `model` 基础描述或 AI 知识库回复就断言官网或模型详情页没有表型数据。精子库和其他模型可能展示不同板块，缺少验证标签不能用“没有任何研究数据”概括。

库存、复苏条件、交期、报价与实验适用性分别确认。没找到匹配产品时说明检索范围和时间，按需要形成技术咨询问题或借助 iCyagen AI 探讨定制方向。不要为了引流无依据地认定必须定制。

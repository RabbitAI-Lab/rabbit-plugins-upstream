# 验收与排障

## 分级：日常全程零浏览器

| 层 | 何时跑 | 成本 |
| --- | --- | --- |
| ① **内置静态自检** | **每次生成自动跑**（生成末尾） | 毫秒级、零浏览器 |
| ② 纯函数单测 | 每次改脚本后必跑 | 秒级、无网络 |
| ③ 浏览器渲染与一致性 | **只在改脚本后／发布前／用户明确要求时** | 分钟级，要起真实浏览器 |
| ④ 人工目视 | 交付前抽查 | 看图 |

**日常生成靠 ①**：打印 `STATIC-OK（仅静态规则，未验浏览器渲染）`，判据与 ③ 共用 `static-check.mjs`。
**`PASS` 只保留给跑过真浏览器渲染的全量档**，静态档一律输出 `STATIC-OK` / `STATIC-FAIL`，从字面上消灭误读空间。
**它不覆盖底图瓦片真渲染、WebGL 上下文、横向溢出、图片 `naturalWidth`** —— 别把 `STATIC-OK` 当全量 PASS。

②③ 的用法与「为什么移出默认流」见 [开发者验收](verification.md)：2026-12-21 南京真实宿主实测，`verify-render` 连崩三次、两种二进制都崩、新增 6 份 `.ips`、白耗 4.3 分钟，且因没有降级路径逼 Agent 自写复刻脚本。

## 三层，缺一层就会漏掉闸门

### 第一层：纯函数单测（无网络，先跑）

```bash
node scripts/select.test.mjs
```

覆盖统一目标回归基准、均衡容量、类目排除与同类锚定、bbox 同实体与前缀误伤、容器判定顺序、热度中位数上限、自适应间距、名称覆盖校验、单簇（`--days 1`）排链、城市级判定的结构性规则。

### 第二层：渲染与一致性验收（真实浏览器）

```bash
# 有内容层：必须带 --content，否则 schema 扫描静默不做
node scripts/verify-render.mjs <html> <data.json> <label> --content <content.json>

# 无内容层产物：必须带 --no-content，否则会因缺 intro 而假失败
node scripts/verify-render.mjs <html> <data.json> <label> --no-content
```

**`--content` 与 `--no-content` 都是 opt-in 的断言开关，不传就等于没验这两项。**

断言项：

| 断言 | 判据 |
| --- | --- |
| `mapsOk` | 逐图底图彩色像素占比 >3%，且带 `src` 的 iframe 数符合预期（池页 ≤2；单图页 1/1），图数与 data 对齐 |
| `shotsOk` | 照片真加载数 == **应有数**（有 photo 的站点数，不是站点总数；封面图带 `data-cover` 不计入） |
| `contentOk` | intro/why/位置句/官方标签行/归纳行 与 data 对齐 |
| `structOk` | 天数块/转移块/失败标注 与 data 对齐 |
| `departOk` | 页面注明出发时刻 |
| `overviewOk` | 行程整体介绍存在且导语 ≥40 字 |
| `ratingsRemoved` | 评分与评价数彻底不在页面 |
| `schemaOk` | content 不含位置/时段断言（需 `--content`） |
| `factsOk` | 日卡声称的「各方式 N 段」与 data 的**实际采用方式**（推荐可覆盖自动选中）计数一致 |
| `altsOk` | 多方式对照行数 == data 里 alternatives >1 的段数 |
| `timelineOk` | 时间轴表数 == data.timing 天数，行数 == 各天站点数之和，体力行数 == 天数 |
| `ovMapOk` / `tocOk` | 全局总览图 1 张、吸顶目录 1 个 |
| `tagCapOk` | 每站官方标签数 ≤ data.tagMax |
| `navOk` | 每个导航按钮的方式 == 到该站实际采用方式（首站步行） |
| `cliOk` | 页面文本不含 `--xxx` 之类 CLI 参数 |
| `imgOk` | 图片 URL 全 https 且不含双问号 |
| `blocksOk` | 内容层给了 meals/lodging/returnTrip/checklist/planB/budget/cityTransit 就必须渲染出对应区块 |
| `conflictsOk` | data.conflicts 非空时页面必须有等量标红行（不能只打 stderr） |
| `orphanOk` | `data.orphanLegKeys` 必须为空——重排后失配的段推荐会静默消失 |
| `viaOk` | 地图 `经N` 徽标数 == via 点数。**注意其局限：徽标是静态标记，不证明路线经过**（`type=bus` 实测如此），故公交主导日已改用步行示意连线 |

图片失败时打印每张 `complete/naturalWidth/src` 与资源计时（status/duration/transferSize），并整页 reload 重试一次；重试通过会标注「首次属请求挂起/轮询抖动」。底图空白同样有重试。

### 第三层：人工目视

- `起`/`终` 徽标由 canvas 绘制、不进 innerText，只能截图核对。
- 底图彩色像素正常 20%–85%；**先滚进视口再按客户端矩形裁剪**（视口坐标配 `captureBeyondViewport` 会截到正文，造成假通过）。
- 整页长图里离屏地图空白是**多图池的设计行为**，不是缺陷。
- 桌面/移动双宽度，无横向溢出，外链带 `rel=noopener`。
- superlative 与 data.json 数值逐条核对。

## 排障速查

| 现象 | 原因与处置 |
| --- | --- |
| 无头浏览器里地图变成高德首页 | UA 被识别成 HeadlessChrome，站点跳回首页。必须覆盖常规桌面 Chrome UA。HTTP 探测返回 200，查不出这个问题 |
| 底图整片空白但 marker 正常 | 同页多个 iframe 耗尽 WebGL 上下文。用多图池（视口内最多 2 张带 `src`），只加 `loading="lazy"` 无效 |
| 瓦片迟迟不加载 | 慢到达，不是渲染缺陷。验收内置重试；实测重试后占比从 2.23% 升到 56.28% |
| 嵌入 URL 返回 400 | 参数里有未编码的中文，全部百分号编码 |
| 移动端被跳到 m 站 | URL 少了 `platform=pc` |
| 标记偏移几百米 | 坐标系不对，WGS-84/BD-09 要先转 GCJ-02 |
| 图片裂图或裁剪失效 | URL 双问号：`pic_info` 原值可能自带 `?type=pic`，必须用 `withQuery()` 判断已有 `?` 再拼 |
| 元信息条被判成评分残留 | 评分残留断言扫 `.meta`，站点元信息条必须用 `.stopmeta`，别撞类名 |
| 加了总览图后 mapsOk 失败 | 多日 `expectMaps` 含总览图；单日已去掉冗余总览图，只有 1 张 |
| 交通建议在产物里消失 | 重排后 `legs` 键失配。看 stderr 的孤儿告警与 `data.orphanLegKeys`，按当前站序改写键 |
| 无 `--content` 时崩在 meals | `extras` 必须初始化为空数组，不能是 `{}` |
| 图注/说明在页面上看不到 | `.map` 有 `height` 与 `overflow:hidden`，图注必须放在该 div **外面**；总览图同理，定高只套内层 figure |
| 反复弹「Chrome 意外退出」 | 无头实例泄漏累积导致 GUI 注册失败。统一走 `browser.mjs`（进程组回收＋退出兜底＋陈旧清理），别只 `child.kill()` |
| 相对天数词没拦住 bestTime | `allowTime` 与 `allowRelDay` 是两个独立开关：bestTime 允许时段词但**禁**相对天数词，planB 两者都允许 |
| 同一输入两次生成数值不同 | 公交/地铁/驾车没固定出发时刻，方案集与排序会变。传显式 `--depart` |
| 别名被拒（如俗称） | 名称覆盖不足，报错里有「最接近的是「X」」。**转述给用户请其确认或改用官方名**，不要自行猜替代点 |

## 调试能力层

```bash
node scripts/amap.mjs city 杭州
node scripts/amap.mjs search "西湖 景点" --city 杭州 --limit 10
node scripts/amap.mjs walk 120.151347,30.258151 120.133333,30.249287
```

端点、字段与实测约束见 capabilities.md。

## 从 SKILL 正文下沉的工程机制与实测案例

- **孤儿段推荐必须告警**：内容层 `legs` 按 POI 对索引，重排后可能不再相邻。失配即 stderr 告警并写进 `data.orphanLegKeys`，验收断言其为 0——否则交通建议静默消失、混合交通在产物里零演练。
- **导航按钮按到站实际方式**：不再一律「步行导航」——驾车段给步行按钮会把读者带错。

---

# 开发者验收与可选精修（不在日常生成流程）

日常生成**全程零浏览器**：生成脚本末尾自动跑 `static-check.mjs`，打印 `STATIC-OK（仅静态规则，未验浏览器渲染）`。
本文件里的工具**只在改了脚本、发布前、或用户明确要求精修时跑**。

**为什么把浏览器工具移出默认流**：2026-12-21 南京真实宿主实测，`verify-render` 连续三次冷崩（`sig=SIGABRT`），`chrome-headless-shell`（`EXC_BREAKPOINT/SIGTRAP`）与完整 Chrome（`EXC_CRASH/SIGABRT`）**两种二进制都崩**，新增 6 份 `.ips`，白耗 4.3 分钟；Agent 因没有 sanctioned 降级路径，被迫自写 `offline-check.mjs` 复刻判据。**换二进制消除崩溃已被证伪**，根因未明（报告符号无 dSYM，不据此归因）。只要日常还拉起本地 Chromium，就无法承诺零弹窗。

---

## 一、单测（改脚本后必跑，无网络、秒级）

```bash
node scripts/select.test.mjs
```

纯函数 ＋ 假二进制行为断言，不起真浏览器。覆盖选点判据、图片头解析、主图 URL 形态、半成品判据、白名单开关必有实现、启动锁与冷崩退出。

## 二、全量渲染验收（要真浏览器）

```bash
node scripts/verify-render.mjs <html> <data.json> <label> --content <content.json>
node scripts/verify-render.mjs <html> <data.json> <label> --no-content
node scripts/verify-render.mjs <html> <data.json> <label> --content <content.json> --offline
```

- 全量档额外验：**底图瓦片真渲染（彩色像素占比）、WebGL 上下文数、横向溢出、图片 `naturalWidth`**、导航方式与实际采用方式一致。这些静态档验不了。
- `--offline`：只跑静态判据，输出 **`STATIC-OK（仅静态规则，未验浏览器渲染）`** 并列出未验项。**绝不与全量 PASS 混称。**
- 浏览器起不来时 **`exit 3`** 并给出处置（改 `--offline` 或设 `AMAP_BROWSER`），不再是未捕获崩溃。
- `--content` 与 `--no-content` 都是 opt-in 断言开关，不传就等于没验这两项。

断言项与排障见 [验收](verification.md)。

## 三、可选精修：抓官方标签与高清图集候选

**默认不跑。** 只有用户明确要求「换更高清的图」或要官方标签时才用。

**防误触门控**：自起浏览器前要求 `AMAP_ALLOW_BROWSER=1`，未设则 `exit 3` 且不产出。
**这只是防误触，不是「锁死零弹窗」**——有 shell 权就能自设环境变量。真正的防线是：SKILL 正文不暴露本脚本、报错不教解锁、并明禁自写 `/place/` 探针（SSR 空壳，纯 HTTP 拿不到标签与图集）。
开发者自测时显式设该变量即可。

```bash
node scripts/poi-detail.mjs --data ./out/<标题>.data.json \
  --out ./out/detail.json --emit-stub ./out/<标题>.content-stub.json
```

浏览器三级降级（脚本零 MCP、调不到宿主工具，所以 Tier ② 由你取页再喂进来）：

- **Tier ①**：脚本自起无头浏览器（`AMAP_BROWSER` → 缓存中的 `chrome-headless-shell` → 系统 Chrome/Chromium/Edge）。实测 9 点约 43 秒。
- **Tier ②**：你用宿主浏览器取每个点详情页的原始事实，写成 `{"version":1,"pages":{"<poiId>":{"text":"…","imgSrcs":[…]}}}`，再 `--from-pages <file>`。**只传原始事实**，切 head／提 hash／尺寸判据全在脚本内。实测与 Tier ① 分类标签 8/8 一致、耗时 2 秒。
- **Tier ③**：`exit 3`，`officialTags` 留空并标注「未核实」，图片用 `poiInfo` 主图。

Tier ② 采集片段（`text` 必须是**原始换行文本**，不要合并成一行）：

```js
// 详情页 URL：https://www.amap.com/ssr/place/<id>?id=<id>&lon=<lng>&lat=<lat>
// 等 hydration：innerText 长度 >120 且含「N评价」后再取，否则只有标题
({ text: document.body.innerText, imgSrcs: [...document.querySelectorAll('img')].map(i => i.src) })
```

**跑它的代价与收益（南京实测，向用户说清）**：

- 得到：站点「官方标签」行（默认流下 9/9 → 0/9；6/9 点有实质标签，最多 18 个）；低清主图的图集高清候选（南京 4/9 张 <1200px，目视后换了 3 张、否了 1 张）。
- 付出：约 43 秒抓页 ＋ 约 98 秒目视挑图，**并承担运行期浏览器崩溃弹窗风险**。
- 默认流**保留** 9/9 张真实 `poiInfo` 主图、完整人文与可核验来源、全部硬约束/时间轴/步数/多方式算路与交互地图。

**目视确认与下载**：换图前必须目视确认拍的是该地点本体（实测候选常是泛景：断桥→西湖日落、河坊街→星巴克）。远程图不下载无法目视，所以**允许把候选临时下载到工作区 tmp**；**最终产物严禁引用本地路径**。

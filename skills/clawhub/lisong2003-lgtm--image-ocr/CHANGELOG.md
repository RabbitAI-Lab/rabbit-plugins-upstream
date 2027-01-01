# Changelog

## 0.7.3 · 2026-12-29 · raster_recognize 构件标注规范化 + opt-in 白名单（与 cad_raster_draw 0.76.0 同源同步；免安装认字增强）

- **构件标注文本规范化**（`normalize_annotation_text`，ocr_lines 单点收口，全部 OCR 通道生效）：全角→半角、数字间 ×/X/ｘ 统一小写 x、构件代号段内 O→0（仅 KL/LL/JL/TL/XL/WKL/GBZ/KZ/GZ 前缀+数字段）、括号内贴紧；只动格式不改内容，零伪造。
- **字符白名单**（`OCR_CHAR_WHITELIST`，opt-in）：经 `--whitelist` 透传包装器。**实测整页混排禁用**——008 v7 整页 chi_sim 加白名单净伤害（total 55.62→54.79、text F1 0.0662→0.0457、geom F1 0.9158→0.9055）；仅适合 eng 单语标注裁片。
- **tessdata_best 路线 FAIL（如实）**：tesseract.js wasm 内核缺 float SIMD 符号（`DotProductSSE`），加载 tessdata_best 即崩溃（RuntimeError Aborted），仅支持 tessdata_fast int 量化模型；`OCR_TESSDATA=best` 保留为预留参数并带包装器能力探测（`--help` 声明才透传），仅对原生 tesseract 有效。
- 008 v8 实测（仅规范化，fast 模型同 v6 基线）：total 55.62 持平、geom F1 0.9158 持平、text F1 0.0662→0.0671——零风险微增益。
- 结论：免安装（不装 pip/npm 程序）前提下 tesseract.js 引擎侧天花板已实证到顶；实质提升需换本地引擎（RapidOCR，需批准安装）或 VLM 裁片直读（仅限非公司图）。

## 0.7.2 · 2026-12-29 · raster_recognize 行级重读（与 cad_raster_draw 0.75.0 同源同步）

- **行级重读**（`estimate_line_angle`+`ocr_line_upright`，`--reread-max` 默认 200）：墨迹 PCA 判向，|角|≥25° 摆平重读、conf<0.7 放大重读，conf 更高才采纳；stats 记 reread_rotated/reread_lowconf。
- **chars 旋转行支持**：主轴一维投影切段（纯 numpy）。
- 008 v6 实测同 cad 侧：提升边际（25 完全读对/111 参考），剩余瓶颈=tesseract.js 引擎层错误，换引擎需另立任务。


## 0.7.1 · 2026-12-29 · raster_recognize 文字噪声过滤 + chars 墨迹列投影（与 cad_raster_draw 0.74.0 同源同步）

- **OCR 噪声过滤**（`filter_ocr_noise`，`--ocr-min-conf` 默认 0.5）：低 conf / 规范化长度 >80 / 空格占比 >35% 三规则与门；stats 增 ocr_noise_filtered、region_noise_filtered。
- **双框表设计**：全部 OCR 框（含噪声）进几何笔画滤除；仅保留行框进文字块定位排除区（避免过滤导致几何回退，008 v3 教训）。
- **chars 墨迹列投影实测**（`split_line_chars` 升级）：行框内墨迹列切段，段数=字符数时墨量加权质心为中心，回退均分估计。
- 008 实测驱动（702 行误读 vs 参考 111 条；真匹配 conf 全 ≥0.77）；tesseract 读字正确率天花板仍是文字 F1 的主约束。


## 0.7.0 · 2026-12-29 · raster_recognize 文字增强四件套（与 cad_raster_draw 0.73.0 同源同步）

- **自适应选参**（`adaptive_ocr_plan`）：最长边 >3000 且分块为默认 1400 → 自动收小到 1200；最长边 ≤1500 → auto 模式关闭局部放大通道；结果记入 params.adaptive_plan。
- **行级去重 v2**（`merge_ocr_lines` 升级）：四条规则——同文本近距（中心距<30px 且相似度 ≥0.8）/ 框 IoU>0.5 / 相似度 ≥0.9 且 IoU>0.2 / 包含框（≥85% 且相似度 ≥0.6）；新增 `_text_sim`（去空白标点后相等=1、包含=0.9、字符集合重合率兜底）。整图/分块/局部放大三路结果统一去重。
- **文字块定位+局部放大 OCR**（`locate_text_regions`+`ocr_region_pass`，`--region-ocr {auto,on,off}` 默认 auto）：几何闸门收口后未被声明且不在已检出文字框内的剩余墨迹 → 9px 膨胀连词 → 连通域文字形态过滤 → 邻近聚簇成行 → 按墨量降序截断 `--region-max`（默认 400）→ 原图裁切 ±10px → `--region-upscale`（默认 3，自动回退至最长边 3500px）→ psm auto（区域中位高 <80px 用 7，否则 6）逐块识别 → 坐标缩回原图 → v2 去重并入；新增行带 ocr_source=region-crop-upscale。
- **逐字符定位**（`split_line_chars`）：text[] 每行新增 `chars` [{ch,cx,cy,h}]（CJK 等宽 1em / 窄标点 0.3em / 字母数字 0.55em 拆分）；角度恒 0，旋转文字不拆分。
- 与 cad_raster_draw 0.73.0 同源双向同步（算法一致、参数一致）；CAD 构件语义归类、工程标注规则、契约封装不在本脚本（留在 cad-file-reader）。
- SKILL.md 版本 0.7.0，版面几何章节同步更新。
- 已知限制（验证待用户指令）：小字读出率受 tesseract.js+tessdata_fast 引擎天花板约束；region 文字不回填笔画滤字闸门。


## 0.6.1 · 2026-12-28 · raster_recognize 五级"残墨回收"（与 cad_raster_draw 0.72.2 同源同步）

- 新增残墨回收级（`--rescue {on,off}` 默认 on）：四级流水线闸门（最短长度/实心率/曲度/文字框/重复）拒收后的剩余墨迹点云做 Hough 直线提取——逐角度（1° 步进）ρ 直方图取峰、峰内按线向间隙切 run（`--rescue-gap` 默认 4px）、run 精拟合后过「长度 ≥6px / 长宽比 ≥2.0 / 曲度偏差 ≤1.2px / 文字框 80% 口径 / 重复」闸门输出 `residual-fit` 候选；发射上限 `--rescue-max-lines` 默认 600（贪心峰序先收大结构，防密集扫描件失控）。
- 与 cad_raster_draw 0.72.2 同源双向同步（算法一致、参数一致、剥离 CAD 语义层）；001 样题实测输出与 cad 版完全一致（h 86 / v 134 / rescued 45）。
- 回归：self_test 11/11 通过（回归 3/3 + 边界 8 项）。

## 0.6.0 · 2026-12-28 · raster_recognize 四级流水线（与 cad_raster_draw 0.72.1 同源同步）

- `raster_recognize.py` 算法与 cad-file-reader 0.72.1 全量同步：长线投影 → 组件级斜线/圆/弧（圆弧命中组件像素声明占用）→ 正交笔画分解（游程双向半宽重叠聚类 + 同轴碎片回拼 + 实心/曲度闸门）→ 去重；OCR 前置，文字框滤字改「笔画 80% 在框内才滤」；新增 `--stroke-*` 7 个参数。
- 001 图纸样题对账：横/竖段真实召回 68.7%（h 70.6% / v 66.8%）、arc 20/34、circle 27/31、text 38/49，与 cad 版一致。
- 截图/照片/扫描件等通用图片同样受益：表格线、边框、虚线分隔符等版面几何召回显著提升。


## 0.5.0 · 2026-12-28 · 版面几何识别（raster_recognize.py）

- **新增 `scripts/raster_recognize.py`**：图片版面几何 + 文字识别（通用版）。与 cad-file-reader 的 `cad_raster_draw`（0.71.0）同源抽取、算法一致（改动需双向同步），剥离 CAD 工程标注语义层，面向任意图片（截图/照片/扫描件/图纸位图）。
- **几何能力**：横/竖线行列投影；连通域最小二乘斜线拟合；虚线小段抢救（细长小连通域不再被去噪误杀）+ 虚线共线分组（≥3 段同轴标注 `dashed_line_group`）；Kasa 圆/弧拟合；RANSAC 弧分离（三点采样+紧公差迭代精化，处理弧与直线连通的污染域），内点共线度双闸（aspect 3.0~5.0）过滤直线/团块伪圆。
- **文字能力**：双通 OCR——大图（最长边>2000）自动分块（1400px、20% 重叠）+ 整图两路识别，中心距/IoU 去重合并；实测样题文字召回 49%→77.6%。
- **输出**：`<名>.raster_recognize.json`（schema `image-ocr/raster-recognize/v1`：text[]/geometry[]/stats/params）+ Markdown 摘要。
- **边界**：几何候选坐标=像素，只表示"图上有此形状"，无比例/真实单位，不参与测量；全部候选需人工核对。依赖 numpy + Pillow；OCR 复用本机 `ocr_image`。
- **实测（PNG2SVG 样题 001，4120×1998，36.7s）**：line 263 / circle 27 / arc 20（对账参考弧精度 70%）/ text 38 行；与 cad-file-reader `cad_raster_draw` 输出数字一致（同源对齐验证）。

## 0.4.0 · 2026-11-11 · 图签与结构化输出

- **`--preset`**：新增 `title-block` / `table` / `text` / `code`。`title-block` 自动比较左下/右下墨迹密度裁图签候选区（已是横向图签截图时用整图），DPI 300、二值化、PSM 6；`table` 为 PSM 6 + 表格增强；`code` 为 PSM 6 + 保缩进。显式参数优先于预设，冲突在 stderr 说明；`--crop` 可覆盖自动裁剪。
- **`--jsonl`**：多文件/多页每行一个 JSON 对象，字段 `source/page/block_id/line_id/reading_order/text/conf/uncertain/box{x0,y0,x1,y1}/dpi/preprocess[]/source_crop/needs_review_reason`。裁剪后按预处理图的实际四边判断 `crop_partial`，右侧/底部截断不再漏报；旧 `--json` 字段与单文件/多文件输出形态保持兼容。
- **低置信行二次识别**：默认 `conf < 60` 时对行框外扩 20%、放大 2 倍、PSM 7 重识别，取较高置信结果；`preprocess` 记录 `retry:upscale2`、`psm7`。可用 `--low-conf-threshold`、`--max-line-retries`、`--no-line-retry` 控制。
- **图签 schema 对齐**：新增 `references/title-block-schema-map.md`，把 JSONL 字段、中文标签、置信度/像素框换算对齐到 `cad-file-reader` 的 `pdf_meta.title_block` / `page_bbox` / `source_bbox_px`；只做候选映射，仍需人工核对。
- **测试**：`scripts/self_test.py` 增加预设解析、JSONL 行数与字段完整性、`reading_order` 单调、二次识别触发、旧 `--json` 兼容；原自测保留。
- **验收备注（真实图签实测）**：在本机 R09 图块重绘件上，日期、子项名称、专业、版本、阶段与 CAD 值一致；宽空白单元格用 preset 默认 PSM 6 容易丢字，加 `--psm sparse` 更稳；人名（良/晖/磊）易误识，签名栏只作候选。`--no-preprocess` 时 `--crop` 不生效（按整图识别），需要裁剪时应保留预处理。
- **边界**：不改默认识别引擎，不上传图片；自动裁剪与图签字段均为候选，不替代设计签章、审批或人工复核。
- **瘦身**：SKILL.md 8,728 B → 7,781 B，错误处理表外移到 `references/troubleshooting.md`；description 压到 44 字，agent-slim 文本块闸门 51,762/57,344 PASS。

## 0.3.8 · 2026-11-09 · 常驻注入瘦身

- **description 精简**：技能目录注入的 description 压到 ≤45 字，保留原有触发词与「不做什么」边界；SKILL.md 正文与算法口径未变。

## 0.3.7 · 2026-11-08 · 技能层瘦身与发布完整性

- **SKILL.md 瘦身**：9,492 B → 7,334 B（-22.7%）。触发词、硬规则、能力边界保留在前置段；低频细则外移到 `references/`、`docs/`、`packs/`，按需加载，算法与业务口径不变。
- **发布完整性**：被引用文件随包存在、Python/bash/JSON 语法通过、技能自检 PASS；未实现的检查如实记 SKIP。
- **脱敏**：本机路径、真实项目名与公司资料引用替换为通用示例；平台专用入口只改发布副本。



## 0.3.6 (2026-10-28)

- 恢复文档承诺的入口：`scripts/ocr_image.txt` 改回 `scripts/ocr_image`（bash 包装器）并补执行位；新增 `scripts/ocr_image.cmd`、`scripts/preprocess.cmd`（CRLF + 纯 ASCII）。
- 补 8 张边界样例：新增 `scripts/generate_examples.py`（纯 `struct`+`zlib` 写 PNG，零 Pillow 依赖），生成 `examples/01-solid-white … 08-blank`；`self_test.sh` 发现缺图会自动重生。
- 语言包不再污染技能目录：模型目录改 `~/.cache/image-ocr/tessdata`（`TESSDATA_DIR` 可覆盖），并复用老的 `assets/tessdata`（若已有 `eng.traineddata`）。根因是 tesseract.js 默认 `cachePath='.'`，`--doctor` 的 `createWorker` 因此会把 4MB 模型写进当前目录，本次显式传 `cachePath=<tmp>` + `cacheMethod:'none'` 修掉。
- 版本单源：`--version` 改读 `manifest.json`（原来固定打印 0.3.3），`self_test.sh` 的版本断言也改读 manifest。
- 修存量崩溃：`doctor()` 引用 `opts.uiLang` 却没有参数，`--doctor` 必崩 → 改 `doctor(opts = {})`。
- 缺 Pillow 时 `preprocess.py` 不再裸 traceback，给中文安装指引 + `sys.exit(3)`。
- `download_langs.sh` 不再用 curl 双实现，改为转发 `node ocr_image.js --download-langs`。
- `--workers` 保持串行实现：实测 `--workers 4` 需 29.7s、单进程 18.1s（tesseract.js 每个子进程重载模型），文档与代码注释按实测写明，不再宣称并行提速。
- `self_test.sh` 断言放宽为宽松匹配（回归 3 项 + 边界 8 项，结构性样例如空白/旋转只要求不崩溃），共 11 步。

## 0.3.5 (2026-10-21)
- 三平台对齐（cross-platform + i18n overseas）：README.en.md、`--lang en|zh` 主入口、i18n.py、CFI 三平台 workflow 全绿。
- 不改变业务算法/中文模板；平台专用调整只改发布副本。

# CHANGELOG

## v0.3.3 (2026-10-18)
- 自检升级：`scripts/self_test.sh` 扩展为 3 项回归 + 8 项边界样例（更难手写体、严重模糊、低分辨率、印章压字、竖排/异体字、复杂合并表格 ×2），全部通过才写通过记录；通过日志规范路径 `/tmp/image_ocr_selftest_0.3.3.log`。
- v0.3.2 仅有 2 项边界样例；v0.3.3 新增 6 张更难边界样例与 expected：`example-handwriting-hard`、`example-blur-heavy`、`example-lowres`、`example-stamp-overlap`、`example-vertical-cn`、`example-merged-table-complex`。
- 边界行为增强：低置信/整体读不到时，标准输出必须带【需人工核对】+ 证据（行号/conf/裁剪区域），不把草稿结论当成功；空结果与整体低置信也会触发需人工核对，不再静默返回空文本。
- 补齐 `README.md` 与 `CHANGELOG.md`；`BENCHMARK.md` 同步 8 项边界说明。
- 发布合规：SkillHub 轻量包不含 `.traineddata` 二进制（模型一次性下载，见 README 双包说明），GitHub 完整包含模型二进制；本机原版保持完整。

## v0.3.2 (2026-10-18，已先行发布的最小边界版)
- 新增 `examples/example-handwriting.png`、`examples/example-merged-table.png` 两个边界样例与 expected：手写体/复杂合并表格一律标【需人工核对】，不假装识别成功；`scripts/self_test.sh` 为 3 项回归 + 2 项边界样例。（本机继续演进为 v0.3.3 的 8 项边界。）

## v0.3.1 (2026-10-14)
- 结构化抽取 `--fields date,amount,id`（只抽实际读到内容，读不到留空，不补全）。
- `--crop-preview` 保存裁剪预览并输出路径。
- 复杂表格列合并/跨行留给 `--json` + 人工核对，不做自动重建工作簿。
- 语言模型下载镜像 `TESSDATA_BASE_URL` 可切换；下载改为纯 Node。
- 帮助文本与错误处理补充中文后续操作；`--quiet` 保留低置信告警。

## v0.3.0 (2026-08-30)
- 首版：本地 tesseract.js wasm OCR，支持 PNG/JPG/WebP/GIF/BMP/TIFF/PDF（pdftoppm），中英/多语言。
- `--doctor`、`--version`、`--crop`、`--deskew`、`--binarize`、`--auto-retry`、`--auto-rotate`、`--table`/`--csv`/`--code`/`--json`、批量 `--workers/--progress/--resume`、缓存管理。
- 手写/复杂合并/低对比边界开始标注需人工核对，不自动补全。

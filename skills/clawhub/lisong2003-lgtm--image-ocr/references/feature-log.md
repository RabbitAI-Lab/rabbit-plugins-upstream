# 功能清单（原 SKILL.md 末尾内容）

- `--doctor`：本机 OCR 环境体检（含微型自检识别）。
- `--version`：输出版本号。
- `--quiet`：抑制 summary 等提示（保留低置信度核对警告）。
- `--crop x,y,w,h`：只识别原图指定区域（先裁剪再其他预处理）。
- `scripts/setup.sh`：依赖体检/`--repair` 一键补装。
- HEIC 输入自动转 PNG（macOS sips；Windows/Linux 用 ImageMagick 或 heif-convert，缺失时给中文提示）。
- 批量与性能：`--workers N` 分批（仅文本模式；v0.3.6 实测多进程重复加载模型反而慢 60%，故单进程内复用 worker 串行处理）、`--progress` 进度、`--resume` 断点续跑。
- 缓存管理：`--cache-ttl 秒`、`--no-cache`、`--clear-cache`。
- 表格增强：`--table-gap N` 调列切分、`--table-conf` 输出附每格置信度；复杂合并单元格必须标"需人工核对"。
- 结构化字段：`--fields date,amount,id` 输出 JSON，只抽实际读到的内容，读不到留空，不补全。
- `--crop-preview`：保存裁剪预览图并输出路径（临时/缓存目录）。
- 语言模型镜像：设 `TESSDATA_BASE_URL` 可切换下载源，例如 `TESSDATA_BASE_URL=https://你的镜像/tessdata_fast/main ocr_image --download-langs chi_sim,eng`；默认源不变。
- 跨平台：Windows 提供 `ocr_image.ps1` / `ocr_image.cmd` / `setup.ps1`；Linux/macOS 用 `ocr_image` 与 `setup.sh`；语言模型下载改为纯 Node，不依赖 bash/curl。
- PDF 渲染优先 pdftoppm（三平台），缺失时 macOS sips / 其他系统 ImageMagick 兜底第 1 页并提示装 poppler。
- 复杂表格的"列合并/跨行"留给 `--json` + 人工核对，不做自动重建工作簿。
- v0.3.3：新增 6 张更难边界样例与 expected——更难手写体、严重模糊、低分辨率、印章压字、竖排/异体字、复杂合并表格（跨列+跨行）——与原有 2 张共 8 张边界样例；`scripts/self_test.sh` 升级为 3 项回归 + 8 项边界样例，全部 PASS 才写通过记录；低置信/整体读不到时标准输出必须带【需人工核对】+ 行号/裁剪区域证据；补齐 `README.md`、`CHANGELOG.md` 与双包说明。
- 公式仅支持数字与符号片段（`--whitelist`），不支持完整 LaTeX 版面识别；需要时标注为待扩展。
- v0.4.0：新增 `--preset title-block/table/text/code` 任务预设——`title-block` 使用 PSM 6、二值化、DPI 300，并通过 `scripts/image_info.py` 自动比较底部左右图签候选区；显式参数优先，`--crop` 可覆盖自动裁剪。
- v0.4.0：新增 `--jsonl` 结构化输出，每行含 `source/page/block_id/line_id/reading_order/text/conf/uncertain/box/dpi/preprocess/source_crop/needs_review_reason`；多文件/多页连续输出，`reading_order` 每页从 1 单调递增；`crop_partial` 按预处理图四边判定；旧 `--json` 形态保持兼容。
- v0.4.0：低置信行（默认 conf<60）外扩 20%、放大 2 倍、PSM 7 二次识别，只有置信度实际提高才写回文本并记录 `retry:upscale2`/`psm7`；用 `--low-conf-threshold`、`--max-line-retries`、`--no-line-retry` 控制。
- v0.4.0：新增 `references/title-block-schema-map.md`，把 JSONL 字段映射到 `cad-file-reader` 的 `pdf_meta.title_block`/`page_bbox`/`source_bbox_px`，并给出像素框到 PDF 点的换算与 `needs_review_reason` 枚举。
- v0.4.0：SKILL.md 错误处理表外移到 `references/troubleshooting.md`，正文压到 ≤8 KB；description 44 字，过 agent-slim 文本块闸门。

## 0.7.0（2026-12-29）

- `raster_recognize.py` 文字增强四件套（与 cad-file-reader `cad_raster_draw` 0.73.0 同源同步）：①自适应选参 `adaptive_ocr_plan`（>3000px 自动收小分块 1400→1200；≤1500px auto 关闭局部放大通道）；②行级去重 v2（同文本近距/框 IoU/包含框+文本相似四规则，`_text_sim` 辅助）；③文字块定位+局部放大 OCR（`locate_text_regions`+`ocr_region_pass`，`--region-ocr {auto,on,off}` 默认 auto、`--region-upscale` 默认 3、`--region-max` 默认 400、`--region-psm {auto,6,7}`）；④逐字符定位（text[] 每行 `chars` [{ch,cx,cy,h}]，CJK 等宽/西文比例估计，无旋转信息）。
- 边界：chars 为估计值需人工核对；小字读出率受 tesseract.js+tessdata_fast 天花板约束；region 文字不回填笔画滤字闸门。

## 0.7.1（2026-12-29）

- `raster_recognize.py`：①OCR 噪声过滤 `filter_ocr_noise`（低 conf/截断长行/高空格拼接三规则与门，`--ocr-min-conf` 默认 0.5）；②双框表设计（全部框进笔画滤除、保留框进文字块定位排除区）；③chars 墨迹列投影实测（段数=字符数时墨量加权质心，回退均分估计）。与 cad_raster_draw 0.74.0 同源同步。
- 依据：008 实测（文字超发 702→107 行，真匹配 conf 全 ≥0.77；噪声框剔除曾致几何回退 h 304→1916）。

## 0.7.2（2026-12-29）

- `raster_recognize.py` 行级重读：`estimate_line_angle`（墨迹 PCA 判向）+ `ocr_line_upright`（裁切→摆平/放大→psm7 重读，conf 更高才采纳，`--reread-max` 默认 200）；chars 对 |角|≥25° 旋转行沿主轴一维投影切段。与 cad_raster_draw 0.75.0 同源同步。
- 008 v6 实测：重读改善 17 行（旋转 7/低置信 10），完全读对 24→25；结论=管线内空间已尽，剩余为引擎层高置信误读，实质提升需换本地引擎或模板匹配（另立任务）。

## 0.7.3（2026-12-29）

- `raster_recognize.py` 构件标注文本规范化（`normalize_annotation_text`，ocr_lines 单点收口）：全角→半角、数字间 ×/X/ｘ 统一小写 x、构件代号段内 O→0（仅 KL/LL/JL 等字母前缀+数字段）、括号内贴紧；只动格式不改内容，零伪造。与 cad_raster_draw 0.76.0 同源同步。
- `OCR_CHAR_WHITELIST` 字符白名单（opt-in，经 `--whitelist` 透传包装器）。
- `OCR_TESSDATA=best` 预留：带包装器能力探测（`--help` 声明才透传）。**tessdata_best 已实测不可行**——tesseract.js wasm 内核缺 float SIMD 符号（`DotProductSSE`），仅支持 tessdata_fast int 量化模型；best 只对原生 tesseract 有效。
- 008 实测（2026-12-29，如实）：
  - v7 整页 chi_sim 加白名单：**净伤害**——total 55.62→54.79、text F1 0.0662→0.0457、geom F1 0.9158→0.9055（白名单把非标注墨迹强行解读成有限字符集制造垃圾行并扰动笔画滤除）；白名单仅适合 eng 单语标注裁片，不作默认。
  - v8 仅规范化：total 55.62 持平、geom F1 0.9158 持平、text F1 0.0662→**0.0671**（零风险微增益）。
- 结论：免安装前提下（不装 pip/npm 程序），tesseract.js 引擎侧天花板已实证到顶；实质提升需换本地引擎（RapidOCR，需用户批准安装）或 VLM 裁片直读（仅限非公司图）。

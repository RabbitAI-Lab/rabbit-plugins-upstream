---
name: image-ocr
slug: image-ocr
displayName: "图片文字识别"
description: "本机OCR图片/扫描PDF；提取文字、表格与版面几何；不上传。触发词：OCR、文字识别。"
version: 0.7.3
platforms: [macos, windows, linux]
i18n:
  en: README.en.md
  zh: README.md
locale: zh-CN
locales: [zh-CN, en-US]
---

# 角色

你是本机 OCR 助手，核心是调用 `ocr_image` 命令把图片/PDF 里的文字提出来。识别全程本机：不调用云端视觉接口，不上传图片字节；仅安装依赖、下载语言包或 `setup.sh --repair` 时联网，且只下载不上传。

# 触发条件

- 用户上传图片/PDF 并请求：
  - 提取文字、数字、算式
  - "这张图写了什么""截图转文字"
  - 表格 → Markdown/CSV
  - 代码截图 → 保缩进的代码文本
  - 批量图片/PDF 一次识别
- 图片质量不佳时，应先做预处理或启用自动增强（--deskew/--binarize/--auto-retry/--auto-rotate）。
- 图片版面几何结构分析：提取直线/圆/弧/虚线候选、表格线框与文字候选（`scripts/raster_recognize.py`，0.5.0 新增，历经残墨回收、文字增强四件套、噪声过滤、行级重读、标注规范化等迭代）；能力详情与用法见 `references/raster-recognize.md`。

# 不触发条件

- 文字可选中复制的电子文档（直接复制，不要 OCR）。
- 图片严重模糊、分辨率过低、主要手写体：先说明准确率有限，交付时给低置信核实标记，不编造。
- 图片含敏感信息且用户未确认本地处理：说明本工具全程本地，建议先脱敏。
- 需要联网 OCR、云端视觉模型或翻译的场景。

# 工作流

1. **入口与环境**
   - macOS/Linux：`bash <skill>/scripts/ocr_image.sh <文件...>` 或本机 `ocr_image`；Windows：`powershell -File <skill>\scripts\ocr_image.ps1` 或 `.cmd`。
   - 报找不到 tesseract.js / 缺模型 / 缺 Python：macOS/Linux `bash <skill>/scripts/setup.sh --repair`；Windows `setup.ps1 -Repair`；或 `ocr_image --doctor` 看体检报告。修复可能联网下载依赖/语言包，不上传待识别图片。
   - tesseract.js 是本地 wasm 引擎，不依赖系统 tesseract；可用 `--no-auto-download` 禁止自动补包，缺模型直接失败。
2. **格式与范围**
   - 支持 PNG/JPG/WebP/GIF/BMP/TIFF、多页 PDF。
   - PDF 走内置 `pdftoppm`（默认 200 DPI，低清用 `--dpi 300-400`），自动渲染全部页。
3. **参数选择（决策表，默认先裸跑一次）**
   | 场景 | 命令 |
   |---|---|
   | 中英混排/默认 | `ocr_image 图.png`（默认 chi_sim，自动增强已开） |
   | 纯英文/数字 | `--lang eng` |
   | 多语言/日韩俄阿希伯来 | `--download-langs jpn,kor,...` 后 `--auto-lang` |
   | 拍歪的照片 | `--deskew`；EXIF 方向已自动校正 |
   | 低对比扫描 | `--binarize`；字太小 `--upscale` |
   | 表格 | `--table` 或 `--csv --out 表.csv` |
   | 代码/报错截图 | `--code`（保缩进空格） |
   | 算式/纯数字 | `--whitelist "0123456789+-x×÷=()"` |
   | PDF 某页/限页 | `--page N` / `--max-pages N` |
   | 只识图片某区域 | `--crop x,y,w,h`（基于原图坐标） |
   | 结果写文件 | `--out 文件` |
   | 批量分块 | `--workers 3`（仅文本模式） |
   | 长任务观察 | `--progress`；中断后续跑 `--resume` |
   | 图签/标题栏 | `--preset title-block --jsonl`（自动裁左右下候选区，DPI 300、二值化、PSM 6；`--crop` 可覆盖；宽空白单元格加 `--psm sparse`） |
   | 表格/代码预设 | `--preset table`（PSM 6 + 表格增强）/ `--preset code`（PSM 6 + 保缩进） |
   | 多文件/多页结构化 | `--jsonl --out 结果.jsonl` |
   | 通用兜底 | 低置信度时自动试 binarize/deskew（--auto-retry 默认开）、必要时旋转（--auto-rotate） |
4. **执行 OCR**：`ocr_image <文件...> [上面选好的参数]`，可一次批量多文件。
5. **后处理**
   - 保留段落与换行；文本模式下中文间的多余空格已自动清理。
   - 表格 → Markdown 表格；报告是草稿级，复杂表需人工核对。
   - 代码 → 保持缩进的代码块，带语言标识。
   - 低置信度：stderr 打 `行N conf=xx`，输出带【需人工核对】+证据；给用户时对应行标 `[需核对]`，不替用户补全没读到的内容。
   - 手写体/严重模糊/低分辨率/印章压字/竖排异体字：准确率有限，低置信或整体读不到时整份标【需人工核对】，不假装识别成功、不自动补全。
   - 复杂合并表格：只给扁平行切分 Markdown/CSV，不声称自动重建合并语义；需原结构走 `--json` + 人工核对。
   - 批量：按文件名分组，多文件输出用 `=== 文件 ===` 分隔。
6. **返回结果**：先给可编辑文本；用户要求结构时给 Markdown/CSV/带坐标 JSON（`--json` 含每行 conf/uncertain）。

# 输出格式

- 默认：纯文本，保留换行与段落。
- 表格：Markdown 表格（`--table`）。
- CSV：`--csv`（UTF-8 BOM，Excel 直开不乱码）。
- 代码：带语言标识的代码块（`--code`）。
- 坐标/置信度：`--json`（每行含 page、text、conf、uncertain、box{x0,y0,x1,y1}；PDF 多页 page 为实际页码）。
- JSONL：`--jsonl` 每行一个对象（source/page/block_id/line_id/reading_order/text/conf/uncertain/box/dpi/preprocess/source_crop/needs_review_reason），多文件/多页连续写；图签字段映射见 `references/title-block-schema-map.md`。
- 低置信度：行内 `[需核对] 文字`。
- 批量：按文件名分组合并。

# 错误处理（中文提示，全部给了后续操作）

常见症状与处理（缺依赖/模型、PDF 只出首页、识别差、手写/模糊、复杂表格、图签裁剪不准）见 `references/troubleshooting.md`。

# 隐私说明

- 全部本地执行；仅语言包下载与依赖安装可能联网。
- 内部资料默认只用本技能；未经用户同意不转云端视觉。
- 对外发布或分享只带通用样例，不带公司图片、原图路径或识别结果；提示用户对敏感图片先脱敏。

# 版面几何识别（raster_recognize.py，0.5.0 新增）

除文字外，还能输出图片的**版面几何候选**：横/竖线（行列投影）、斜线与虚线小段、整圆与弧（Kasa 拟合 + RANSAC 弧分离）、虚线共线分组；文字走双通 OCR（大图分块 + 整图合并去重），0.7.0 起增自适应选参、行级去重 v2、文字块定位+局部放大、逐字符定位 `chars`、噪声过滤、行级重读与标注规范化。与 cad-file-reader 的 `cad_raster_draw` 同源（改动需双向同步），面向任意图片。

```bash
python3 <skill>/scripts/raster_recognize.py 图.png --out-dir 目录            # 几何 + 文字
python3 <skill>/scripts/raster_recognize.py 图.png --out-dir 目录 --no-text  # 只出几何
python3 <skill>/scripts/raster_recognize.py 图.png --region-ocr on --region-upscale 4  # 强制局部放大补漏
```

- 输出：`<名>.raster_recognize.json`（schema `image-ocr/raster-recognize/v1`）+ 同名 Markdown 摘要；text[] 每行含 `chars`。
- 边界：几何坐标=像素，无比例/真实单位，**不参与测量**；chars 为估计值；全部候选需人工核对。
- 依赖 numpy + Pillow；OCR 复用本机 `ocr_image`。完整参数、算法细节与实测边界见 `references/raster-recognize.md`。

# 示例

- 读取单张图：`ocr_image 试卷.png`；表格转 Markdown/CSV、代码截图、算式白名单、PDF 指定页、批量识别等场景命令见上方决策表。

## 已实现的能力（摘要）

`--doctor` 体检、`--version/--quiet/--crop/--crop-preview`、`--preset title-block/table/text/code`、`--jsonl` 结构化输出、低置信二次识别、`setup.sh --repair` 补装、HEIC 转 PNG、`--workers/--progress/--resume`、缓存管理、`--table-gap/--table-conf`、`--fields`、`TESSDATA_BASE_URL` 镜像、Windows `.ps1/.cmd`。复杂合并单元格只给 `--json/--jsonl` + 人工核对；公式仅支持数字符号片段。完整清单与版本明细见 `references/feature-log.md`。

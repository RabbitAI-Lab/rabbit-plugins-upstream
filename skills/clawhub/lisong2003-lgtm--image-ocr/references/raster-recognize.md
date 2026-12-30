# 版面几何识别（raster_recognize.py）

> 本文档由 SKILL.md 0.7.3 瘦身外移；SKILL.md 保留入口指针。

除文字外，还能输出图片的**版面几何候选**：横/竖线（行列投影）、斜线与虚线小段（连通域最小二乘拟合 + 细长小段抢救）、整圆与弧（Kasa 拟合 + RANSAC 弧分离，可从"弧与直线连通"的污染域中分离弧）、虚线共线分组；文字走双通 OCR（大图分块 + 整图合并去重）。

0.7.0 起四件套：**自适应选参**（按图幅自动定分块尺寸/局部放大通道，`--region-ocr auto` 默认）、**行级去重 v2**（同文本近距/框 IoU/包含框+文本相似统一去重）、**文字块定位+局部放大 OCR**（几何闸门未声明的墨迹聚成文字块→裁切 3 倍放大→逐块识别，小字召回显著提升，`--region-upscale/--region-max/--region-psm`）、**逐字符定位**（每个文字行输出 `chars` 数组：字符中心 cx/cy、字高 h；CJK 等宽/西文比例估计，无旋转信息）。0.7.1 增 OCR 噪声过滤（conf<0.5/规范化长>80/空格>35% 三规则与门）与 chars 墨迹列投影实测；0.7.2 增行级重读（旋转行墨迹 PCA 判向摆平重读 + 低置信行放大重读）；0.7.3 增构件标注文本规范化与 opt-in 字符白名单（`OCR_CHAR_WHITELIST`，仅 eng 单语标注裁片使用，整页混排实测净伤害）；tessdata_best 经实测 tesseract.js 不支持，仅原生 tesseract 可用。

与 cad-file-reader 的 `cad_raster_draw` 同源（算法一致，改动需双向同步），本脚本剥离 CAD 语义层，面向任意图片。

```bash
python3 <skill>/scripts/raster_recognize.py 图.png --out-dir 目录            # 几何 + 文字
python3 <skill>/scripts/raster_recognize.py 图.png --out-dir 目录 --no-text  # 只出几何
python3 <skill>/scripts/raster_recognize.py 图.png --max-side 2400           # 大图限工作分辨率
python3 <skill>/scripts/raster_recognize.py 图.png --region-ocr on --region-upscale 4  # 强制局部放大补漏
```

- 输出：`<名>.raster_recognize.json`（schema `image-ocr/raster-recognize/v1`：text[]/geometry[]/stats/params/boundary）+ 同名 Markdown 摘要；text[] 每行含 `chars`（0.7.0 起）。
- 边界：几何候选坐标=像素，只表示"图上有此形状"，无比例/真实单位，**不参与测量**；chars 为估计值（行框均分近似），旋转文字不做逐字符拆分；全部候选需人工核对。
- 依赖 numpy + Pillow；OCR 复用本机 `ocr_image`（与主流程同一引擎、同一语言包）。

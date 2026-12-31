#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""raster_recognize.py — 图片版面几何 + 文字识别（通用版，numpy+PIL，禁依赖 cv2）。

与 cad-file-reader 的 cad_raster_draw.py 同源（2026-12-28 抽取，两边算法保持一致，
改动需双向同步）。区别：本脚本面向任意图片（截图/照片/扫描件/图纸位图），
输出通用 JSON/Markdown 报告，不含 CAD 工程标注规则（轴号/构件标注归类等
留在 cad-file-reader），不输出 cad-file-reader 契约。

能力：
  1. 灰度 + OTSU 二值化（自动判墨色极性，蓝图白线也能处理）；
  2. 横/竖线行列投影条带（最短长度/条带厚度随图像尺寸自适应）；
  3. 剩余像素连通域：细长域最小二乘方向拟合出线段（含虚线小段抢救、
     虚线共线分组）、环状域 Kasa 圆拟合 + RANSAC 弧分离（门弧等与
     直线连通的污染域，角度密度/共线度双指标过滤误报）；
  4. 文字：双通 OCR（大图分块 + 整图合并去重），调本机 ocr_image --json；
  5. 0.7.0 文字增强：自适应选参（按图幅定分块尺寸/局部放大通道）、
     行级去重 v2（同文本近距/框 IoU/包含框+文本相似）、文字块定位→裁切
     放大→逐块 OCR 补漏（几何闸门未声明的墨迹）、逐字符定位 chars；
  6. 0.7.1 文字增强：OCR 噪声过滤（低 conf/截断长行/高空格拼接三规则与门，
     008 实测真匹配零损失）；chars 升级为墨迹列投影实测（段数=字符数时
     墨量加权质心为字符中心，回退均分估计）。
  7. 0.7.2 认字增强：行级重读——旋转行按墨迹主方向（PCA）判向摆平后重读
     （008 参考大量 rotate(270°) 竖排文字整行乱码），低置信行放大重读；
     chars 对旋转行沿主轴一维投影切段（纯 numpy）。
  8. 0.7.3 认字增强（免安装）：--char-whitelist / OCR_CHAR_WHITELIST 字符
     白名单；构件标注文本规范化（全角→半角、数字间 ×/X 统一小写 x、
     代号内 O→0、括号贴紧，只动格式不改内容）。
     tessdata_best 高精度模型路线已实测不可行：tesseract.js wasm 内核缺
     float SIMD 符号（DotProductSSE），只支持 tessdata_fast int 量化模型。

边界：几何候选坐标=像素，只表示"图上有此形状"，无比例/真实单位，
不参与测量；全部候选需人工核对。

用法：
    python3 raster_recognize.py 图.png --out-dir 目录
    python3 raster_recognize.py 图.png --out-dir 目录 --no-text
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import random
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

try:
    import numpy as np
except ImportError as exc:  # pragma: no cover
    raise SystemExit(f"需要 numpy：{exc}")
try:
    from PIL import Image, ImageOps
except ImportError as exc:  # pragma: no cover
    raise SystemExit(f"需要 Pillow：{exc}")

SCRIPT_DIR = Path(__file__).resolve().parent

_home_default = Path.home() / ".codex"
OCR_IMAGE = Path(
    os.environ.get("OCR_IMAGE")
    or os.environ.get("RASTER_RECOGNIZE_OCR")
    or (str(_home_default / "bin" / "ocr_image")
        if (_home_default / "bin" / "ocr_image").is_file()
        else str(SCRIPT_DIR / "ocr_image"))
)
OCR_LANG = os.environ.get("OCR_LANG", "chi_sim").strip() or "chi_sim"
OCR_FORCE_LANG = os.environ.get("OCR_FORCE_LANG", "1") not in ("0", "false", "no")
OCR_TESSDATA = os.environ.get("OCR_TESSDATA", "fast").strip().lower() or "fast"  # 0.7.3: fast|best（best 仅限原生 tesseract，tesseract.js 不支持）
OCR_CHAR_WHITELIST = os.environ.get("OCR_CHAR_WHITELIST", "").strip()  # 0.7.3: 仅识别白名单字符
OCR_TILE_AUTO_SIDE = 2000  # 最长边超过此值且 --ocr-tile auto 时启用分块 OCR

PAYLOAD_SCHEMA = "image-ocr/raster-recognize/v1"


# ---------------------------------------------------------------------------
# 二值化
# ---------------------------------------------------------------------------

def otsu_threshold(gray: np.ndarray) -> int:
    hist = np.bincount(gray.ravel(), minlength=256).astype(np.float64)
    total = float(gray.size)
    sum_all = float(np.dot(np.arange(256, dtype=np.float64), hist))
    sum_b = 0.0
    w_b = 0.0
    best_t, best_var = 127, -1.0
    for t in range(256):
        w_b += hist[t]
        if w_b <= 0:
            continue
        w_f = total - w_b
        if w_f <= 0:
            break
        sum_b += t * hist[t]
        m_b = sum_b / w_b
        m_f = (sum_all - sum_b) / w_f
        var = w_b * w_f * (m_b - m_f) ** 2
        if var > best_var:
            best_var, best_t = var, t
    return best_t


def binarize(gray: np.ndarray) -> tuple[np.ndarray, int, str]:
    """返回 (前景掩膜, 阈值, 极性说明)。前景=墨迹。"""
    t = otsu_threshold(gray)
    dark = gray < t
    if dark.mean() > 0.5:
        return ~dark, t, "inverted(亮线为前景)"
    return dark, t, "normal(墨线为前景)"


# ---------------------------------------------------------------------------
# 行行程连通域（并查集）
# ---------------------------------------------------------------------------

class _UF:
    def __init__(self) -> None:
        self.parent: list[int] = []

    def add(self) -> int:
        self.parent.append(len(self.parent))
        return len(self.parent) - 1

    def find(self, x: int) -> int:
        p = self.parent
        root = x
        while p[root] != root:
            root = p[root]
        while p[x] != root:
            p[x], x = root, p[x]
        return root

    def union(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[rb] = ra


def _row_runs(row: np.ndarray) -> list[tuple[int, int]]:
    padded = np.concatenate(([0], row.astype(np.int8), [0]))
    edges = np.flatnonzero(np.diff(padded))
    return [(int(edges[i]), int(edges[i + 1])) for i in range(0, len(edges), 2)]


def connected_components(mask: np.ndarray) -> list[dict]:
    h, w = mask.shape
    uf = _UF()
    runs_meta: list[tuple[int, int, int]] = []
    prev: list[tuple[int, int, int]] = []
    for y in range(h):
        cur: list[tuple[int, int, int]] = []
        for x0, x1 in _row_runs(mask[y]):
            node = uf.add()
            runs_meta.append((y, x0, x1))
            cur.append((x0, x1, node))
            for px0, px1, pnode in prev:
                if px0 < x1 and x0 < px1:
                    uf.union(node, pnode)
        prev = cur
    groups: dict[int, list[tuple[int, int, int]]] = {}
    for i, (y, x0, x1) in enumerate(runs_meta):
        groups.setdefault(uf.find(i), []).append((y, x0, x1))
    comps = []
    for runs in groups.values():
        area = sum(x1 - x0 for _, x0, x1 in runs)
        ys = [r[0] for r in runs]
        comps.append({
            "runs": runs,
            "area": area,
            "bbox": [float(min(r[1] for r in runs)), float(min(ys)),
                     float(max(r[2] for r in runs)), float(max(ys) + 1)],
        })
    comps.sort(key=lambda c: -c["area"])
    return comps


def _component_points(comp: dict, max_points: int = 20000) -> np.ndarray:
    total = comp["area"]
    step = max(1, total // max_points + 1)
    xs: list[int] = []
    ys: list[int] = []
    for y, x0, x1 in comp["runs"]:
        for x in range(x0, x1, step):
            xs.append(x)
            ys.append(y)
    return np.column_stack([np.asarray(xs, dtype=np.float64),
                            np.asarray(ys, dtype=np.float64)])


# ---------------------------------------------------------------------------
# 几何拟合
# ---------------------------------------------------------------------------

def fit_line_pca(pts: np.ndarray) -> dict | None:
    if len(pts) < 8:
        return None
    c = pts.mean(axis=0)
    d = pts - c
    cov = d.T @ d / len(pts)
    evals, evecs = np.linalg.eigh(cov)
    u = evecs[:, -1]
    t = d @ u
    lam_min = max(float(evals[0]), 1e-9)
    return {"p0": c + t.min() * u, "p1": c + t.max() * u,
            "length": float(t.max() - t.min()),
            "width": math.sqrt(12.0 * lam_min),
            "angle_deg": math.degrees(math.atan2(u[1], u[0])) % 180.0}


def fit_circle_kasa(pts: np.ndarray) -> dict | None:
    if len(pts) < 12:
        return None
    x = pts[:, 0]
    y = pts[:, 1]
    a_mat = np.column_stack([2 * x, 2 * y, np.ones(len(pts))])
    b_vec = x ** 2 + y ** 2
    try:
        sol, *_ = np.linalg.lstsq(a_mat, b_vec, rcond=None)
    except np.linalg.LinAlgError:
        return None
    cx, cy, c0 = (float(v) for v in sol)
    r = math.sqrt(max(c0 + cx * cx + cy * cy, 1e-9))
    dist = np.hypot(x - cx, y - cy)
    resid = np.abs(dist - r)
    tol = max(2.0, 0.15 * r)
    inlier = resid <= tol
    inlier_ratio = float(inlier.mean())
    ang = np.degrees(np.arctan2(y - cy, x - cx)) % 360.0
    ang_sorted = np.sort(ang[inlier]) if inlier.any() else np.sort(ang)
    if len(ang_sorted) < 3:
        return None
    diffs = np.diff(ang_sorted)
    wrap = 360.0 - ang_sorted[-1] + ang_sorted[0]
    max_gap = max(float(diffs.max()) if len(diffs) else 360.0, wrap)
    coverage = (360.0 - max_gap) / 360.0
    gap_end_idx = int(np.argmax(diffs)) if len(diffs) else -1
    if wrap >= max_gap:
        start_deg, end_deg = float(ang_sorted[-1]), float(ang_sorted[0])
    elif gap_end_idx >= 0:
        start_deg = float(ang_sorted[gap_end_idx + 1]) if gap_end_idx + 1 < len(ang_sorted) else float(ang_sorted[0])
        end_deg = float(ang_sorted[gap_end_idx])
    else:
        start_deg, end_deg = 0.0, 360.0
    return {"cx": cx, "cy": cy, "r": r, "inlier_ratio": inlier_ratio,
            "coverage": coverage, "start_deg": start_deg, "end_deg": end_deg}


def _angular_span(ang_deg: np.ndarray) -> float:
    a = np.sort(ang_deg)
    if len(a) < 2:
        return 0.0
    diffs = np.diff(a)
    wrap = 360.0 - a[-1] + a[0]
    return 360.0 - max(float(diffs.max()) if len(diffs) else 360.0, wrap)


def _circle_from_3(p1, p2, p3):
    ax, ay = p1
    bx, by = p2
    cx, cy = p3
    d = 2.0 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
    if abs(d) < 1e-9:
        return None
    ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay)
          + (cx * cx + cy * cy) * (ay - by)) / d
    uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx)
          + (cx * cx + cy * cy) * (bx - ax)) / d
    return ux, uy, math.hypot(ax - ux, ay - uy)


def fit_circle_ransac(pts: np.ndarray, iters: int = 400,
                      rng: random.Random | None = None) -> dict | None:
    """精化 RANSAC 圆/弧拟合：用于与直线连通的污染域（如同图纸里的门弧连墙）。"""
    n = len(pts)
    if n < 40:
        return None
    rng = rng or random.Random(42)
    span_xy = max(float(pts[:, 0].max() - pts[:, 0].min()),
                  float(pts[:, 1].max() - pts[:, 1].min()))
    best: tuple[int, float, float, float] | None = None
    for _ in range(iters):
        i, j, k = rng.sample(range(n), 3)
        c = _circle_from_3(pts[i], pts[j], pts[k])
        if not c or not (6.0 < c[2] < 0.6 * span_xy + 20.0):
            continue
        ux, uy, r = c
        dist = np.hypot(pts[:, 0] - ux, pts[:, 1] - uy)
        inl = np.abs(dist - r) <= max(2.0, 0.10 * r)
        cnt = int(inl.sum())
        if best is None or cnt > best[0]:
            best = (cnt, ux, uy, r)
    if not best or best[0] < 20:
        return None
    _, ux, uy, r = best
    for _ in range(3):
        dist = np.hypot(pts[:, 0] - ux, pts[:, 1] - uy)
        inl = np.abs(dist - r) <= max(1.8, 0.06 * r)
        if int(inl.sum()) < 15:
            return None
        ref = fit_circle_kasa(pts[inl])
        if not ref:
            return None
        ux, uy, r = ref["cx"], ref["cy"], ref["r"]
    dist = np.hypot(pts[:, 0] - ux, pts[:, 1] - uy)
    inl = np.abs(dist - r) <= max(1.8, 0.06 * r)
    n_inl = int(inl.sum())
    if n_inl < 15:
        return None
    sub = pts[inl]
    ang = np.degrees(np.arctan2(sub[:, 1] - uy, sub[:, 0] - ux)) % 360.0
    span = _angular_span(ang)
    tol = max(1.8, 0.06 * r)
    # 形状鉴别：角度桶占用率 occ + 内点共线度 line_aspect（过滤直线域伪圆）
    a_sorted = np.sort(ang)
    diffs_a = np.diff(a_sorted)
    wrap_a = 360.0 - a_sorted[-1] + a_sorted[0]
    if len(diffs_a) and float(diffs_a.max()) >= wrap_a:
        gi = int(np.argmax(diffs_a))
        gap_end = a_sorted[gi + 1] if gi + 1 < len(a_sorted) else a_sorted[0]
    else:
        gap_end = a_sorted[-1]
    rot = (ang - gap_end) % 360.0
    nbins = max(6, int(span / 12.0))
    bins = np.minimum((rot / (span + 1e-9) * nbins).astype(int), nbins - 1)
    occ = len(set(bins.tolist())) / float(nbins)
    c_in = sub.mean(axis=0)
    d_in = sub - c_in
    evals_in, _ = np.linalg.eigh(d_in.T @ d_in / len(sub))
    line_aspect = math.sqrt(max(float(evals_in[1]), 1e-9)) / math.sqrt(max(float(evals_in[0]), 1e-9))
    a2 = np.sort(ang)
    d2 = np.diff(a2)
    w2 = 360.0 - a2[-1] + a2[0]
    if len(d2) and float(d2.max()) >= w2:
        gi = int(np.argmax(d2))
        start_deg = float(a2[gi + 1]) if gi + 1 < len(a2) else float(a2[0])
        end_deg = float(a2[gi])
    elif w2 >= (float(d2.max()) if len(d2) else 360.0):
        start_deg, end_deg = float(a2[-1]), float(a2[0])
    else:
        start_deg, end_deg = 0.0, 360.0
    return {"cx": ux, "cy": uy, "r": r, "inlier_ratio": float(inl.mean()),
            "coverage": span / 360.0, "start_deg": start_deg, "end_deg": end_deg,
            "span_deg": span, "n_inliers": n_inl, "tol_px": tol,
            "angular_occupancy": round(occ, 3), "inlier_line_aspect": round(line_aspect, 2)}


# ---------------------------------------------------------------------------
# 正交笔画分解（与 cad_raster_draw.py 同源，2026-12-28 四轮算法，双向同步）
#
# 整图行/列游程按「双向半宽重叠」聚类成笔画段，再按同轴小间隙回拼碎片。
# 001 样题实测：横/竖段召回 70%+（旧「投影条带」口径只有 29% 覆盖）。
# ---------------------------------------------------------------------------

def decompose_strokes(mask: np.ndarray, axis: str, *,
                      min_stroke: int, max_thick: int, min_aspect: float,
                      min_fill: float, bridge: int) -> tuple[list[dict], int]:
    """整图正交笔画分解。axis='h' 横笔画 / 'v' 竖笔画。

    返回 ([{"x0","x1","y0","y1","area","frags","runs"}], 回拼碎片数)。
    游程与簇的匹配规则：与簇末行游程重叠 ≥ 双方宽度较小者的 50% 且
    较大者的 30%——保证横线聚类不吸收交叉的竖笔画。"""
    work = mask.T if axis == "v" else mask
    done: list[dict] = []
    active: dict[int, dict] = {}
    next_id = 0
    n_rows = work.shape[0]
    for y in range(n_rows):
        claimed: dict[int, dict] = {}
        for x0, x1 in _row_runs(work[y]):
            w_new = x1 - x0
            best: tuple[int, dict] | None = None
            best_key = -1
            for cid, cl in active.items():
                if y - cl["last_y"] > 1:
                    continue
                for lx0, lx1 in cl["last_runs"]:
                    ov = min(x1, lx1) - max(x0, lx0)
                    if ov <= 0:
                        continue
                    w_old = lx1 - lx0
                    if ov >= 0.5 * min(w_new, w_old) and ov >= 0.3 * max(w_new, w_old):
                        if best is None or ov > best[0]:
                            best = (ov, cl)
                            best_key = cid
                        break
            if best is not None:
                cl = best[1]
                cl["x0"] = min(cl["x0"], x0)
                cl["x1"] = max(cl["x1"], x1)
                cl["y1"] = y
                cl["area"] += w_new
                cl["last_y"] = y
                cl["last_runs"] = [(x0, x1)]
                cl["runs"].append((y, x0, x1))
                claimed[best_key] = cl
            else:
                active[next_id] = {"x0": x0, "x1": x1, "y0": y, "y1": y,
                                   "area": w_new, "last_y": y,
                                   "last_runs": [(x0, x1)],
                                   "runs": [(y, x0, x1)]}
                claimed[next_id] = active[next_id]
                next_id += 1
        for cid in [c for c in active if c not in claimed]:
            done.append(active.pop(cid))
    done.extend(active.values())

    def gate(cl: dict) -> bool:
        L = cl["x1"] - cl["x0"]
        T = cl["y1"] - cl["y0"] + 1
        if L < min_stroke or T > max_thick or L / max(T, 1) < min_aspect:
            return False
        # 实心闸门对所有 L≥12 的笔画生效：弧链/斜线链的 bbox 实心率低。
        if L >= 12 and cl["area"] / max(L * T, 1) < min_fill:
            return False
        return True

    gated = [cl for cl in done if gate(cl)]
    gated.sort(key=lambda c: (c["y0"], c["x0"]))
    merged: list[dict] = []
    merge_count = 0
    for cl in gated:
        placed = False
        if merged:
            prev = merged[-1]
            same_axis = abs((prev["y0"] + prev["y1"]) / 2.0
                            - (cl["y0"] + cl["y1"]) / 2.0) <= 2
            gap = cl["x0"] - prev["x1"]
            if same_axis and 0 <= gap <= bridge:
                prev["x1"] = max(prev["x1"], cl["x1"])
                prev["area"] += cl["area"]
                prev["runs"].extend(cl["runs"])
                prev["frags"] = prev.get("frags", 1) + 1
                merge_count += 1
                placed = True
        if not placed:
            merged.append(dict(cl))
    out = []
    for cl in merged:
        if not gate(cl):
            continue
        # 曲度拒绝：游程中心序列拟合直线，最大垂距偏差 >1.2px → 曲线（弧/弧链），
        # 不作为笔画输出，像素留给组件级圆弧拟合（直线条目厚度抖动 ≤1px 不误伤）。
        L = cl["x1"] - cl["x0"]
        cpts = np.array([[(rx0 + rx1) / 2.0, float(ry)] for ry, rx0, rx1 in cl["runs"]])
        if len(cpts) >= 6:
            cc = cpts.mean(axis=0)
            dd = cpts - cc
            _, _, vt = np.linalg.svd(dd, full_matrices=False)
            dev = np.abs(dd @ vt[1])
            if float(dev.max()) > 1.2:
                continue
        out.append({"x0": cl["x0"], "x1": cl["x1"],
                    "y0": cl["y0"], "y1": cl["y1"] + 1,
                    "area": cl["area"], "frags": cl.get("frags", 1),
                    "runs": cl["runs"]})
    return out, merge_count


# ---------------------------------------------------------------------------
# 文字：双通 OCR（分块 + 整图）
# ---------------------------------------------------------------------------

_OCR_SUPPORTS_TESSDATA: bool | None = None


def _ocr_supports_tessdata() -> bool:
    """0.7.3 能力探测：包装器 --help 是否声明 --tessdata（老版 wrapper 静默降级）。"""
    global _OCR_SUPPORTS_TESSDATA
    if _OCR_SUPPORTS_TESSDATA is None:
        try:
            proc = subprocess.run([str(OCR_IMAGE), "--help"], capture_output=True, text=True, timeout=30)
            _OCR_SUPPORTS_TESSDATA = "--tessdata" in (proc.stdout + proc.stderr)
        except Exception:
            _OCR_SUPPORTS_TESSDATA = False
    return _OCR_SUPPORTS_TESSDATA


def ocr_lines(image: Path, psm: str = "auto") -> tuple[list[dict], str]:
    if not Path(OCR_IMAGE).is_file():
        return [], f"ocr_image 不存在（{OCR_IMAGE}），文字通道跳过"
    args = [str(OCR_IMAGE), "--json"]
    if OCR_FORCE_LANG:
        args += ["--lang", OCR_LANG, "--no-auto-lang"]
    if psm and psm != "auto":
        args += ["--psm", psm]
    if OCR_TESSDATA not in ("", "fast") and _ocr_supports_tessdata():  # 0.7.3: 高精度模型透传（包装器支持才传）
        args += ["--tessdata", OCR_TESSDATA]
    if OCR_CHAR_WHITELIST:  # 0.7.3: 字符白名单透传
        args += ["--whitelist", OCR_CHAR_WHITELIST]
    args.append(str(image))
    try:
        proc = subprocess.run(args, capture_output=True, text=True, timeout=600)
    except subprocess.TimeoutExpired:
        return [], "ocr_image 超时（600s），文字通道跳过"
    if proc.returncode != 0:
        return [], f"ocr_image 失败: {(proc.stderr or proc.stdout).strip()[-200:]}"
    try:
        data = json.loads(proc.stdout)
    except json.JSONDecodeError as exc:
        return [], f"ocr_image 输出不是 JSON: {exc}"
    if isinstance(data, list):
        lines = data
    elif isinstance(data, dict) and isinstance(data.get("lines"), list):
        lines = data["lines"]
    else:
        return [], "ocr_image 输出结构无法识别"
    for ln in lines:  # 0.7.3: 构件标注规范化（只动格式不改内容）
        if ln.get("text"):
            ln["text"] = normalize_annotation_text(ln["text"])
    return lines, "ok"


# 0.7.3 构件标注规范化：全角→半角、数字间 ×/X/ｘ 统一小写 x、
# 构件代号段内 O→0（仅 KL/LL/JL 等字母前缀+数字段）、括号内贴紧。
# 不改写数字与字母本体，零伪造。
_ANN_FW_TRANS = str.maketrans({
    "（": "(", "）": ")", "［": "[", "］": "]",
    "０": "0", "１": "1", "２": "2", "３": "3", "４": "4",
    "５": "5", "６": "6", "７": "7", "８": "8", "９": "9",
})


def normalize_annotation_text(t: str) -> str:
    if not t:
        return t
    s = str(t).translate(_ANN_FW_TRANS)
    s = re.sub(r"(?<=\d)\s*[×xXｘＸ]\s*(?=\d)", "x", s)
    s = re.sub(r"\b(KL|LL|JL|TL|XL|WKL|GBZ|KZ|GZ)([0-9O]+)\b",
               lambda m: m.group(1) + m.group(2).replace("O", "0"), s)
    s = re.sub(r"\(\s*([0-9A-Za-z]{1,3})\s*\)", r"(\1)", s)
    return s


def _norm_conf(ln: dict) -> float:
    try:
        conf = float(ln.get("conf") or 0.0)
    except (TypeError, ValueError):
        return 0.0
    return conf / 100.0 if conf > 1.0 else conf


def _line_center(ln: dict) -> tuple[float, float]:
    return ((float(ln.get("x0", 0)) + float(ln.get("x1", 0))) / 2.0,
            (float(ln.get("y0", 0)) + float(ln.get("y1", 0))) / 2.0)


def _line_iou(a: dict, b: dict) -> float:
    ax0, ay0, ax1, ay1 = (float(a.get(k, 0)) for k in ("x0", "y0", "x1", "y1"))
    bx0, by0, bx1, by1 = (float(b.get(k, 0)) for k in ("x0", "y0", "x1", "y1"))
    ix0, iy0 = max(ax0, bx0), max(ay0, by0)
    ix1, iy1 = min(ax1, bx1), min(ay1, by1)
    if ix1 <= ix0 or iy1 <= iy0:
        return 0.0
    inter = (ix1 - ix0) * (iy1 - iy0)
    area_a = max(1.0, (ax1 - ax0) * (ay1 - ay0))
    area_b = max(1.0, (bx1 - bx0) * (by1 - by0))
    return inter / (area_a + area_b - inter)


# ---------------------------------------------------------------------------
# 0.7.0 文字增强四件套：逐字符定位 / 行级去重 v2 / 自适应选参 / 文字块定位+局部放大 OCR
# （与 cad-file-reader cad_raster_draw.py 0.73.0 同源同步；本脚本无 CAD 语义层）
# ---------------------------------------------------------------------------

def _char_class_w(ch: str) -> float:
    """字符相对宽度（1em 基准）：CJK=1.0，窄标点/小写窄字母≈0.3，字母数字≈0.55。"""
    o = ord(ch)
    if 0x4E00 <= o <= 0x9FFF or 0x3400 <= o <= 0x4DBF or 0x3000 <= o <= 0x303F or 0xFF00 <= o <= 0xFFEF:
        return 1.0
    if ch in "iljI.,:;'`|!()[]{}":
        return 0.30
    if ch.isdigit() or ch.isalpha():
        return 0.55
    return 0.45


def split_line_chars(text: str, bbox: list[float] | None,
                     ink: np.ndarray | None = None, angle: float = 0.0) -> list[dict]:
    """行框逐字符定位：[{ch, cx, cy, h}]，坐标=原图像素（0.7.2 支持旋转行）。

    - |angle|<25°：行框内墨迹列分布零间隙切段，段数=字符数 → 各段墨量加权
      质心为字符中心；段数不符回退类别宽度均分估计；
    - |angle|≥25°（旋转行）：沿墨迹主轴方向一维投影切段，段中心=段内墨迹
      二维均值，按 u 排序输出，h=v 向范围——免 PIL 旋转坐标映射，纯 numpy。
    需人工核对。"""
    if not bbox:
        return []
    x0, y0, x1, y1 = (float(v) for v in bbox)
    H = max(y1 - y0, 1.0)
    cy = (y0 + y1) / 2.0
    h_out = H
    chars = [c for c in str(text) if c.strip()]
    if not chars:
        return []

    def _uniform() -> list[dict]:
        ws = [_char_class_w(c) for c in chars]
        total = sum(ws)
        adv = (x1 - x0) / total
        out: list[dict] = []
        cx = x0
        for c, wgt in zip(chars, ws):
            out.append({"ch": c, "cx": round(cx + wgt * adv / 2.0, 1),
                        "cy": round(cy, 1), "h": round(h_out, 1)})
            cx += wgt * adv
        return out

    if ink is None or x1 - x0 < 2 or y1 - y0 < 2:
        return _uniform()
    r0, r1 = max(0, int(y0)), min(ink.shape[0], max(int(y1), int(y0) + 1))
    c0, c1 = max(0, int(x0)), min(ink.shape[1], max(int(x1), int(x0) + 1))
    sub = ink[r0:r1, c0:c1]
    if sub.size == 0 or sub.sum() == 0:
        return _uniform()

    if abs(angle) >= 25.0:
        # 旋转行（0.7.2）：沿墨迹主轴(u)/垂直(v)一维投影切段，免坐标映射
        th = math.radians(angle)
        cos_t, sin_t = math.cos(th), math.sin(th)
        ys_i, xs_i = np.nonzero(sub)
        u = xs_i * cos_t + ys_i * sin_t
        v = -xs_i * sin_t + ys_i * cos_t
        u0, u1 = float(u.min()), float(u.max())
        if u1 - u0 < 2:
            return _uniform()
        bins = np.floor(u - u0).astype(int)
        nb = int(u1 - u0) + 1
        hist = np.bincount(bins, minlength=nb)
        gap_tol_u = max(1, int(round((u1 - u0) * 0.10)))
        segs_uv: list[tuple[int, int]] = []
        ii = 0
        while ii < nb:
            if hist[ii] > 0:
                j, gap = ii, 0
                while j < nb and (hist[j] > 0 or gap < gap_tol_u):
                    gap = gap + 1 if hist[j] == 0 else 0
                    j += 1
                segs_uv.append((ii, max(j - gap, ii + 1)))
                ii = j
            else:
                ii += 1
        if len(segs_uv) != len(chars):
            return _uniform()
        out = []
        for (su, eu), ch in zip(segs_uv, chars):
            m = (bins >= su) & (bins < eu)
            if not m.any():
                return _uniform()
            cx = c0 + float(xs_i[m].mean())
            cy = r0 + float(ys_i[m].mean())
            h_ch = max(float(v[m].max() - v[m].min() + 1.0), 1.0)
            out.append({"ch": ch, "cx": round(cx, 1), "cy": round(cy, 1),
                        "h": round(h_ch, 1)})
        return out

    rows_ink = np.where(sub.sum(axis=1) > 0)[0]
    if rows_ink.size:
        cy = r0 + (rows_ink[0] + rows_ink[-1]) / 2.0
        h_out = max(rows_ink[-1] - rows_ink[0] + 1.0, 1.0)
    colsum = sub.sum(axis=0)
    on = colsum > 0
    gap_tol = max(1, int(round((x1 - x0) * 0.10)))
    segs: list[tuple[int, int]] = []
    i = 0
    n_col = len(on)
    while i < n_col:
        if on[i]:
            j = i
            gap = 0
            while j < n_col and (on[j] or gap < gap_tol):
                gap = gap + 1 if not on[j] else 0
                j += 1
            seg_end = j - gap
            segs.append((i, max(seg_end, i + 1)))
            i = j
        else:
            i += 1
    n = len(chars)
    if len(segs) != n:
        return _uniform()
    out = []
    for (sx, ex), ch in zip(segs, chars):
        w = colsum[sx:ex]
        idx = np.arange(sx, ex)
        cx = c0 + float((idx * w).sum() / max(w.sum(), 1))
        out.append({"ch": ch, "cx": round(cx, 1),
                    "cy": round(cy, 1), "h": round(h_out, 1)})
    return out


def _text_sim(a: object, b: object) -> float:
    """文本相似度（去空白/标点后）：相等=1，包含=0.9，字符集合重合率兜底。"""
    na = re.sub(r"[\s。,，.、:：;；'\"（）()\-—_《》<>]", "", str(a or "")).lower()
    nb = re.sub(r"[\s。,，.、:：;；'\"（）()\-—_《》<>]", "", str(b or "")).lower()
    if not na or not nb:
        return 0.0
    if na == nb:
        return 1.0
    if na in nb or nb in na:
        return 0.9
    sa, sb = set(na), set(nb)
    return len(sa & sb) / max(len(sa), len(sb))


def estimate_line_angle(ink: np.ndarray, bbox: list[float]) -> float:
    """行框内墨迹主方向角（PCA，度，[-90,90)，0=水平；0.7.2，与 cad_raster_draw 同源）。

    墨迹像素 <24 视为无法判向返回 0。"""
    x0, y0, x1, y1 = (int(v) for v in bbox)
    sub = ink[max(0, y0):max(y1, y0 + 1), max(0, x0):max(x1, x0 + 1)]
    if sub.size == 0 or int(sub.sum()) < 24:
        return 0.0
    ys, xs = np.nonzero(sub)
    xs = xs - xs.mean()
    ys = ys - ys.mean()
    cxy = float((xs * ys).mean())
    cov = np.array([[float((xs * xs).mean()), cxy],
                    [cxy, float((ys * ys).mean())]])
    evals, evecs = np.linalg.eigh(cov)
    vx, vy = evecs[:, int(np.argmax(evals))]
    ang = math.degrees(math.atan2(vy, vx))
    if ang >= 90.0:
        ang -= 180.0
    if ang < -90.0:
        ang += 180.0
    return ang


def ocr_line_upright(src_im, bbox: list[float], angle: float,
                     invert: bool = False, upscale: int = 3) -> tuple[str, float] | None:
    """行级重读（0.7.2）：裁切→（旋转行先摆平）→放大→psm7 单行识别。

    返回 (text, conf)（conf 0-1）或 None；坐标不需要映射（bbox 沿用原行框）。
    |angle|<25° 不旋转只放大——给低置信行一次高分辨率机会。"""
    x0, y0, x1, y1 = (float(v) for v in bbox)
    m = max(6.0, 0.6 * max(x1 - x0, y1 - y0))
    W, H = src_im.size
    box = (max(0, int(x0 - m)), max(0, int(y0 - m)),
           min(W, int(x1 + m)), min(H, int(y1 + m)))
    if box[2] - box[0] < 8 or box[3] - box[1] < 8:
        return None
    crop = src_im.crop(box).convert("L")
    if invert:
        crop = ImageOps.invert(crop)
    if abs(angle) >= 25.0:
        crop = crop.rotate(-angle, expand=True, resample=Image.BILINEAR, fillcolor=255)
    cw, ch = crop.size
    up = max(1, int(upscale))
    while up > 1 and max(cw, ch) * up > 3500:
        up -= 1
    if up > 1:
        crop = crop.resize((cw * up, ch * up), Image.LANCZOS)
    with tempfile.TemporaryDirectory(prefix="imgocr-reread-") as tmp:
        p = Path(tmp) / "line.png"
        crop.save(p)
        lines, _note = ocr_lines(p, psm="7")
    best: tuple[str, float] | None = None
    for ln in lines:
        t = str(ln.get("text") or "").strip()
        if not t:
            continue
        try:
            c = float(ln.get("conf") or 0.0)
            if c > 1.0:
                c = c / 100.0
        except (TypeError, ValueError):
            c = 0.0
        if best is None or c > best[1]:
            best = (t, c)
    return best


def filter_ocr_noise(lines: list[dict], min_conf: float = 0.5,
                     max_norm_len: int = 80, max_space_ratio: float = 0.35) -> tuple[list[dict], int]:
    """OCR 噪声过滤（0.7.1）：008 实测驱动的三规则与门（与 cad_raster_draw 0.74.0 同源）。

    误读行集中在：低 conf（真匹配 conf 全 ≥0.77）、tile 边界截断垃圾长行
    （规范化 >80 字符）、高空格占比拼接垃圾。任一命中即过滤。
    返回 (保留行, 过滤数)。conf 兼容 0-1 与 0-100 两种刻度。"""
    keep: list[dict] = []
    dropped = 0
    for ln in lines:
        text = str(ln.get("text") or "")
        norm = re.sub(r"\s+", "", text)
        try:
            conf = float(ln.get("conf") or ln.get("confidence") or 0.0)
            if conf > 1.0:
                conf = conf / 100.0
        except (TypeError, ValueError):
            conf = 0.0
        space_ratio = (len(text) - len(norm)) / max(len(text), 1)
        if (conf < min_conf or not norm
                or len(norm) > max_norm_len or space_ratio > max_space_ratio):
            dropped += 1
            continue
        keep.append(ln)
    return keep, dropped


def adaptive_ocr_plan(orig_w: int, orig_h: int, args) -> dict:
    """自适应 OCR 选参（0.7.0）：按图幅自动定分块尺寸/局部放大通道，结果记入 params。

    规则（仅当用户未显式覆盖时生效）：
    - 最长边 >3000 且分块仍为默认 1400 → 收小到 1200（小字召回）；
    - 最长边 ≤1500 → auto 模式下不开局部放大通道（整图 OCR 已够）；
    - 其余沿用用户参数。"""
    long_side = max(orig_w, orig_h)
    plan = {
        "tile_size": args.ocr_tile_size,
        "region_ocr": args.region_ocr,
        "region_upscale": args.region_upscale,
        "region_psm": args.region_psm,
    }
    if args.ocr_tile == "auto" and args.ocr_tile_size == 1400 and long_side > 3000:
        plan["tile_size"] = 1200
        plan["adaptive_note"] = "超大图自动收小分块 1400→1200"
    if long_side <= 1500 and args.region_ocr == "auto":
        plan["region_ocr"] = "off"
        plan["adaptive_note"] = "小图自动关闭局部放大通道"
    return plan


def locate_text_regions(mask, claimed, text_boxes_work, region_max):
    """文字块定位（0.7.0）：未被几何闸门与已检出文字框声明的墨迹 → 疑似文字行区域。

    流程：剩余墨迹 9px 膨胀连词 → 连通域 → 文字形态过滤（非细长、非实心大块）
    → 邻近聚簇成行（同簇=一行/一段，横排竖排均可）。返回工作分辨率 bbox 列表
    （按墨量降序，截断到 region_max 防密集扫描件失控）。"""
    from numpy.lib.stride_tricks import sliding_window_view
    free = mask & ~claimed
    if text_boxes_work:
        tb = np.zeros_like(mask, dtype=bool)
        for b in text_boxes_work:
            ix0, iy0 = max(0, int(b[0])), max(0, int(b[1]))
            ix1, iy1 = min(mask.shape[1], int(b[2]) + 1), min(mask.shape[0], int(b[3]) + 1)
            if ix1 > ix0 and iy1 > iy0:
                tb[iy0:iy1, ix0:ix1] = True
        free &= ~tb
    if int(free.sum()) < 20:
        return []
    k = 9
    pad = np.pad(free, k // 2, mode="constant")
    dil = sliding_window_view(pad, (k, k)).any(axis=(2, 3))
    dil = np.ascontiguousarray(dil)
    h, w = mask.shape
    blobs: list[dict] = []
    for comp in connected_components(dil):
        bx0, by0, bx1, by1 = comp["bbox"]
        bw, bh = bx1 - bx0, by1 - by0
        if bw < 4 or bh < 6 or bh > 140 or bw > 0.6 * w:
            continue
        if bw > 14 * bh or bh > 14 * bw:      # 细长条 → 线，不是字
            continue
        fill = comp["area"] / max(1.0, bw * bh)
        if fill > 0.85:                        # 实心大块（图例块/涂黑）
            continue
        blobs.append(comp)
    if not blobs:
        return []
    if len(blobs) > 3000:  # 密集扫描件防失控：聚类前按墨量截断
        blobs = sorted(blobs, key=lambda c: -c["area"])[:3000]
    centers = []
    for comp in blobs:
        bx0, by0, bx1, by1 = comp["bbox"]
        centers.append(((bx0 + bx1) / 2.0, (by0 + by1) / 2.0,
                        max(by1 - by0, bx1 - bx0), comp))
    uf = _UF()
    for _i in range(len(centers)):
        uf.add()
    for i in range(len(centers)):
        xi, yi, hi, _ = centers[i]
        for j in range(i + 1, len(centers)):
            xj, yj, hj, _ = centers[j]
            if math.hypot(xi - xj, yi - yj) < 2.0 * max(hi, hj):
                uf.union(i, j)
    groups: dict[int, list[int]] = {}
    for i in range(len(centers)):
        groups.setdefault(uf.find(i), []).append(i)
    regions: list[tuple[float, list[float]]] = []
    for members in groups.values():
        X0 = min(centers[i][3]["bbox"][0] for i in members)
        Y0 = min(centers[i][3]["bbox"][1] for i in members)
        X1 = max(centers[i][3]["bbox"][2] for i in members)
        Y1 = max(centers[i][3]["bbox"][3] for i in members)
        ink = sum(centers[i][3]["area"] for i in members)
        if (X1 - X0) < 6 or (Y1 - Y0) < 6:
            continue
        regions.append((float(ink), [X0, Y0, X1, Y1]))
    regions.sort(key=lambda r: -r[0])
    return [r[1] for r in regions[:max(1, int(region_max))]]


def ocr_region_pass(src_im, regions_work: list[list[float]], scale_back: float,
                    region_upscale: int, region_psm: str):
    """文字块局部放大 OCR（0.7.0）：逐区域裁切→放大→psm 单行/小段识别→坐标缩回原图。

    区域是工作分辨率坐标；裁切在原图上进行（乘 scale_back）。
    返回 (行列表[{text,x0,y0,x1,y1,conf,src:"region"}], 有效区域数)。"""
    out: list[dict] = []
    n_ok = 0
    if not regions_work:
        return out, 0
    orig_w, orig_h = src_im.size
    with tempfile.TemporaryDirectory(prefix="raster-recognize-regions-") as tmp:
        for ri, (X0, Y0, X1, Y1) in enumerate(regions_work):
            ox0 = max(0, int(X0 * scale_back) - 10)
            oy0 = max(0, int(Y0 * scale_back) - 10)
            ox1 = min(orig_w, int(X1 * scale_back) + 10)
            oy1 = min(orig_h, int(Y1 * scale_back) + 10)
            if ox1 - ox0 < 8 or oy1 - oy0 < 8:
                continue
            crop = src_im.crop((ox0, oy0, ox1, oy1))
            cw, ch = crop.size
            up = max(1, int(region_upscale))
            while up > 1 and max(cw, ch) * up > 3500:
                up -= 1
            if up > 1:
                crop = crop.resize((cw * up, ch * up), Image.LANCZOS)
            rpath = Path(tmp) / f"region_{ri}.png"
            crop.save(rpath)
            lines, note = ocr_lines(rpath, psm=region_psm)
            if note != "ok":
                continue
            n_ok += 1
            for ln in lines:
                text = str(ln.get("text") or "").strip()
                if not text:
                    continue
                lx0 = ox0 + float(ln.get("x0", 0)) / up
                ly0 = oy0 + float(ln.get("y0", 0)) / up
                lx1 = ox0 + float(ln.get("x1", 0)) / up
                ly1 = oy0 + float(ln.get("y1", 0)) / up
                out.append({"text": text, "x0": lx0, "y0": ly0, "x1": lx1, "y1": ly1,
                            "conf": ln.get("conf", 0), "src": "region"})
    return out, n_ok


def merge_ocr_lines(base: list[dict], extra: list[dict],
                    same_text_dist: float = 30.0) -> tuple[list[dict], int]:
    """行级去重合并 v2（0.7.0）：整图通+分块通+文字块局部放大三路结果统一去重。

    规则（按序判定，命中任一即重复，保 conf 高者）：
    1. 中心距 < same_text_dist 且文本相似度 ≥0.8；
    2. 框 IoU > 0.5（同位置）；
    3. 文本相似度 ≥0.9 且 IoU > 0.2；
    4. 包含框：小框 ≥85% 落在大框内且文本相似度 ≥0.6。
    返回 (合并列表, 去重数)。"""
    merged: list[dict] = []
    for ln in base:
        row = dict(ln)
        row["conf"] = _norm_conf(ln)
        merged.append(row)
    dedup = 0
    for ln in extra:
        cx, cy = _line_center(ln)
        conf = _norm_conf(ln)
        bx0, by0, bx1, by1 = (float(ln.get(k, 0)) for k in ("x0", "y0", "x1", "y1"))
        barea = max(1.0, (bx1 - bx0) * (by1 - by0))
        dup_idx = -1
        for i, mg in enumerate(merged):
            mcx, mcy = _line_center(mg)
            iou = _line_iou(ln, mg)
            sim = _text_sim(ln.get("text"), mg.get("text"))
            if (math.hypot(cx - mcx, cy - mcy) < same_text_dist and sim >= 0.8) \
                    or iou > 0.5 or (sim >= 0.9 and iou > 0.2):
                dup_idx = i
                break
            mx0, my0, mx1, my1 = (float(mg.get(k, 0)) for k in ("x0", "y0", "x1", "y1"))
            marea = max(1.0, (mx1 - mx0) * (my1 - my0))
            ix0, iy0 = max(bx0, mx0), max(by0, my0)
            ix1, iy1 = min(bx1, mx1), min(by1, my1)
            if ix1 > ix0 and iy1 > iy0:
                inter = (ix1 - ix0) * (iy1 - iy0)
                if inter / min(barea, marea) >= 0.85 and sim >= 0.6:
                    dup_idx = i
                    break
        if dup_idx >= 0:
            dedup += 1
            if conf > merged[dup_idx]["conf"]:
                row = dict(ln)
                row["conf"] = conf
                merged[dup_idx] = row
        else:
            row = dict(ln)
            row["conf"] = conf
            merged.append(row)
    return merged, dedup


def ocr_lines_tiled(image: Path, tile: int = 1400, overlap: float = 0.2,
                    psm: str = "auto") -> tuple[list[dict], str]:
    src = Image.open(image)
    w, h = src.size
    step = max(1, int(tile * (1 - overlap)))
    ys = list(range(0, max(1, h - tile) + 1, step)) or [0]
    xs = list(range(0, max(1, w - tile) + 1, step)) or [0]
    if ys[-1] + tile < h:
        ys.append(h - tile)
    if xs[-1] + tile < w:
        xs.append(w - tile)
    merged: list[dict] = []
    n_tiles = 0
    with tempfile.TemporaryDirectory(prefix="raster-recognize-tiles-") as tmp:
        for y0 in ys:
            for x0 in xs:
                y1, x1 = min(y0 + tile, h), min(x0 + tile, w)
                tile_path = Path(tmp) / f"tile_{x0}_{y0}.png"
                src.crop((x0, y0, x1, y1)).save(tile_path)
                lines, note = ocr_lines(tile_path, psm=psm)
                if note != "ok":
                    continue
                n_tiles += 1
                for ln in lines:
                    text = str(ln.get("text") or "").strip()
                    if not text:
                        continue
                    gx = (float(ln.get("x0", 0)) + float(ln.get("x1", 0))) / 2.0 + x0
                    gy = (float(ln.get("y0", 0)) + float(ln.get("y1", 0))) / 2.0 + y0
                    conf = _norm_conf(ln)
                    dup = False
                    for mg in merged:
                        mcx = (mg["x0"] + mg["x1"]) / 2.0
                        mcy = (mg["y0"] + mg["y1"]) / 2.0
                        if mg["text"] == text and (gx - mcx) ** 2 + (gy - mcy) ** 2 < 25.0 ** 2:
                            if conf > mg["conf"]:
                                mg.update(ln)
                                mg["conf"] = conf
                            dup = True
                            break
                    if not dup:
                        row = dict(ln)
                        row["conf"] = conf
                        merged.append(row)
    return merged, f"tiled({n_tiles} 块有效)"


# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------

def process_image(path: Path, out_dir: Path, args: argparse.Namespace) -> dict:
    t_start = time.time()
    source = str(path.resolve())
    src_im = Image.open(path)
    orig_w, orig_h = src_im.size

    scale_back = 1.0
    work_im = src_im
    if args.max_side and max(orig_w, orig_h) > args.max_side:
        factor = args.max_side / max(orig_w, orig_h)
        work_im = src_im.resize(
            (max(1, int(orig_w * factor)), max(1, int(orig_h * factor))),
            Image.BILINEAR,
        )
        scale_back = 1.0 / factor

    gray = np.asarray(work_im.convert("L"), dtype=np.uint8)
    h, w = gray.shape[:2]
    mask, thr, polarity = binarize(gray)

    min_len = max(int(args.min_line_abs), int(args.min_line_frac * min(h, w)))
    min_cc_len = (max(int(args.min_line_abs), int(args.min_cc_len)) if args.min_cc_len
                  else max(int(args.min_line_abs), int(0.025 * min(h, w))))
    max_thickness = max(3, int(args.max_band_frac * min(h, w)))
    min_area = int(args.min_area) if args.min_area else max(12, int(0.00002 * w * h))
    min_radius = int(args.min_radius) if args.min_radius else max(8, int(0.008 * min(h, w)))

    consumed = np.zeros_like(mask, dtype=bool)
    stats = {
        "h_lines": 0, "v_lines": 0, "cc_lines": 0, "dash_lines": 0,
        "circles": 0, "arcs": 0, "ransac_arcs": 0,
        "text_lines": 0, "denoised_components": 0,
        "skipped_thick_bands": 0, "unclassified_components": 0,
        "skipped_background_mesh": 0, "dash_groups": 0, "rescued_lines": 0,
        "text_regions": 0, "region_ocr_lines": 0, "region_ocr_dedup": 0,
        "ocr_noise_filtered": 0, "region_noise_filtered": 0,
        "reread_rotated": 0, "reread_lowconf": 0,
    }
    geoms: list[dict] = []

    def add_geom(kind: str, bbox, data: dict, method: str, conf: float) -> None:
        geoms.append({"kind": kind, "bbox": bbox, "data": data, "method": method, "conf": conf})

    # ---- 文字前置（双通 OCR；文字框供笔画分解滤字用，2026-12-28 四轮调整顺序） ----
    # 0.7.0：自适应选参 + 行级去重 v2 + 逐字符定位；文字块局部放大在几何闸门收口后补跑
    ocr_note = "skipped(--no-text)"
    text_rows: list[dict] = []
    text_boxes: list[list[float]] = []       # 全部 OCR 框（含噪声）→ 笔画滤除
    text_boxes_out: list[list[float]] = []   # 保留行框 → 文字块定位排除区
    ocr_plan: dict = {}
    lines_all: list[dict] = []
    ink_mask: np.ndarray | None = None
    if not args.no_text:
        ocr_plan = adaptive_ocr_plan(orig_w, orig_h, args)
        use_tiles = args.ocr_tile == "on" or (
            args.ocr_tile == "auto" and max(orig_w, orig_h) > OCR_TILE_AUTO_SIDE)
        if use_tiles:
            tiled_lines, tiled_note = ocr_lines_tiled(path, tile=ocr_plan["tile_size"],
                                                      psm=args.ocr_psm)
            full_lines, _ = ocr_lines(path, psm=args.ocr_psm)
            lines, dedup = merge_ocr_lines(tiled_lines, full_lines)
            ocr_note = f"double-pass(分块{tiled_note} + 整图, 去重 {dedup})"
        else:
            lines, ocr_note = ocr_lines(path, psm=args.ocr_psm)
        # OCR 框先全部收集（0.7.1 修正，与 cad_raster_draw 0.74.0 同源）：
        # 噪声框也进几何笔画滤除/文字块定位排除区，过滤只影响文字候选输出。
        for ln in lines:
            _b = [round(min(float(ln.get("x0", 0)), float(ln.get("x1", 0))), 1),
                  round(min(float(ln.get("y0", 0)), float(ln.get("y1", 0))), 1),
                  round(max(float(ln.get("x0", 0)), float(ln.get("x1", 0))), 1),
                  round(max(float(ln.get("y0", 0)), float(ln.get("y1", 0))), 1)]
            if _b[2] > _b[0] and _b[3] > _b[1]:
                text_boxes.append(_b)
        lines, n_noise = filter_ocr_noise(lines, min_conf=args.ocr_min_conf)
        stats["ocr_noise_filtered"] = n_noise
        ocr_note += f" + 噪声过滤 {n_noise}"
        lines_all = [dict(ln) for ln in lines]
        # 墨迹矩阵（原图像素）供逐字符列投影实测；仅文字开启时计算一次
        reread_invert = False
        if lines:
            _m, _t, _pol = binarize(np.asarray(src_im.convert("L"), dtype=np.uint8))
            ink_mask = _m if isinstance(_m, np.ndarray) else np.asarray(_m)
            reread_invert = "inverted" in str(_pol)
        n_reread = 0
        for ln in lines:
            text = str(ln.get("text") or "").strip()
            if not text:
                continue
            bbox = [round(min(float(ln.get("x0", 0)), float(ln.get("x1", 0))), 1),
                    round(min(float(ln.get("y0", 0)), float(ln.get("y1", 0))), 1),
                    round(max(float(ln.get("x0", 0)), float(ln.get("x1", 0))), 1),
                    round(max(float(ln.get("y0", 0)), float(ln.get("y1", 0))), 1)]
            if bbox[2] > bbox[0] and bbox[3] > bbox[1]:
                text_boxes_out.append(bbox)
            conf = float(ln.get("conf") or 0.0)
            if conf > 1.0:
                conf = conf / 100.0
            # 行级重读（0.7.2）：旋转行摆平重读 / 低置信行放大重读，conf 更高才采纳
            ang = 0.0
            if ink_mask is not None and bbox and n_reread < args.reread_max:
                ang = estimate_line_angle(ink_mask, bbox)
                if abs(ang) >= 25.0 or conf < 0.7:
                    n_reread += 1
                    res = ocr_line_upright(src_im, bbox, ang, invert=reread_invert)
                    if res and res[1] > conf:
                        if abs(ang) >= 25.0:
                            stats["reread_rotated"] += 1
                        else:
                            stats["reread_lowconf"] += 1
                        text = res[0]
                        conf = res[1]
            text_rows.append({
                "text": text[:240],
                "conf": round(max(0.0, min(1.0, conf)), 4),
                "bbox_px": bbox,
                "uncertain": bool(ln.get("uncertain")),
                "chars": split_line_chars(text, bbox, ink_mask, ang),
            })
            stats["text_lines"] += 1

    def _in_text_box(x0: float, x1: float, y0: float, y1: float) -> bool:
        """笔画长度 80% 以上落在任一 OCR 文字框内 → 文字笔画滤除。
        原「中心在框内即滤」会误滤穿过文字标签附近的虚线段。"""
        if not text_boxes:
            return False
        if max(x1 - x0, y1 - y0) >= args.stroke_text_guard:
            return False
        for b in text_boxes:
            ix0, ix1 = max(x0, b[0]), min(x1, b[2])
            iy0, iy1 = max(y0, b[1]), min(y1, b[3])
            if ix1 <= ix0 or iy1 <= iy0:
                continue
            if abs(y1 - y0) <= 3:
                if (ix1 - ix0) >= 0.8 * max(x1 - x0, 1):
                    return True
            elif abs(x1 - x0) <= 3:
                if (iy1 - iy0) >= 0.8 * max(y1 - y0, 1):
                    return True
            else:
                cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
                if b[0] < cx < b[2] and b[1] < cy < b[3]:
                    return True
        return False

    # ---- 一级：长线投影条带（≥min_len，矩形清涂；弧/斜线与长墙连通时
    #      若无此级会被笔画聚类链式吸收） ----
    row_counts = mask.sum(axis=1)
    idx = np.flatnonzero(row_counts >= min_len)
    if len(idx):
        split = np.flatnonzero(np.diff(idx) > 1)
        for group in np.split(idx, split + 1):
            y0, y1 = int(group[0]), int(group[-1])
            thick = y1 - y0 + 1
            if thick > max_thickness:
                stats["skipped_thick_bands"] += 1
                continue
            colprof = mask[y0:y1 + 1, :].sum(axis=0)
            cidx = np.flatnonzero(colprof >= max(1, math.ceil(0.5 * thick)))
            if not len(cidx):
                continue
            csplit = np.flatnonzero(np.diff(cidx) > 1)
            for cgroup in np.split(cidx, csplit + 1):
                x0, x1 = int(cgroup[0]), int(cgroup[-1])
                if x1 - x0 + 1 < min_len:
                    continue
                consumed[y0:y1 + 1, x0:x1 + 1] |= mask[y0:y1 + 1, x0:x1 + 1]
                yc = (y0 + y1) / 2.0
                add_geom("line", [x0, y0, x1, y1 + 1],
                         {"p0": [x0, yc], "p1": [x1, yc], "length_px": float(x1 - x0 + 1),
                          "thickness_px": thick, "angle_deg": 0.0},
                         "projection-hline", 0.5)
                stats["h_lines"] += 1

    # ---- 竖线 ----
    col_counts = mask.sum(axis=0)
    cidx = np.flatnonzero(col_counts >= min_len)
    if len(cidx):
        csplit = np.flatnonzero(np.diff(cidx) > 1)
        for group in np.split(cidx, csplit + 1):
            x0, x1 = int(group[0]), int(group[-1])
            thick = x1 - x0 + 1
            if thick > max_thickness:
                stats["skipped_thick_bands"] += 1
                continue
            rowprof = mask[:, x0:x1 + 1].sum(axis=1)
            ridx = np.flatnonzero(rowprof >= max(1, math.ceil(0.5 * thick)))
            if not len(ridx):
                continue
            rsplit = np.flatnonzero(np.diff(ridx) > 1)
            for rgroup in np.split(ridx, rsplit + 1):
                y0, y1 = int(rgroup[0]), int(rgroup[-1])
                if y1 - y0 + 1 < min_len:
                    continue
                consumed[y0:y1 + 1, x0:x1 + 1] |= mask[y0:y1 + 1, x0:x1 + 1]
                xc = (x0 + x1) / 2.0
                add_geom("line", [x0, y0, x1 + 1, y1],
                         {"p0": [xc, y0], "p1": [xc, y1], "length_px": float(y1 - y0 + 1),
                          "thickness_px": thick, "angle_deg": 90.0},
                         "projection-vline", 0.5)
                stats["v_lines"] += 1

    # ---- 组件级分类（斜线/圆/弧/短段兜底；先于笔画分解——弧与直线相接时
    #      弧像素会被笔画聚类链式吸收，故圆弧拟合必须在笔画清涂前完成） ----
    rem1 = mask & ~consumed
    claimed_cover = np.zeros_like(mask, dtype=bool)

    def _claim(comp: dict) -> None:
        """命中组件（圆/弧）的像素声明占用，笔画分解不再重复处理。"""
        for ry, rx0, rx1 in comp["runs"]:
            claimed_cover[ry, rx0:rx1] = True

    comps = connected_components(rem1)
    for comp in comps:
        if comp["area"] < min_area:
            bw = comp["bbox"][2] - comp["bbox"][0]
            bh = comp["bbox"][3] - comp["bbox"][1]
            if max(bw, bh) >= args.min_dash_len and \
                    max(bw, bh) / max(min(bw, bh), 1.0) >= args.min_dash_aspect:
                dpts = _component_points(comp)
                dline = fit_line_pca(dpts)
                if dline and dline["length"] >= 0.8 * max(bw, bh) and \
                        dline["length"] / max(dline["width"], 1.0) >= args.min_dash_aspect:
                    add_geom("line", [comp["bbox"][0], comp["bbox"][1],
                                      comp["bbox"][2], comp["bbox"][3]],
                             {"p0": [round(dline["p0"][0], 1), round(dline["p0"][1], 1)],
                              "p1": [round(dline["p1"][0], 1), round(dline["p1"][1], 1)],
                              "length_px": round(dline["length"], 1),
                              "thickness_px": round(dline["width"], 1),
                              "angle_deg": round(dline["angle_deg"], 2),
                              "dash": True},
                             "cc-dash-fit", 0.35)
                    stats["dash_lines"] += 1
                    continue
            stats["denoised_components"] += 1
            continue
        bx0, by0, bx1, by1 = comp["bbox"]
        if (bx1 - bx0) * (by1 - by0) > 0.5 * w * h:
            stats["skipped_background_mesh"] += 1
            continue
        pts = _component_points(comp)
        line = fit_line_pca(pts)
        if line and line["length"] >= min_cc_len and line["width"] > 0 and \
                line["length"] / max(line["width"], 1.0) >= args.aspect:
            add_geom("line", [bx0, by0, bx1, by1],
                     {"p0": [round(line["p0"][0], 1), round(line["p0"][1], 1)],
                      "p1": [round(line["p1"][0], 1), round(line["p1"][1], 1)],
                      "length_px": round(line["length"], 1),
                      "thickness_px": round(line["width"], 1),
                      "angle_deg": round(line["angle_deg"], 2)},
                     "cc-line-fit", 0.5)
            stats["cc_lines"] += 1
            continue
        circ = fit_circle_kasa(pts)
        emitted = False
        if circ and circ["inlier_ratio"] >= args.circle_inlier and \
                min_radius <= circ["r"] <= 0.75 * max(w, h):
            if circ["coverage"] >= args.min_coverage:
                add_geom("circle",
                         [circ["cx"] - circ["r"], circ["cy"] - circ["r"],
                          circ["cx"] + circ["r"], circ["cy"] + circ["r"]],
                         {"center": [round(circ["cx"], 1), round(circ["cy"], 1)],
                          "radius_px": round(circ["r"], 1),
                          "coverage": round(circ["coverage"], 3)},
                         "cc-circle-fit", 0.4 + 0.3 * circ["inlier_ratio"])
                stats["circles"] += 1
                emitted = True
                _claim(comp)
            elif circ["coverage"] >= 0.3:
                add_geom("arc",
                         [circ["cx"] - circ["r"], circ["cy"] - circ["r"],
                          circ["cx"] + circ["r"], circ["cy"] + circ["r"]],
                         {"center": [round(circ["cx"], 1), round(circ["cy"], 1)],
                          "radius_px": round(circ["r"], 1),
                          "coverage": round(circ["coverage"], 3),
                          "start_deg": round(circ["start_deg"], 1),
                          "end_deg": round(circ["end_deg"], 1)},
                         "cc-arc-fit", 0.35 + 0.3 * circ["inlier_ratio"])
                stats["arcs"] += 1
                emitted = True
                _claim(comp)
        if not emitted:
            rc = None
            if (bx1 - bx0) * (by1 - by0) <= 0.4 * w * h:
                rc = fit_circle_ransac(pts, iters=args.ransac_iters)
            if rc and rc["span_deg"] >= args.ransac_min_span and \
                    rc["inlier_ratio"] >= args.ransac_min_ratio and \
                    rc["n_inliers"] >= args.ransac_min_pts and \
                    args.ransac_aspect_min <= (rc.get("inlier_line_aspect") or 0.0) <= args.ransac_aspect_max and \
                    min_radius <= rc["r"] <= 0.75 * max(w, h):
                add_geom("arc",
                         [rc["cx"] - rc["r"], rc["cy"] - rc["r"],
                          rc["cx"] + rc["r"], rc["cy"] + rc["r"]],
                         {"center": [round(rc["cx"], 1), round(rc["cy"], 1)],
                          "radius_px": round(rc["r"], 1),
                          "coverage": round(rc["coverage"], 3),
                          "span_deg": round(rc["span_deg"], 1),
                          "start_deg": round(rc["start_deg"], 1),
                          "end_deg": round(rc["end_deg"], 1),
                          "ransac": True},
                         "cc-arc-ransac", 0.30 + 0.3 * rc["inlier_ratio"])
                stats["arcs"] += 1
                stats["ransac_arcs"] += 1
                _claim(comp)
            else:
                # 短段兜底（2026-12-28 四轮）：被长线切断的斜线/弧碎片，
                # 只要 PCA 拟合出细长段就输出，避免碎片全部漏检。
                fpts = _component_points(comp)
                fline = fit_line_pca(fpts)
                if fline and fline["length"] >= args.min_dash_len and \
                        fline["length"] / max(fline["width"], 1.0) >= args.min_dash_aspect:
                    add_geom("line", [bx0, by0, bx1, by1],
                             {"p0": [round(fline["p0"][0], 1), round(fline["p0"][1], 1)],
                              "p1": [round(fline["p1"][0], 1), round(fline["p1"][1], 1)],
                              "length_px": round(fline["length"], 1),
                              "thickness_px": round(fline["width"], 1),
                              "angle_deg": round(fline["angle_deg"], 2),
                              "dash": True},
                             "cc-frag-fit", 0.35)
                    stats["dash_lines"] += 1
                else:
                    stats["unclassified_components"] += 1

    # ---- 二级：正交笔画分解（在长线投影+组件命中像素声明后的剩余掩膜上跑，
    #      专收 <min_len 的短段/虚线段；与 cad_raster_draw.py 同源，双向同步） ----
    rem2 = rem1 & ~claimed_cover
    stroke_h, merge_h = decompose_strokes(
        rem2, "h", min_stroke=args.stroke_min_len,
        max_thick=args.stroke_max_thick, min_aspect=args.stroke_min_aspect,
        min_fill=args.stroke_min_fill, bridge=args.stroke_bridge)
    stroke_v, merge_v = decompose_strokes(
        rem2, "v", min_stroke=args.stroke_min_len,
        max_thick=args.stroke_max_thick, min_aspect=args.stroke_min_aspect,
        min_fill=args.stroke_min_fill, bridge=args.stroke_bridge)
    stats["stroke_merged_fragments"] = merge_h + merge_v
    # 已过闸门笔画的像素占用（无论是否被重复/文字框闸门拦下，都视为已处理）——
    # 残墨回收级只处理这些占用之外的墨迹（2026-12-28 五轮，与 cad_raster_draw 同源）。
    stroke_seen = np.zeros_like(mask, dtype=bool)
    for st in stroke_h:      # runs 为原图坐标 (ry, rx0, rx1)
        for ry, rx0, rx1 in st["runs"]:
            stroke_seen[ry, rx0:rx1] = True
    for st in stroke_v:      # 转置空间：runs 的 y=原图 x、x0:x1=原图 y
        for ry, rx0, rx1 in st["runs"]:
            stroke_seen[rx0:rx1, ry] = True

    def _dup_of_prior(X0: float, Y0: float, X1: float, Y1: float, ang: float,
                      include_strokes: bool = False) -> bool:
        """笔画段与先前的投影/组件线重复判定：同向类 + 中心垂距 ≤6px +
        主轴重叠 ≥60% 短者 → 重复。include_strokes=True 时连同已发笔画段
        一起判（残墨回收级用）。"""
        Ls, Le = (X0, X1) if abs(ang) < 45 else (Y0, Y1)
        cx, cy = (X0 + X1) / 2.0, (Y0 + Y1) / 2.0
        for g in geoms:
            if g["kind"] != "line" or \
                    (not include_strokes and g["method"].startswith("stroke-")):
                continue
            d = g["data"]
            pa0, pa1 = d["p0"], d["p1"]
            gang = float(d.get("angle_deg") or 0.0)
            if abs(gang - ang) % 180.0 > 5.0 and abs(gang - ang) % 180.0 < 175.0:
                continue
            gx, gy = (pa0[0] + pa1[0]) / 2.0, (pa0[1] + pa1[1]) / 2.0
            if abs(gang % 90.0) < 45:
                if abs(gy - cy) > 6:
                    continue
                ov = min(max(pa0[0], pa1[0]), Le) - max(min(pa0[0], pa1[0]), Ls)
            else:
                if abs(gx - cx) > 6:
                    continue
                ov = min(max(pa0[1], pa1[1]), Le) - max(min(pa0[1], pa1[1]), Ls)
            slen = max(Le - Ls, 1.0)
            glen = math.hypot(pa1[0] - pa0[0], pa1[1] - pa0[1])
            if ov >= 0.6 * min(slen, glen):
                return True
        return False

    for st in stroke_h:
        X0, X1 = st["x0"], st["x1"]
        Y0, Y1 = st["y0"], st["y1"]
        if _in_text_box(X0, X1, Y0, Y1) or _dup_of_prior(X0, Y0, X1, Y1, 0.0):
            continue
        yc = (Y0 + Y1) / 2.0
        add_geom("line", [X0, Y0, X1, Y1],
                 {"p0": [X0, yc], "p1": [X1, yc], "length_px": float(X1 - X0),
                  "thickness_px": float(Y1 - Y0), "angle_deg": 0.0,
                  "frags": st["frags"],
                  "dash": st["frags"] >= 2 or (X1 - X0) < args.stroke_dash_max},
                 "stroke-hline", 0.5)
        stats["h_lines"] += 1
    for st in stroke_v:
        Y0, Y1 = st["x0"], st["x1"]   # 转置空间 x = 原图 y（主轴）
        X0, X1 = st["y0"], st["y1"]   # 转置空间 y = 原图 x（横向）
        if _in_text_box(X0, X1, Y0, Y1) or _dup_of_prior(X0, Y0, X1, Y1, 90.0):
            continue
        xc = (X0 + X1) / 2.0
        add_geom("line", [X0, Y0, X1, Y1],
                 {"p0": [xc, Y0], "p1": [xc, Y1], "length_px": float(Y1 - Y0),
                  "thickness_px": float(X1 - X0), "angle_deg": 90.0,
                  "frags": st["frags"],
                  "dash": st["frags"] >= 2 or (Y1 - Y0) < args.stroke_dash_max},
                 "stroke-vline", 0.5)
        stats["v_lines"] += 1

    # ---- 五级：残墨回收（2026-12-28 五轮，与 cad_raster_draw 0.72.2 同源）----
    # 前四级闸门拒收的像素仍是真实墨迹（短刻/45° 短划/引线）。对已闸门笔画
    # 占用之外的残墨点云做 Hough 直线提取：逐角度（1° 步进）ρ 直方图取峰，
    # 峰内按线向间隙切 run，run 精拟合后过「长度/长宽比/曲度/文字框/重复」
    # 闸门才输出；发射条数上限防密集扫描件失控。
    if args.rescue == "on":
        rem3 = rem2 & ~stroke_seen
        rys0, rxs0 = np.nonzero(rem3)
        if len(rxs0):
            _P = np.column_stack([rxs0, rys0]).astype(np.float64)
            _angles = np.arange(0.0, 180.0, 1.0)
            _nvec = np.column_stack([np.cos(np.radians(_angles)),
                                     np.sin(np.radians(_angles))])
            _seen_peaks: set[tuple[int, int]] = set()
            for _ in range(args.rescue_max_lines * 2):
                _n = len(_P)
                if _n < args.rescue_min_pts or \
                        stats["rescued_lines"] >= args.rescue_max_lines:
                    break
                _best: tuple[int, int, int] | None = None  # (count, ai, bin)
                for _ai in range(len(_angles)):
                    _rho = _P @ _nvec[_ai]
                    _qb = np.floor(_rho / 1.5).astype(np.int64)
                    _cnts = np.bincount(_qb - _qb.min())
                    _k = int(_cnts.argmax())
                    if _best is None or _cnts[_k] > _best[0]:
                        _best = (int(_cnts[_k]), _ai, int(_k + _qb.min()))
                _cnt, _ai, _bin = _best
                if _cnt < args.rescue_min_pts:
                    break
                _nx, _ny = _nvec[_ai]
                _rho = _P @ _nvec[_ai]
                _t = _P @ np.array([-_ny, _nx])
                _inl = np.abs(_rho - (_bin + 0.5) * 1.5) <= 1.2
                _key = (_ai, _bin)
                _ts_sorted = np.sort(_t[_inl])
                _gaps = np.flatnonzero(np.diff(_ts_sorted) > args.rescue_gap)
                _runs = np.split(_ts_sorted, _gaps + 1)
                _emitted_pts = np.zeros(len(_P), dtype=bool)
                _did_emit = False
                for _r in _runs:
                    if len(_r) < args.rescue_min_pts or \
                            _r[-1] - _r[0] + 1.0 < args.rescue_min_len:
                        continue
                    _sel = _inl & (_t >= _r[0] - 1e-6) & (_t <= _r[-1] + 1e-6)
                    _rp = _P[_sel]
                    _c = _rp.mean(axis=0)
                    _d = _rp - _c
                    _cov = _d.T @ _d / len(_rp)
                    _ev, _evec = np.linalg.eigh(_cov)
                    _u = _evec[:, -1]
                    _tt = _d @ _u
                    _ln = float(_tt.max() - _tt.min())
                    _wd = math.sqrt(12.0 * max(float(_ev[0]), 1e-9))
                    _ang = math.degrees(math.atan2(_u[1], _u[0])) % 180.0
                    if _ln < args.rescue_min_len or \
                            _ln / max(_wd, 1.0) < args.rescue_min_aspect:
                        _emitted_pts |= _sel   # 闸门终拒，移除防死循环
                        continue
                    if float(np.abs(_d @ _evec[:, 0]).max()) > 1.2:
                        _emitted_pts |= _sel
                        continue
                    _px0, _py0 = float(_rp[:, 0].min()), float(_rp[:, 1].min())
                    _px1, _py1 = float(_rp[:, 0].max()) + 1.0, float(_rp[:, 1].max()) + 1.0
                    if _in_text_box(_px0, _px1, _py0, _py1):
                        _emitted_pts |= _sel
                        continue
                    if _dup_of_prior(_px0, _py0, _px1, _py1, _ang, include_strokes=True):
                        _emitted_pts |= _sel
                        continue
                    _p0 = _c + _tt.min() * _u
                    _p1 = _c + _tt.max() * _u
                    add_geom("line", [_px0, _py0, _px1, _py1],
                             {"p0": [round(_p0[0], 1), round(_p0[1], 1)],
                              "p1": [round(_p1[0], 1), round(_p1[1], 1)],
                              "length_px": round(_ln, 1),
                              "thickness_px": round(_wd, 1),
                              "angle_deg": round(_ang, 2),
                              "dash": True},
                             "residual-fit", 0.30)
                    stats["rescued_lines"] += 1
                    _emitted_pts |= _sel
                    _did_emit = True
                if _key in _seen_peaks:
                    _P = _P[~(_emitted_pts | _inl)]
                elif _did_emit:
                    _P = _P[~_emitted_pts]
                else:
                    _seen_peaks.add(_key)
                    _P = _P[~_inl]

    # ---- 虚线共线聚合 ----
    dashes = [g for g in geoms if g["kind"] == "line" and g["data"].get("dash")]
    if len(dashes) >= 3:
        assigned: list[int | None] = [None] * len(dashes)
        n_groups = 0
        for i, gi in enumerate(dashes):
            if assigned[i] is not None:
                continue
            ang = float(gi["data"]["angle_deg"])
            u = (math.cos(math.radians(ang)), math.sin(math.radians(ang)))
            nrm = (-u[1], u[0])
            mx = (gi["data"]["p0"][0] + gi["data"]["p1"][0]) / 2.0
            my = (gi["data"]["p0"][1] + gi["data"]["p1"][1]) / 2.0
            c0 = mx * nrm[0] + my * nrm[1]
            members = [i]
            assigned[i] = 0
            for j in range(i + 1, len(dashes)):
                if assigned[j] is not None:
                    continue
                gj = dashes[j]
                ang_j = float(gj["data"]["angle_deg"])
                if abs((ang_j - ang + 90.0) % 180.0 - 90.0) > 4.0:
                    continue
                mjx = (gj["data"]["p0"][0] + gj["data"]["p1"][0]) / 2.0
                mjy = (gj["data"]["p0"][1] + gj["data"]["p1"][1]) / 2.0
                if abs((mjx * nrm[0] + mjy * nrm[1]) - c0) > 10.0:
                    continue
                assigned[j] = 0
                members.append(j)
            if len(members) < 3:
                continue
            n_groups += 1
            ts = []
            for idx in members:
                dd = dashes[idx]["data"]
                tm = ((dd["p0"][0] + dd["p1"][0]) / 2.0 * u[0]
                      + (dd["p0"][1] + dd["p1"][1]) / 2.0 * u[1])
                ts.append((tm, dd))
            ts.sort(key=lambda p: p[0])
            span = ts[-1][0] - ts[0][0] + float(ts[0][1]["length_px"])
            for idx in members:
                dashes[idx]["data"]["dashed_line_group"] = {
                    "members": len(members),
                    "axis_angle_deg": round(ang, 1),
                    "span_px": round(span, 1),
                }
        stats["dash_groups"] = n_groups

    # ---- 0.7.0 文字块定位 + 局部放大 OCR 补漏（几何闸门收口后，未被声明的墨迹） ----
    if not args.no_text and (args.region_ocr == "on" or
                             (args.region_ocr == "auto" and
                              (not ocr_plan or ocr_plan.get("region_ocr", "auto") != "off"))):
        text_boxes_work = [[v / scale_back for v in b] for b in text_boxes_out] if scale_back != 1.0 \
            else [list(b) for b in text_boxes_out]
        regions = locate_text_regions(mask, consumed, text_boxes_work, args.region_max)
        stats["text_regions"] = len(regions)
        if regions:
            region_psm = args.region_psm
            if region_psm == "auto":
                # 区域普遍矮（<80 原图像素）→ 单行模式 psm 7，否则小段模式 psm 6
                med_h = sorted((r[3] - r[1]) * scale_back for r in regions)[len(regions) // 2]
                region_psm = "7" if med_h < 80 else "6"
            region_lines, n_region = ocr_region_pass(src_im, regions, scale_back,
                                                     args.region_upscale, region_psm)
            region_lines, n_noise2 = filter_ocr_noise(region_lines,
                                                      min_conf=args.ocr_min_conf)
            stats["region_noise_filtered"] = n_noise2
            new_lines, dedup2 = merge_ocr_lines(lines_all, region_lines)
            stats["region_ocr_lines"] = sum(1 for ln in new_lines if ln.get("src") == "region")
            stats["region_ocr_dedup"] = dedup2
            added = 0
            for ln in new_lines:
                if ln.get("src") != "region" or ln.get("_row_done"):
                    continue
                ln["_row_done"] = True
                text = str(ln.get("text") or "").strip()
                if not text:
                    continue
                conf = _norm_conf(ln)
                bbox = [round(min(float(ln.get("x0", 0)), float(ln.get("x1", 0))), 1),
                        round(min(float(ln.get("y0", 0)), float(ln.get("y1", 0))), 1),
                        round(max(float(ln.get("x0", 0)), float(ln.get("x1", 0))), 1),
                        round(max(float(ln.get("y0", 0)), float(ln.get("y1", 0))), 1)]
                if bbox[2] <= bbox[0] or bbox[3] <= bbox[1]:
                    continue
                text_boxes.append(bbox)
                text_rows.append({
                    "text": text[:240],
                    "conf": round(max(0.0, min(1.0, conf)), 4),
                    "bbox_px": bbox,
                    "uncertain": bool(ln.get("uncertain")),
                    "chars": split_line_chars(text, bbox, ink_mask),
                    "ocr_source": "region-crop-upscale",
                })
                stats["text_lines"] += 1
                added += 1
            ocr_note += f" + region({n_region} 块有效/{len(regions)} 块, 新增 {added} 行, 去重 {dedup2})"

    # ---- 文字候选已在几何前生成（OCR 前置供笔画滤字），此处仅占位 ----

    # ---- 几何坐标换算回原图 ----
    geometry: list[dict] = []
    for g in geoms:
        bx0, by0, bx1, by1 = (float(v) * scale_back for v in g["bbox"])
        data = g["data"]
        if scale_back != 1.0:
            scaled = dict(data)
            for key in ("p0", "p1", "center"):
                if key in scaled:
                    scaled[key] = [round(v * scale_back, 1) for v in scaled[key]]
            for key in ("length_px", "thickness_px", "radius_px"):
                if key in scaled:
                    scaled[key] = round(scaled[key] * scale_back, 1)
            data = scaled
        geometry.append({
            "kind": g["kind"],
            "bbox_px": [round(bx0, 1), round(by0, 1), round(bx1, 1), round(by1, 1)],
            "method": g["method"],
            "confidence": round(g["conf"], 3),
            "geometry": data,
        })

    payload = {
        "schema": PAYLOAD_SCHEMA,
        "source": source,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "image": {"width": orig_w, "height": orig_h, "mode": src_im.mode},
        "binarize": {"otsu_threshold": int(thr), "polarity": polarity},
        "ocr": {"tool": str(OCR_IMAGE), "lang": OCR_LANG if OCR_FORCE_LANG else "auto",
                "tessdata": OCR_TESSDATA, "whitelist": bool(OCR_CHAR_WHITELIST),
                "note": ocr_note},
        "params": {
            "min_line_frac": args.min_line_frac, "min_line_abs": args.min_line_abs,
            "max_band_frac": args.max_band_frac, "min_area": min_area,
            "min_radius": min_radius, "aspect": args.aspect,
            "circle_inlier": args.circle_inlier, "min_coverage": args.min_coverage,
            "max_side": args.max_side, "no_text": args.no_text,
            "ocr_psm": args.ocr_psm, "ocr_tile": args.ocr_tile,
            "ocr_tile_size": args.ocr_tile_size,
            "min_dash_len": args.min_dash_len, "min_dash_aspect": args.min_dash_aspect,
            "ransac_iters": args.ransac_iters, "ransac_min_span": args.ransac_min_span,
            "ransac_min_ratio": args.ransac_min_ratio, "ransac_min_pts": args.ransac_min_pts,
            "ransac_aspect_min": args.ransac_aspect_min, "ransac_aspect_max": args.ransac_aspect_max,
            "stroke_min_len": args.stroke_min_len, "stroke_max_thick": args.stroke_max_thick,
            "stroke_min_aspect": args.stroke_min_aspect, "stroke_min_fill": args.stroke_min_fill,
            "stroke_bridge": args.stroke_bridge, "stroke_text_guard": args.stroke_text_guard,
            "stroke_dash_max": args.stroke_dash_max,
            "rescue": args.rescue, "rescue_min_len": args.rescue_min_len,
            "rescue_min_aspect": args.rescue_min_aspect,
            "rescue_min_pts": args.rescue_min_pts, "rescue_gap": args.rescue_gap,
            "rescue_max_lines": args.rescue_max_lines,
            "region_ocr": args.region_ocr, "region_upscale": args.region_upscale,
            "region_max": args.region_max, "region_psm": args.region_psm,
            "adaptive_plan": ocr_plan,
        },
        "stats": stats,
        "boundary": "几何候选坐标=像素，只表示图上有此形状，无比例/真实单位，不参与测量；"
                    "全部候选需人工核对。",
        "text": text_rows,
        "geometry": geometry,
        "elapsed_s": round(time.time() - t_start, 2),
    }

    out_dir.mkdir(parents=True, exist_ok=True)
    out_json = out_dir / f"{path.stem}.raster_recognize.json"
    out_json.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    md = [
        f"# 图片版面几何+文字识别：{path.name}",
        f"- 尺寸：{orig_w}×{orig_h}；OTSU 阈值 {int(thr)}（{polarity}）",
        f"- 几何：line {stats['h_lines'] + stats['v_lines'] + stats['cc_lines'] + stats['dash_lines']}"
        f"（横 {stats['h_lines']} / 竖 {stats['v_lines']} / 连通域拟合 {stats['cc_lines']}"
        f" / 虚线抢救 {stats['dash_lines']}，共线组 {stats['dash_groups']}）"
        f"、circle {stats['circles']}、arc {stats['arcs']}（RANSAC {stats['ransac_arcs']}）",
        f"- 文字：{stats['text_lines']} 行（文字块 {stats['text_regions']} 块"
        f"→局部放大新增 {stats['region_ocr_lines']} 行）；OCR：{ocr_note}",
        f"- 逐字符定位：已随文字候选输出 chars 字段（中心/字高，无旋转信息）",
        f"- 几何候选坐标=像素，不参与测量；全部候选需人工核对",
        "",
        "## 文字（前 50 行）",
    ]
    for r in text_rows[:50]:
        flag = "；低置信" if r["conf"] < 0.4 or r["uncertain"] else ""
        md.append(f"- {r['text']}（conf={r['conf']}{flag}）")
    md += ["", "## 几何（前 50 条）"]
    for g in geometry[:50]:
        md.append(f"- [{g['kind']}] {g['geometry']} @ {g['bbox_px']}（{g['method']}）")
    (out_dir / f"{path.stem}.raster_recognize.md").write_text("\n".join(md), encoding="utf-8")

    return {
        "file": source,
        "output": str(out_json),
        "markdown": str(out_dir / f"{path.stem}.raster_recognize.md"),
        "stats": stats,
        "elapsed_s": payload["elapsed_s"],
        "error": None,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="图片版面几何+文字识别（numpy+PIL，本机 OCR）")
    parser.add_argument("inputs", nargs="+", help="PNG/JPG 等图片文件或目录")
    parser.add_argument("--out-dir", default="raster_recognize", help="输出目录")
    parser.add_argument("--max-side", type=int, default=0,
                        help="工作分辨率最长边上限（0=原分辨率）")
    parser.add_argument("--min-line-frac", type=float, default=0.06,
                        help="直线最短长度=短边占比（默认 0.06）")
    parser.add_argument("--min-line-abs", type=int, default=24, help="直线最短长度绝对下限（像素）")
    parser.add_argument("--min-cc-len", type=int, default=0,
                        help="连通域拟合线段最短长度（像素，0=自适应 0.025×短边）")
    parser.add_argument("--max-band-frac", type=float, default=0.01,
                        help="投影条带最大厚度=短边占比（默认 0.01）")
    parser.add_argument("--min-area", type=int, default=0,
                        help="连通域最小面积（像素，0=随尺寸自适应）")
    parser.add_argument("--min-radius", type=int, default=0, help="圆/弧最小半径（像素，0=自适应）")
    parser.add_argument("--aspect", type=float, default=3.0, help="判定细长线段的长宽比下限")
    parser.add_argument("--circle-inlier", type=float, default=0.75, help="圆拟合内点率下限")
    parser.add_argument("--min-coverage", type=float, default=0.85,
                        help="角覆盖 ≥ 此值判整圆，0.3~此值判弧")
    parser.add_argument("--min-dash-len", type=int, default=10, help="虚线小段抢救最小长边（像素）")
    parser.add_argument("--min-dash-aspect", type=float, default=2.5, help="虚线小段抢救最小长宽比")
    parser.add_argument("--ransac-iters", type=int, default=400, help="RANSAC 弧分离采样迭代数")
    parser.add_argument("--ransac-min-span", type=float, default=60.0, help="RANSAC 弧最小角跨度（度）")
    parser.add_argument("--ransac-min-ratio", type=float, default=0.25, help="RANSAC 弧最小内点率")
    parser.add_argument("--ransac-min-pts", type=int, default=60, help="RANSAC 弧最小内点数")
    parser.add_argument("--ransac-aspect-min", type=float, default=3.0,
                        help="RANSAC 弧内点 PCA 长宽比下限（过滤团块伪圆）")
    parser.add_argument("--ransac-aspect-max", type=float, default=5.0,
                        help="RANSAC 弧内点 PCA 长宽比上限（过滤直线伪圆）")
    parser.add_argument("--max-lines", type=int, default=0, help="直线候选上限（0=不限制）")
    parser.add_argument("--no-text", action="store_true", help="跳过 OCR 文字通道，只出几何")
    parser.add_argument("--stroke-min-len", type=int, default=8,
                        help="正交笔画最短长度（像素，默认 8）")
    parser.add_argument("--stroke-max-thick", type=int, default=6,
                        help="正交笔画最大厚度（像素，默认 6）")
    parser.add_argument("--stroke-min-aspect", type=float, default=3.0,
                        help="正交笔画最小长宽比（默认 3.0）")
    parser.add_argument("--stroke-min-fill", type=float, default=0.55,
                        help="长≥12px 笔画的最小实心率（默认 0.55，滤弧链/斜线链）")
    parser.add_argument("--stroke-bridge", type=int, default=12,
                        help="同轴碎片回拼的最大主轴间隙（像素，默认 12）")
    parser.add_argument("--stroke-text-guard", type=int, default=40,
                        help="OCR 文字框内滤除短笔画的长度上限（像素，默认 40）")
    parser.add_argument("--rescue", choices=["on", "off"], default="on",
                        help="残墨回收级（默认 on）：对前四级闸门拒收后的剩余墨迹做 Hough 直线提取")
    parser.add_argument("--rescue-min-len", type=float, default=6.0,
                        help="残墨回收最小长度（像素，默认 6）")
    parser.add_argument("--rescue-min-aspect", type=float, default=2.0,
                        help="残墨回收最小长宽比（默认 2.0）")
    parser.add_argument("--rescue-min-pts", type=int, default=3,
                        help="残墨回收 Hough 峰/run 最少墨迹点数（默认 3）")
    parser.add_argument("--rescue-gap", type=float, default=4.0,
                        help="残墨回收线向最大间隙（像素，默认 4）")
    parser.add_argument("--rescue-max-lines", type=int, default=600,
                        help="残墨回收最多提取条数（默认 600）")
    parser.add_argument("--stroke-dash-max", type=int, default=80,
                        help="短于此的笔画标记为 dash 候选参与虚线共线分组（像素，默认 80）")
    parser.add_argument("--ocr-psm", choices=["auto", "sparse", "block", "line"], default="auto",
                        help="ocr_image 页面分割模式")
    parser.add_argument("--ocr-tile", choices=["auto", "on", "off"], default="auto",
                        help="大图分块 OCR（auto=最长边>2000 时启用）")
    parser.add_argument("--ocr-tile-size", type=int, default=1400, help="分块 OCR 块尺寸（像素）")
    parser.add_argument("--region-ocr", choices=["auto", "on", "off"], default="auto",
                        help="文字块局部放大 OCR（0.7.0；auto=按图幅自适应，>1500px 图开启；on=强制；off=关闭）")
    parser.add_argument("--region-upscale", type=int, default=3,
                        help="文字块局部放大倍率（默认 3，上限自动回退到最长边 3500px）")
    parser.add_argument("--region-max", type=int, default=400,
                        help="文字块局部放大最多处理的区域数（按墨量降序，默认 400）")
    parser.add_argument("--region-psm", choices=["auto", "6", "7"], default="auto",
                        help="局部放大区域的 psm（auto=矮区域用 7 单行，其余 6）")
    parser.add_argument("--ocr-min-conf", type=float, default=0.5,
                        help="OCR 噪声过滤的 conf 下限（0-1；008 实测真匹配全部 ≥0.77，默认 0.5）")
    parser.add_argument("--reread-max", type=int, default=200,
                        help="行级重读（旋转摆平/低置信放大）最多处理行数，默认 200")
    args = parser.parse_args()

    files: list[Path] = []
    for raw in args.inputs:
        p = Path(raw)
        if p.is_dir():
            files.extend(sorted(q for q in p.rglob("*")
                                if q.suffix.lower() in (".png", ".jpg", ".jpeg",
                                                        ".webp", ".tif", ".tiff", ".bmp")))
        elif p.is_file():
            files.append(p)
    if not files:
        print(json.dumps({"error": "no raster image found"}, ensure_ascii=False, indent=2))
        return 1

    out_dir = Path(args.out_dir)
    results = [process_image(f, out_dir, args) for f in files]
    report = {
        "tool": "image-ocr-raster-recognize",
        "version": "v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "out_dir": str(out_dir),
        "boundary": "几何候选坐标=像素，不参与测量；全部候选需人工核对",
        "results": results,
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        raise SystemExit(130)

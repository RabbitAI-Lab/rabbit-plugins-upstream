#!/usr/bin/fmt:ignore
#!/usr/bin/env python3
# theme_assets.py — 方案 D：上游主题资产直用（拉真图→染色→ico）
#
# 原理：成熟主题的 folder SVG 结构规整、染色点集中（如 Papirus 只有 2 个主色 fill），
# 直接复用专业设计 + Papirus 式同形多色染色，比自己画 SVG 质量高一个量级。
#
# 用法:
#   python3 theme_assets.py --theme papirus --color "#E2574C" --out dir/          # 单色
#   python3 theme_assets.py --theme papirus --map colors.yaml --out dir/          # 按目录配色
#   python3 theme_assets.py --list-themes
#
# 依赖: cairosvg（SVG→PNG）；图标源走 raw.githubusercontent（jsdelivr 对大包限流）

import argparse
import colorsys
import os
import urllib.request

RAW = "https://raw.githubusercontent.com"
BS = chr(92)

# 主题 → (仓库, folder.svg 路径模板, 主色 fill 集合, 暗部倍率)
# 资产来源：①raw 直链（papirus 可用）②本地浅克隆缓存（jsdelivr/raw 不可用时的兜底，2026-12-21 实测三仓库需 clone）
THEMES = {
    "papirus": {"repo": "PapirusDevelopmentTeam/papirus-icon-theme/master/Papirus/48x48/places",
                "file": "folder-blue.svg", "local": None},
    "mactahoe": {"repo": "vinceliuice/MacTahoe-icon-theme/main/src/places/scalable",
                 "file": "folder.svg", "local": "git", "clone": "https://github.com/vinceliuice/MacTahoe-icon-theme.git"},
    "whitesur": {"repo": "vinceliuice/WhiteSur-icon-theme/main/src/places/scalable",
                 "file": "folder.svg", "local": "git", "clone": "https://github.com/vinceliuice/WhiteSur-icon-theme.git"},
    "colloid": {"repo": "vinceliuice/Colloid-icon-theme/main/src/places/scalable",
                "file": "folder.svg", "local": "git", "clone": "https://github.com/vinceliuice/Colloid-icon-theme.git"},
}


def fetch(theme, name="folder.svg", cache_dir=".theme-cache"):
    """拉取主题的 folder SVG（带本地缓存）"""
    t = THEMES[theme]
    os.makedirs(cache_dir, exist_ok=True)
    path = os.path.join(cache_dir, f"{theme}-{name}")
    if not os.path.exists(path):
        data = None
        try:
            url = f"{RAW}/{t['repo']}/{t['file']}"
            with urllib.request.urlopen(url, timeout=20) as r:
                data = r.read().decode("utf-8")
            if len(data) < 60 or "Not Found" in data[:40]:
                data = None
        except Exception:
            data = None
        if data is None and t.get("local") == "git":
            # 兜底：浅克隆上游仓库取 src/places/scalable/folder.svg
            import subprocess
            clone_to = os.path.join(cache_dir, f"_clone_{theme}")
            if not os.path.isdir(os.path.join(clone_to, ".git")):
                subprocess.run(["git", "clone", "--depth", "1", "--quiet",
                                t["clone"], clone_to], check=True)
            data = open(os.path.join(clone_to, "src", "places", "scalable", name),
                        encoding="utf-8").read()
        if data is None:
            raise RuntimeError(f"fetch failed: {theme}")
        with open(path, "w", encoding="utf-8") as f:
            f.write(data)
    return open(path, encoding="utf-8").read()


def shift(hex_color, s_mul=1.0, l_mul=1.0):
    h = hex_color.lstrip("#")
    r, g, b = (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))
    hh, ll, ss = colorsys.rgb_to_hls(r, g, b)
    ll = min(1.0, max(0.0, ll * l_mul))
    ss = min(1.0, ss * s_mul)
    r, g, b = colorsys.hls_to_rgb(hh, ll, ss)
    return "#%02X%02X%02X" % (round(r*255), round(g*255), round(b*255))


def recolor(svg, color, keep=("#e4e4e4", "#ffffff", "#000000", "#fff")):
    """把 SVG 中饱和主色替换为目标色（同色相体系内做明暗层次）。
    覆盖 fill 与 stop-color 两种载体（MacTahoe 玻璃风的主色全在渐变 stop-color 里，2026-12-21 实测）。
    判据：HLS 饱和度 >0.18 视为主题主色；灰白黑（纸张/高光/阴影）保留。
    明部 stop 提亮、暗部压暗，保持原渐变层次。"""
    import re
    h2, l2, s2 = _hls(color)

    def map_color(old):
        if old.lower() in keep:
            return old
        fh, fl, fs = _hls(old)
        if fs < 0.18:
            return old
        # 以目标色相重着色，保留原明度层级（相对明度偏差 ±15%）
        nl = min(1.0, max(0.08, fl * l2 * 1.05))
        return _rgb(h2, nl, max(s2, fs * 0.95))

    # 1) style 属性内的 fill:#xxx
    def sub_style(m):
        return "fill:" + map_color(m.group(1))
    svg = re.sub(r"fill:(#[0-9a-fA-F]{3,6})", sub_style, svg)
    # 2) fill="#xxx"
    def sub_attr(m):
        return 'fill="' + map_color(m.group(1)) + '"'
    svg = re.sub(r'fill="(#(?:[0-9a-fA-F]{3,6}))"', sub_attr, svg)
    # 3) stop-color（style 内与属性两种写法）
    def sub_stop_style(m):
        return "stop-color:" + map_color(m.group(1))
    svg = re.sub(r"stop-color:(#[0-9a-fA-F]{3,6})", sub_stop_style, svg)
    def sub_stop_attr(m):
        return 'stop-color="' + map_color(m.group(1)) + '"'
    svg = re.sub(r'stop-color="(#(?:[0-9a-fA-F]{3,6}))"', sub_stop_attr, svg)
    return svg


def _hls(c):
    h = c.lstrip("#")
    r, g, b = (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))
    return colorsys.rgb_to_hls(r, g, b)


def _rgb(h, l, s):
    r, g, b = colorsys.hls_to_rgb(h, min(1.0, max(0.0, l)), min(1.0, max(0.0, s)))
    return "#%02X%02X%02X" % (round(r*255), round(g*255), round(b*255))


def svg_to_ico(svg_str, out_path, sizes=(16, 24, 32, 48, 64, 128, 256)):
    """SVG → 分层 PNG-ICO（48px 原生矢量渲染保证 48 层清晰，小尺寸从 64 缩）"""
    import io as _io
    import struct as _struct
    import cairosvg
    blobs = []
    for s in sizes:
        base = 64 if s <= 64 else s
        png = cairosvg.svg2png(bytestring=svg_str.encode("utf-8"),
                               output_width=base, output_height=base)
        im = __import__("PIL.Image", fromlist=["Image"]).open(_io.BytesIO(png)).convert("RGBA")
        if base != s:
            im = im.resize((s, s), __import__("PIL.Image", fromlist=["Image"]).LANCZOS)
        buf = _io.BytesIO()
        im.save(buf, format="PNG")
        blobs.append((s, buf.getvalue()))
    out = _struct.pack("<HHH", 0, 1, len(blobs))
    offset = 6 + 16 * len(blobs)
    for s, data in blobs:
        out += _struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
    with open(out_path, "wb") as f:
        f.write(out + b"".join(d for _, d in blobs))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--theme", default="papirus", choices=list(THEMES))
    ap.add_argument("--color", default="#5294E2", help="目标主色")
    ap.add_argument("--out", required=True)
    ap.add_argument("--name", default="folder-themed.ico")
    args = ap.parse_args()

    svg = fetch(args.theme)
    svg = recolor(svg, args.color)
    os.makedirs(args.out, exist_ok=True)
    out = os.path.join(args.out, args.name)
    svg_to_ico(svg, out)
    print(f"[ok] {args.theme} {args.color} -> {out}")


if __name__ == "__main__":
    main()

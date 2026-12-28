#!/usr/bin/env python3
r"""
style_presets.py — folder-icon 风格预设生成器

参考 2025-2026 主流 folder icon 设计（GitHub 调研 2026-12-18）:
  - icon11-community/Folder11  : Win11 原生双层 folder（back+front 规范边距）
  - lgarron/folderify          : macOS 原生 / Tahoe 液态玻璃
  - PapirusDevelopmentTeam     : 扁平 folder + 白 glyph + 系统化配色

用法:
    python3 style_presets.py --style all --glyph insignia --out /tmp/fi-out --preview
    python3 style_presets.py --style fluent,papirus --glyph gamepad --out DIR

依赖: pip install cairosvg Pillow
"""

import argparse
import os
from io import BytesIO

import cairosvg
from PIL import Image

# ============================================================================
# Glyph 图形库（viewBox 0 0 100 100，默认白色填充，fill-rule 自动镂空）
# ============================================================================
GLYPHS = {
    # 刺客徽记（AC 风格简化徽记：翼尖 + 下探尾锋 + 中心镂空菱形）
    "insignia": (
        '<path fill-rule="evenodd" d="M50 88 L40 50 L24 58 L12 26 L34 34 L50 22 '
        'L66 34 L88 26 L76 58 L60 50 Z M50 44 L44 52 L50 62 L56 52 Z"/>'
    ),
    # 兜帽剪影（康纳式三角兜帽 + 下摆锯齿）
    "hood": (
        '<path d="M50 8 L32 28 L26 78 L36 66 L42 76 L50 70 L58 76 L64 66 '
        'L74 78 L68 28 Z"/>'
    ),
    # 手柄（填充版，镂空十字键与按钮）
    "gamepad": (
        '<path fill-rule="evenodd" d="M30 32 H70 A24 24 0 0 1 94 56 V68 '
        'A18 18 0 0 1 63.1 79.9 L58 72 H42 L36.9 79.9 A18 18 0 0 1 6 68 V56 '
        'A24 24 0 0 1 30 32 Z M34 44 H30 V50 H24 V54 H30 V60 H34 V54 H40 V50 '
        'H34 Z M68 46 A4 4 0 1 0 68 54 A4 4 0 1 0 68 46 Z M78 56 A4 4 0 1 0 '
        '78 64 A4 4 0 1 0 78 56 Z"/>'
    ),
}

# ============================================================================
# Folder11 (Win11) 画布规范：256 canvas, L17 R15 B46 back-top34 front-top62
# ============================================================================
CANVAS = 256
BACK = dict(x=17, y=34, w=224, h=176, r=10)
FRONT = dict(x=17, y=62, w=224, h=148, r=10)
SQUIRCLE = dict(x=18, y=28, w=220, h=200, r=48)  # 常规徽章底板（原生留白）
SQUIRCLE_FULL = dict(x=0, y=0, w=256, h=256, r=58)  # 全出血底板（2026-12-18 定制图标显示过小反馈后引入，徽章类默认用这个）


def _rect(d, fill, extra=""):
    return (f'<rect x="{d["x"]}" y="{d["y"]}" width="{d["w"]}" height="{d["h"]}" '
            f'rx="{d["r"]}" fill="{fill}" {extra}/>')


def _glyph(glyph, cx, cy, size, fill="#FFFFFF", opacity="1",
           stroke=None, stroke_width=7, vb=100):
    """把 0..vb viewBox 的 glyph 缩放放置到 (cx,cy) 中心。
    stroke 模式：线性描边渲染（fill 置 none），用于 outline 风格。"""
    half = size / 2
    if stroke:
        style = (f'fill="none" stroke="{stroke}" stroke-width="{stroke_width}" '
                 'stroke-linejoin="round" stroke-linecap="round"')
    else:
        style = f'fill="{fill}"'
    return (f'<g transform="translate({cx - half:.1f},{cy - half:.1f}) '
            f'scale({size / vb:.4f})" opacity="{opacity}" {style}>'
            f'{glyph}</g>')


def load_tabler(name, cache_dir=".svg_cache"):
    """从 Tabler outline CDN 下载 SVG glyph，返回 (inner_markup, viewbox=24)，本地缓存"""
    import urllib.request
    os.makedirs(cache_dir, exist_ok=True)
    cache = os.path.join(cache_dir, f"tabler-{name}.svg")
    if not os.path.exists(cache):
        url = f"https://cdn.jsdelivr.net/npm/@tabler/icons@3/icons/outline/{name}.svg"
        with urllib.request.urlopen(url, timeout=15) as r:
            data = r.read().decode("utf-8")
        with open(cache, "w", encoding="utf-8") as f:
            f.write(data)
    svg = open(cache, encoding="utf-8").read()
    start = svg.index(">", svg.index("<svg")) + 1
    inner = svg[start:svg.index("</svg>")]
    # Tabler outline path 自带 stroke 属性；currentColor 换成占位符由 _place 注入实际颜色
    return inner.replace("currentColor", "{C}"), 24


def resolve_glyph(name, cache_dir=".svg_cache"):
    """内置 glyph 名或 Tabler outline 名 -> (inner, viewbox)"""
    if name in GLYPHS:
        return GLYPHS[name], 100
    return load_tabler(name, cache_dir)


def _place(glyph, vb, cx, cy, size, fill="#FFFFFF", opacity="1"):
    """统一 glyph 放置：Tabler(24, stroke 路径) 注入颜色并禁用填充；
    内置(100, 闭合路径)走 fill 模式。fill 可传渐变引用如 url(#gold)。"""
    if vb == 24:
        inner = glyph.replace("{C}", fill)
        # Tabler v3 的 stroke/fill/stroke-width 都在 svg 根上，截取 inner 后须在包装 g 补齐
        return (f'<g transform="translate({cx - size / 2:.1f},{cy - size / 2:.1f}) '
                f'scale({size / 24:.4f})" opacity="{opacity}" fill="none" '
                f'stroke="{fill}" stroke-width="2" '
                f'stroke-linecap="round" stroke-linejoin="round">'
                f'{inner}</g>')
    return _glyph(glyph, cx, cy, size, fill=fill, opacity=opacity, vb=100)


def _svg(body, defs=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {CANVAS} {CANVAS}">'
            f'<defs>{defs}</defs>{body}</svg>')


# ============================================================================
# 风格预设：每个返回完整 SVG 字符串
# ============================================================================

def style_fluent(glyph, p):
    """Win11 Fluent 拟真：深色背板 + 蓝渐变前盖 + 白 glyph（参考 Folder11 规范）"""
    glyph, _vb = resolve_glyph(glyph)
    defs = (
        f'<linearGradient id="front" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{p["fluent_front_top"]}"/>'
        f'<stop offset="1" stop-color="{p["fluent_front_bot"]}"/></linearGradient>'
        f'<linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.35"/>'
        f'<stop offset="0.35" stop-color="#FFFFFF" stop-opacity="0.05"/>'
        f'<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>'
    )
    body = (
        _rect(BACK, p["fluent_back"])
        + _rect(FRONT, "url(#front)")
        + _rect(FRONT, "url(#sheen)")
        + _place(glyph, _vb, 128, 136, 92, fill=p["glyph"], opacity="0.97")
    )
    return _svg(body, defs)


def style_papirus(glyph, p):
    """Papirus 扁平：纯色 folder + 左上标签页 + 白 glyph，零渐变"""
    glyph, _vb = resolve_glyph(glyph)
    tab = dict(x=17, y=44, w=96, h=42, r=9)
    body = (
        _rect(tab, p["papirus_back"])
        + _rect(dict(x=17, y=56, w=224, h=154, r=10), p["papirus_body"])
        + _place(glyph, _vb, 128, 133, 88, fill=p["glyph"], opacity="0.96")
    )
    return _svg(body)


def style_glass(glyph, p):
    """Liquid Glass（macOS Tahoe 风）：对角渐变底 + 磨砂半透明前盖 + 高光描边（全出血）"""
    glyph, _vb = resolve_glyph(glyph)
    defs = (
        f'<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">'
        f'<stop offset="0" stop-color="{p["glass_g1"]}"/>'
        f'<stop offset="1" stop-color="{p["glass_g2"]}"/></linearGradient>'
        f'<linearGradient id="frost" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.38"/>'
        f'<stop offset="1" stop-color="#FFFFFF" stop-opacity="0.16"/></linearGradient>'
    )
    front = dict(x=8, y=64, w=240, h=176, r=18)
    body = (
        _rect(SQUIRCLE_FULL, "url(#bg)")
        + _rect(front, "url(#frost)",
                'stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="2.5"')
        # glyph 在磨砂面板之上，先垫落影保证对比度
        + _place(glyph, _vb, 129, 153, 96, fill="#1A2334", opacity="0.30")
        + _place(glyph, _vb, 128, 150, 96, fill="#FFFFFF", opacity="0.97")
    )
    return _svg(body, defs)


def style_luxe(glyph, p):
    """暗金刺客：近黑圆角方 + 金色细描边 + 金渐变徽记 + 微光晕（全出血）"""
    glyph, _vb = resolve_glyph(glyph)
    defs = (
        f'<radialGradient id="dark" cx="0.5" cy="0.38" r="0.9">'
        f'<stop offset="0" stop-color="#2B2B30"/>'
        f'<stop offset="1" stop-color="#101013"/></radialGradient>'
        f'<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{p["luxe_gold_hi"]}"/>'
        f'<stop offset="1" stop-color="{p["luxe_gold_lo"]}"/></linearGradient>'
    )
    inner = dict(x=10, y=10, w=236, h=236, r=48)
    body = (
        _rect(SQUIRCLE_FULL, "url(#dark)")
        + _rect(SQUIRCLE_FULL, "none", f'stroke="{p["luxe_gold_hi"]}" '
                'stroke-opacity="0.85" stroke-width="3"')
        + _rect(inner, "none", f'stroke="{p["luxe_gold_hi"]}" '
                'stroke-opacity="0.22" stroke-width="1"')
        # 光晕：glyph 放大复制的低透明度底衬（cairosvg 对 filter 支持有限，用叠影模拟）
        + _place(glyph, _vb, 128, 126, 116, fill=p["luxe_gold_lo"], opacity="0.18")
        + _place(glyph, _vb, 128, 128, 106, fill="url(#gold)", opacity="1")
    )
    return _svg(body, defs)


def style_badge(glyph, p):
    """游戏徽章：深蓝徽章底 + 白 glyph + 品牌色基线（全出血）"""
    glyph, _vb = resolve_glyph(glyph)
    defs = (
        f'<linearGradient id="navy" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{p["badge_top"]}"/>'
        f'<stop offset="1" stop-color="{p["badge_bot"]}"/></linearGradient>'
    )
    bar = dict(x=80, y=198, w=96, h=10, r=5)
    body = (
        _rect(SQUIRCLE_FULL, "url(#navy)")
        + _rect(SQUIRCLE_FULL, "none", 'stroke="#FFFFFF" stroke-opacity="0.14" '
                'stroke-width="2"')
        + _place(glyph, _vb, 128, 120, 112, fill=p["glyph"], opacity="0.98")
        + _rect(bar, p["badge_accent"])
    )
    return _svg(body, defs)


def style_outline(glyph, p):
    """线性 Outline（Arcticons/Tabler 风）：单色描边 folder 形体 + 描边 glyph，
    注意必须有 folder 形体承载（裸 glyph 浮空=反模式）"""
    glyph, _vb = resolve_glyph(glyph)
    a = p["outline_accent"]
    folder = ('M44 48 H96 L114 66 H212 A13 13 0 0 1 225 79 V186 '
              'A14 14 0 0 1 211 200 H45 A14 14 0 0 1 31 186 V61 '
              'A13 13 0 0 1 44 48 Z')
    body = (
        f'<path d="{folder}" fill="none" stroke="{a}" stroke-width="9" '
        'stroke-linejoin="round"/>'
        + _place(glyph, _vb, 128, 138, 82, fill=a, opacity="1")
    )
    return _svg(body)


def style_duotone(glyph, p):
    """双色调 Duotone（IconPark/Phosphor 风）：同色相双层次——
    背板实色 + 前盖提亮层 + 白 glyph"""
    glyph, _vb = resolve_glyph(glyph)
    a = p["duotone_accent"]
    back = dict(x=17, y=44, w=224, h=166, r=10)
    front = dict(x=17, y=76, w=224, h=134, r=10)
    body = (
        _rect(back, a)
        + _rect(front, "#FFFFFF", 'opacity="0.24"')
        + _place(glyph, _vb, 128, 143, 86, fill="#FFFFFF", opacity="0.97")
    )
    return _svg(body)


def style_filled(glyph, p):
    """填充 Filled（Material/Android 自适应图标风）：实色圆角方 + 白 glyph，
    零渐变零描边，区别于 badge（深色+描边+基线）与 papirus（folder 形体）。全出血。"""
    glyph, _vb = resolve_glyph(glyph)
    body = (
        _rect(SQUIRCLE_FULL, p["filled_bg"])
        + _place(glyph, _vb, 128, 128, 118, fill="#FFFFFF", opacity="0.97")
    )
    return _svg(body)


STYLES = {
    "fluent": style_fluent,
    "papirus": style_papirus,
    "glass": style_glass,
    "luxe": style_luxe,
    "badge": style_badge,
    "outline": style_outline,
    "duotone": style_duotone,
    "filled": style_filled,
}

# ============================================================================
# 配色板：default（原生中性）与 ac3（暗红刺客风主题色）
# ============================================================================
PALETTES = {
    "default": {
        "fluent_back": "#1B66C9", "fluent_front_top": "#5FB0F5",
        "fluent_front_bot": "#3E7FD4", "glyph": "#FFFFFF",
        "papirus_back": "#3B7DD8", "papirus_body": "#5294E2", "glyph": "#FFFFFF",
        "glass_g1": "#37D5D3", "glass_g2": "#3E7BFA",
        "luxe_gold_hi": "#E8C87E", "luxe_gold_lo": "#B98D45",
        "badge_top": "#223349", "badge_bot": "#0E1622",
        "badge_accent": "#B03A34", "glyph": "#FFFFFF",
        "outline_accent": "#3E7FD4", "duotone_accent": "#5294E2",
        "filled_bg": "#5294E2",
    },
    "ac3": {  # 殖民地红 / 邦级蓝 / 羊皮纸白 / 刺客金
        "fluent_back": "#8F2B24", "fluent_front_top": "#D4574C",
        "fluent_front_bot": "#A93A31", "glyph": "#F5EFE2",
        "papirus_back": "#93312B", "papirus_body": "#B03A34", "glyph": "#F5EFE2",
        "glass_g1": "#B03A34", "glass_g2": "#3E5F8A",
        "luxe_gold_hi": "#E8C87E", "luxe_gold_lo": "#B98D45",
        "badge_top": "#1E2A3C", "badge_bot": "#0D1420",
        "badge_accent": "#B03A34", "glyph": "#F5EFE2",
        "outline_accent": "#C4453C", "duotone_accent": "#B03A34",
        "filled_bg": "#B03A34",
    },
}

ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]


def render_png(svg_str, size=256):
    png_bytes = cairosvg.svg2png(bytestring=svg_str.encode("utf-8"),
                                 output_width=size, output_height=size)
    return Image.open(BytesIO(png_bytes)).convert("RGBA")


def save_ico(svg_str, path, small_svg=None, mid_svg=None):
    """PNG-ICO 手工打包器（绕开 Pillow 12 append_images 只写最小尺寸的 bug）。
    尺寸分层：16/24/32 → small_svg（glyph 占 90%，Folder11 small-variant 实践）；
    48/64 → mid_svg；128/256 → 原版全出血。未提供时统一用原版缩放。"""
    import io as _io
    import struct as _struct
    layers = {}
    for s in ICO_SIZES:
        if s <= 32 and small_svg:
            layers[s] = render_png(small_svg, s)
        elif s <= 64 and mid_svg:
            layers[s] = render_png(mid_svg, s)
        else:
            layers[s] = render_png(svg_str, s)
    blobs = []
    for s in ICO_SIZES:
        buf = _io.BytesIO()
        layers[s].save(buf, format="PNG")
        blobs.append((s, buf.getvalue()))
    out = _struct.pack("<HHH", 0, 1, len(blobs))
    offset = 6 + 16 * len(blobs)
    for s, data in blobs:
        out += _struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32,
                            len(data), offset)
        offset += len(data)
    with open(path, "wb") as f:
        f.write(out + b"".join(d for _, d in blobs))


def style_simple(bg, glyph, glyph_ratio=0.9, glyph_color="#FFFFFF", defs=""):
    """小尺寸优化变体：纯色全出血底 + 超大 glyph（无阴影/基线/描边细节）"""
    markup, vb = resolve_glyph(glyph)
    body = (_rect(SQUIRCLE_FULL, bg)
            + _place(markup, vb, 128, 128, 256 * glyph_ratio, fill=glyph_color))
    return _svg(body, defs)


def make_preview(pngs, labels, path, tile=256, pad=18):
    """两行预览：亮背景行 + 暗背景行；末行 48px 小尺寸。"""
    n = len(pngs)
    label_h = 34
    W = n * (tile + pad) + pad
    row_h = tile + label_h + pad
    H = row_h * 2 + 48 + label_h + pad * 3
    img = Image.new("RGB", (W, H), "#9A9A9A")

    def font(sz):
        for fp in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                   "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
            if os.path.exists(fp):
                from PIL import ImageFont
                return ImageFont.truetype(fp, sz)
        try:
            from PIL import ImageFont
            return ImageFont.load_default(size=sz)
        except Exception:
            return ImageFont.load_default()

    f_big, f_sm = font(26), font(16)
    from PIL import ImageDraw
    draw = ImageDraw.Draw(img)
    row_bg = ["#F5F5F7", "#202124"]
    y0 = pad
    for r, bg in enumerate(row_bg):
        y = y0 + r * row_h
        img.paste(Image.new("RGB", (W - 2 * pad, tile + label_h), bg), (pad, y))
        for i, (png, lab) in enumerate(zip(pngs, labels)):
            x = pad + i * (tile + pad)
            im = png.resize((tile, tile), Image.LANCZOS)
            img.paste(im, (x, y), im)
            tw = f_big.getbbox(lab)
            draw.text((x + (tile - (tw[2] - tw[0])) / 2, y + tile + 4),
                      lab, fill=("#333" if r == 0 else "#DDD"), font=f_big)
    # 小尺寸行
    y = y0 + 2 * row_h
    img.paste(Image.new("RGB", (W - 2 * pad, 48 + label_h), "#F5F5F7"), (pad, y))
    for i, png in enumerate(pngs):
        x = pad + i * (tile + pad) + (tile - 48) // 2
        sm = png.resize((48, 48), Image.LANCZOS)
        img.paste(sm, (x, y + 6), sm)
        sm2 = png.resize((32, 32), Image.LANCZOS)
        img.paste(sm2, (x + 8, y + 34), sm2)
    draw.text((pad + 4, y + 48 + 8),
              "48px / 32px clarity check", fill="#333", font=f_sm)
    img.save(path)
    return path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--style", default="all",
                    help="逗号分隔风格名或 all")
    ap.add_argument("--glyph", default="insignia", choices=list(GLYPHS))
    ap.add_argument("--palette", default="ac3", choices=list(PALETTES))
    ap.add_argument("--out", required=True)
    ap.add_argument("--preview", action="store_true")
    args = ap.parse_args()

    styles = list(STYLES) if args.style == "all" else args.style.split(",")
    os.makedirs(args.out, exist_ok=True)
    p = PALETTES[args.palette]

    pngs, labels = [], []
    for s in styles:
        svg = STYLES[s](args.glyph, p)
        png = render_png(svg, 256)
        pngs.append(png)
        labels.append(s)
        png.save(os.path.join(args.out, f"ac3-{s}-{args.glyph}.png"))
        save_ico(svg, os.path.join(args.out, f"ac3-{s}-{args.glyph}.ico"))
        print(f"[ok] {s} -> ac3-{s}-{args.glyph}.ico")

    if args.preview:
        prev = make_preview(pngs, labels,
                            os.path.join(args.out, "preview.png"))
        print(f"[ok] preview -> {prev}")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Render a card spec into 1080x1440 (3:4) PNG images for 小红书.

    python3 render_cards.py output/2026-09-22-xhs/01-slug/spec.json --out output/2026-09-22-xhs/01-slug/cards

Each card in the spec becomes one HTML page rendered by headless Chrome and
screenshotted to an exact 3:4 PNG. A preview.html contact sheet and a
manifest.json are written next to the images.
"""

from __future__ import annotations

import argparse
import html as html_lib
import json
import os
import re
import signal
import shutil
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
TEMPLATE = SKILL_DIR / "assets" / "card.html"

DEFAULT_THEME = {"accent": "#E11D2E", "bg": "#F4F1EA", "ink": "#1C1917"}

# Ten visual systems for 小红书 cards (see references/card-spec.md).
# Each card picks one from its content; meta.template is only a fallback.
DESIGNS = {
    "grid": "dark",      # 黑底网格，白大字，紫下划线
    "neon": "dark",      # 黑底荧光绿高亮条，可配截图
    "quote": "light",    # 米色大引号金句卡，黄荧光笔
    "stamp": "light",    # 绿框邮票清单卡（机器人）
    "essay": "light",    # 白底零装饰密文
    "tweet": "light",    # 仿社交帖子，头像 + 原话 + 点评
    "insider": "dark",   # 深夜蓝访谈卡，白/金大字
    "blue": "dark",      # 克莱因蓝，白色粗体大标题
    "data": "dark",      # 数据面板：黑底绿光，大数字 + 图表
    "table": "light",    # 白底档位表：黑表头，高亮行红色
}
CHART_LIGHT = ["#E11D2E", "#1C1917", "#3E5C76", "#8A8178", "#C4A574", "#6B6560"]
CHART_DARK = ["#C4B5FD", "#F5C16C", "#7EE0FF", "#F4F4F5", "#FB7185", "#86EFAC"]

CHROME_CANDIDATES = [
    os.environ.get("CHROME_PATH", ""),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]


def find_chrome(explicit: str | None = None) -> str:
    for candidate in ([explicit] if explicit else []) + CHROME_CANDIDATES:
        if candidate and Path(candidate).exists():
            return candidate
    for name in ("google-chrome", "chromium", "chrome", "msedge"):
        found = shutil.which(name)
        if found:
            return found
    sys.exit(
        "No Chrome/Chromium binary found. Install Chrome or pass --chrome /path/to/chrome "
        "(set CHROME_PATH to make it permanent)."
    )


def rich_text(value, accent_class: str = "em") -> str:
    """Escape, then turn **bold** into accent-coloured emphasis and newlines into breaks."""
    if value is None:
        return ""
    text = html_lib.escape(str(value))
    text = re.sub(r"\*\*(.+?)\*\*", rf"<{accent_class}>\1</{accent_class}>", text)
    text = text.replace("\n", "<br>")
    return text


def template_of(card: dict, meta: dict | None = None) -> str:
    meta = meta or {}
    raw = str(card.get("template") or meta.get("template") or card.get("layout") or "essay")
    if raw in DESIGNS:
        return raw
    names = ", ".join(DESIGNS)
    raise SystemExit(f"Unknown template '{raw}'. Use one of: {names}.")


def paragraphs(value, css_class: str = "lead") -> str:
    if not value:
        return ""
    blocks = re.split(r"\n\s*\n", str(value).strip())
    return "".join(
        f'<p class="{css_class}">{rich_text(block)}</p>' for block in blocks if block.strip()
    )


def kicker_title(card: dict, tag: str, css_class: str) -> str:
    parts = []
    if card.get("kicker"):
        parts.append(f'<p class="kicker">{rich_text(card["kicker"])}</p>')
    if card.get("title"):
        parts.append(f'<{tag} class="{css_class}">{rich_text(card["title"])}</{tag}>')
    return "".join(parts)


def image_src(value: str, spec_dir: Path) -> str:
    text = str(value)
    if text.startswith(("http://", "https://", "data:", "file:")):
        return html_lib.escape(text, quote=True)
    path = Path(text)
    if not path.is_absolute():
        path = spec_dir / path
    return path.resolve().as_uri()


def as_float(value) -> float:
    if isinstance(value, (int, float)):
        return float(value)
    text = re.sub(r"[^0-9.+-]", "", str(value).replace(",", ""))
    try:
        return float(text)
    except ValueError:
        return 0.0


def format_tick(value: float) -> str:
    rounded = round(value)
    if abs(value - rounded) < 0.05 or abs(value) >= 100:
        return str(int(rounded))
    return f"{value:.1f}"


# First series colour per design, so charts match the card they sit on.
DESIGN_CHART_FIRST = {
    "grid": "#8B7CF6", "neon": "#00E676", "quote": "#C2672A", "stamp": "#16A34A",
    "essay": "#111111", "tweet": "#1D9BF0", "insider": "#FBBF24", "blue": "#FDE047",
    "data": "#34D399", "table": "#D03050",
}


def chart_palette(mode: str, design: str | None = None) -> list[str]:
    base = CHART_DARK if mode == "dark" else CHART_LIGHT
    first = DESIGN_CHART_FIRST.get(design or "")
    if first and first in base:
        return base
    return ([first] + base) if first else base


def chart_ink(mode: str) -> tuple[str, str, str]:
    if mode == "dark":
        return "#F4F4F5", "#A1A1AA", "#2A2A32"
    return "#1C1917", "#6B6560", "#F0EBE3"


def bar_chart_svg(chart: dict, mode: str = "light", design: str | None = None) -> str:
    series = list(chart.get("series") or [])[:6]
    if not series:
        raise SystemExit("chart.series is empty.")
    width = 840
    row_h = 76
    top = 8
    height = top + row_h * len(series) + 8
    max_v = max(as_float(item.get("value")) for item in series) or 1.0
    name_w = 210
    bar_x = name_w + 16
    label_w = 110
    bar_w = width - bar_x - label_w
    ink, _muted, track = chart_ink(mode)
    palette = chart_palette(mode, design)
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img">'
    ]
    for index, item in enumerate(series):
        y = top + index * row_h
        value = as_float(item.get("value"))
        length = bar_w * value / max_v if value > 0 else 0
        color = html_lib.escape(str(item.get("color") or palette[index % len(palette)]))
        name = html_lib.escape(str(item.get("name") or ""))
        label = html_lib.escape(str(item.get("label") if item.get("label") is not None else item.get("value")))
        baseline = y + 46
        parts.append(
            f'<text x="0" y="{baseline}" font-size="26" fill="{ink}" font-family="PingFang SC, sans-serif">{name}</text>'
            f'<rect x="{bar_x}" y="{y + 26}" width="{bar_w}" height="20" rx="10" fill="{track}"/>'
            f'<rect x="{bar_x}" y="{y + 26}" width="{length:.1f}" height="20" rx="10" fill="{color}"/>'
            f'<text x="{width}" y="{baseline}" text-anchor="end" font-size="26" font-weight="700" fill="{ink}" font-family="PingFang SC, sans-serif">{label}</text>'
        )
    parts.append("</svg>")
    return "".join(parts)


def line_chart_svg(chart: dict, mode: str = "light", design: str | None = None) -> str:
    series = [item for item in (chart.get("series") or []) if item.get("points")][:4]
    if not series:
        raise SystemExit("A line chart needs series[].points.")
    width, height = 840, 500
    pad_l, pad_r, pad_t, pad_b = 68, 16, 52, 64
    xs = [as_float(point.get("x")) for item in series for point in item["points"]]
    ys = [as_float(point.get("y")) for item in series for point in item["points"]]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    if max_x == min_x:
        max_x += 1
    if max_y == min_y:
        max_y += 1
    span = (max_y - min_y) * 0.12
    min_y -= span
    max_y += span
    plot_w = width - pad_l - pad_r
    plot_h = height - pad_t - pad_b

    def px(x: float) -> float:
        return pad_l + (x - min_x) / (max_x - min_x) * plot_w

    def py(y: float) -> float:
        return pad_t + (1 - (y - min_y) / (max_y - min_y)) * plot_h

    ink, muted, _track = chart_ink(mode)
    grid = "#3A3A44" if mode == "dark" else "#E6E0D6"
    palette = chart_palette(mode, design)
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img">']
    for step in range(5):
        gy = pad_t + plot_h * step / 4
        tick = max_y - (max_y - min_y) * step / 4
        parts.append(
            f'<line x1="{pad_l}" y1="{gy:.1f}" x2="{width - pad_r}" y2="{gy:.1f}" stroke="{grid}"/>'
            f'<text x="{pad_l - 10}" y="{gy + 5:.1f}" text-anchor="end" font-size="18" fill="{muted}" font-family="PingFang SC, sans-serif">{format_tick(tick)}</text>'
        )
    legend_x = pad_l
    for index, item in enumerate(series):
        color = html_lib.escape(str(item.get("color") or palette[index % len(palette)]))
        name = html_lib.escape(str(item.get("name") or str(index + 1)))
        parts.append(
            f'<rect x="{legend_x}" y="16" width="14" height="14" rx="3" fill="{color}"/>'
            f'<text x="{legend_x + 20}" y="28" font-size="20" fill="{ink}" font-family="PingFang SC, sans-serif">{name}</text>'
        )
        legend_x += 36 + 20 * len(str(item.get("name") or ""))
        coords = [
            (px(as_float(point.get("x"))), py(as_float(point.get("y")))) for point in item["points"]
        ]
        points = " ".join(f"{x:.1f},{y:.1f}" for x, y in coords)
        parts.append(
            f'<polyline fill="none" stroke="{color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="{points}"/>'
        )
        for x, y in coords:
            parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4.5" fill="{color}"/>')
    if chart.get("x_label"):
        label = html_lib.escape(str(chart["x_label"]))
        parts.append(
            f'<text x="{width / 2:.0f}" y="{height - 18}" text-anchor="middle" font-size="18" fill="{muted}" font-family="PingFang SC, sans-serif">{label}</text>'
        )
    parts.append("</svg>")
    return "".join(parts)


def chart_svg(chart: dict, mode: str = "light", design: str | None = None) -> str:
    kind = str(chart.get("type") or "bars").lower()
    if kind == "line":
        return line_chart_svg(chart, mode, design)
    if kind == "bars":
        return bar_chart_svg(chart, mode, design)
    raise SystemExit(f"Unknown chart type '{kind}'. Use bars or line.")


def inline_svg(path: Path) -> str:
    text = path.read_text(encoding="utf-8")
    text = re.sub(r"<\?xml[^>]*\?>", "", text).strip()
    if "<svg" not in text:
        raise SystemExit(f"{path} is not an SVG.")
    return text[text.index("<svg") :]


def figure_block(card: dict, spec_dir: Path, mode: str = "light", design: str | None = None) -> str:
    if card.get("chart"):
        inner = chart_svg(card["chart"], mode, design)
        frame = "chart"
    elif card.get("image"):
        raw = str(card["image"])
        path = Path(raw)
        if not raw.startswith(("http://", "https://", "data:", "file:")):
            if not path.is_absolute():
                path = spec_dir / path
        if path.suffix.lower() == ".svg" and path.exists():
            inner = inline_svg(path)
            frame = "chart"
        else:
            inner = f'<img src="{image_src(raw, spec_dir)}" alt="">'
            frame = "picture"
    else:
        return ""
    caption = f'<figcaption>{rich_text(card["caption"])}</figcaption>' if card.get("caption") else ""
    return f'<figure class="figure"><div class="frame {frame}">{inner}</div>{caption}</figure>'


def column_html(column: dict, spec_dir: Path) -> str:
    image = ""
    if column.get("image"):
        image = f'<img src="{image_src(column["image"], spec_dir)}" alt="">'
    role = f'<p class="role">{rich_text(column["role"])}</p>' if column.get("role") else ""
    lines = "".join(f"<li>{rich_text(line)}</li>" for line in column.get("lines") or [])
    return (
        f'<section class="col">{image}<h3>{rich_text(column.get("title"))}</h3>'
        f"{role}<ul>{lines}</ul></section>"
    )


def table_block(table: dict) -> str:
    headers = table.get("headers") or []
    rows = table.get("rows") or []
    highlight_column = table.get("highlight_column")
    highlight_row = table.get("highlight_row")

    def cell_class(column: int, row: int | None = None) -> str:
        classes = []
        if highlight_column is not None and column == highlight_column:
            classes.append("hi")
        if row is not None and highlight_row is not None and row == highlight_row:
            classes.append("hi")
        return f' class="{" ".join(classes)}"' if classes else ""

    head = "".join(f"<th{cell_class(index)}>{rich_text(cell)}</th>" for index, cell in enumerate(headers))
    body = []
    for row_index, row in enumerate(rows):
        cells = "".join(
            f"<td{cell_class(column, row_index)}>{rich_text(cell)}</td>" for column, cell in enumerate(row)
        )
        body.append(f"<tr>{cells}</tr>")
    return f'<div class="table-wrap"><table><thead><tr>{head}</tr></thead><tbody>{"".join(body)}</tbody></table></div>'


def items_of(card: dict) -> list:
    if card.get("items"):
        return list(card["items"])
    return [
        {"title": point.get("title"), "text": point.get("text") or point.get("aside")}
        for point in card.get("points") or []
    ]


AVATAR_COLORS = ["#1D9BF0", "#8B5CF6", "#16A34A", "#EA580C", "#DC2626", "#0D9488"]


def tweet_head(card: dict, spec_dir: Path) -> str:
    """Avatar + display name + handle, laid out like a social post header."""
    who = str(card.get("who") or "").strip()
    if not who:
        return ""
    handle = str(card.get("handle") or "").strip()
    avatar = card.get("avatar")
    if avatar:
        face = f'<div class="tweet-avatar"><img src="{image_src(str(avatar), spec_dir)}" alt=""></div>'
    else:
        color = AVATAR_COLORS[sum(ord(ch) for ch in who) % len(AVATAR_COLORS)]
        face = (
            f'<div class="tweet-avatar" style="background:{color}">'
            f"{html_lib.escape(who[:1])}</div>"
        )
    handle_html = f'<span class="tweet-handle">{rich_text(handle)}</span>' if handle else ""
    return (
        f'<div class="tweet-head">{face}<div class="tweet-names">'
        f'<span class="tweet-name">{rich_text(who)}</span>{handle_html}</div></div>'
    )


def blocks_html(card: dict, spec_dir: Path, mode: str, design: str | None = None) -> tuple[str, bool]:
    chunks = []
    if design == "tweet":
        chunks.append(tweet_head(card, spec_dir))
        if card.get("quote"):
            chunks.append(f"<blockquote>{rich_text(card['quote'])}</blockquote>")
    chunks.append(paragraphs(card.get("body")))
    stats = []
    for stat in card.get("stats") or []:
        note = f'<p class="note">{rich_text(stat.get("note"))}</p>' if stat.get("note") else ""
        stats.append(
            f'<div class="stat"><div class="value">{rich_text(stat.get("value"))}</div>'
            f'<div><p class="label">{rich_text(stat.get("label"))}</p>{note}</div></div>'
        )
    if stats:
        chunks.append(f'<div class="stats">{"".join(stats)}</div>')
    columns = [column_html(column, spec_dir) for column in card.get("columns") or []]
    if columns:
        chunks.append(f'<div class="cols">{"".join(columns)}</div>')
    if card.get("table"):
        chunks.append(table_block(card["table"]))
    rows = []
    num_start = int(card.get("num_start") or 1)
    for offset, item in enumerate(items_of(card)):
        text = f'<p>{rich_text(item.get("text"))}</p>' if item.get("text") else ""
        num = int(item.get("num") or num_start + offset)
        rows.append(
            f'<div class="item"><div class="num">{num:02d}</div><div><h3>{rich_text(item.get("title"))}</h3>{text}</div></div>'
        )
    if rows:
        chunks.append(f'<div class="items">{"".join(rows)}</div>')
    if card.get("quote") and design != "tweet":
        who = f'<p class="who">{rich_text(card["who"])}</p>' if card.get("who") else ""
        chunks.append(f'<blockquote>{rich_text(card["quote"])}</blockquote>{who}')
    figure = figure_block(card, spec_dir, mode, design)
    if figure:
        chunks.append(figure)
    return "".join(chunks), bool(figure or stats or columns or card.get("table") or rows)


def render_template(card: dict, spec_dir: Path, meta: dict | None = None) -> tuple[str, str]:
    name = template_of(card, meta)
    rest, heavy = blocks_html(card, spec_dir, DESIGNS[name], name)
    klass = "sheet has-extra" if heavy else "sheet"
    inner = f'<div class="{klass}"><header class="head">{kicker_title(card, "h1", "display")}</header><div class="rest">{rest}</div></div>'
    return name, inner


def build_html(card: dict, index: int, total: int, meta: dict, theme: dict, spec_dir: Path) -> str:
    name, body = render_template(card, spec_dir, meta)
    accent = card.get("accent") or theme["accent"]
    bg = card.get("bg") or theme["bg"]
    ink = card.get("ink") or theme["ink"]
    page_label = card.get("page_label") or f"{index} / {total}"
    template = TEMPLATE.read_text(encoding="utf-8")
    replacements = {
        "__TEMPLATE__": name,
        "__TITLE__": html_lib.escape(str(card.get("title") or meta.get("title") or "小红书卡片")),
        "__ACCENT__": accent,
        "__BG__": bg,
        "__INK__": ink,
        "__CARD_HTML__": body,
        "__SOURCE__": rich_text(card.get("source") or meta.get("source")),
        "__PAGE_LABEL__": html_lib.escape(str(page_label)),
    }
    for key, value in replacements.items():
        template = template.replace(key, value)
    text_scale = float(card.get("text_scale") or 1.0)
    shift_down = float(card.get("shift_down") or 0)
    extra_css = ""
    if text_scale != 1.0:
        extra_css += (
            f".display{{font-size:{72 * text_scale:.0f}px}}"
            f".item h3{{font-size:{34 * text_scale:.0f}px}}"
            f".item p{{font-size:{29 * text_scale:.0f}px}}"
            f".lead,.rest>p{{font-size:{36 * text_scale:.0f}px}}"
        )
    if shift_down:
        extra_css += f".head{{margin-top:{shift_down:.0f}px}}"
    extra_css += str(card.get("css") or "")
    if extra_css:
        template = template.replace("</head>", f"<style>{extra_css}</style></head>")
    return template


def png_size(path: Path) -> tuple[int, int]:
    with path.open("rb") as handle:
        header = handle.read(24)
    width, height = struct.unpack(">II", header[16:24])
    return width, height


def png_complete(path: Path) -> bool:
    """A PNG is complete once its trailing IEND chunk has been written."""
    try:
        if path.stat().st_size < 20_000:
            return False
        with path.open("rb") as handle:
            handle.seek(-8, os.SEEK_END)
            return b"IEND" in handle.read()
    except OSError:
        return False


def kill_group(process: subprocess.Popen) -> None:
    try:
        os.killpg(os.getpgid(process.pid), signal.SIGKILL)
    except Exception:
        process.kill()


def screenshot(
    chrome: str,
    html_path: Path,
    png_path: Path,
    width: int,
    height: int,
    scale: float,
    timeout: float = 45.0,
) -> None:
    html_path = html_path.resolve()
    png_path = png_path.resolve()
    png_path.unlink(missing_ok=True)
    profile = tempfile.mkdtemp(prefix="xhs-chrome-")

    def run(headless_flag: str) -> str:
        command = [
            chrome,
            headless_flag,
            "--disable-gpu",
            "--hide-scrollbars",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-extensions",
            "--allow-file-access-from-files",
            "--font-render-hinting=none",
            f"--user-data-dir={profile}",
            f"--window-size={width},{height}",
            f"--force-device-scale-factor={scale}",
            "--virtual-time-budget=4000",
            f"--timeout={int(timeout * 1000)}",
            f"--screenshot={png_path}",
            html_path.as_uri(),
        ]
        process = subprocess.Popen(
            command,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            text=True,
            start_new_session=True,
        )
        deadline = time.time() + timeout
        # Chrome can write the screenshot and then linger; watch the file instead
        # of waiting for the process to exit.
        while time.time() < deadline:
            if png_complete(png_path):
                break
            if process.poll() is not None:
                break
            time.sleep(0.25)
        kill_group(process)
        try:
            _, stderr = process.communicate(timeout=5)
        except subprocess.TimeoutExpired:
            stderr = ""
        return stderr or ""

    stderr = run("--headless=new")
    if not png_complete(png_path):
        stderr = run("--headless") or stderr
    shutil.rmtree(profile, ignore_errors=True)
    if not png_complete(png_path):
        sys.exit(f"Chrome did not write {png_path}\n{stderr[-800:]}")


def fit_scale(
    chrome: str, html_path: Path, width: int, height: int, timeout: float = 30.0
) -> tuple[float | None, float | None]:
    """Re-render the page and read back (shrink, raw fill) the template computed."""
    import threading
    import uuid

    profile = tempfile.mkdtemp(prefix="xhs-chrome-qa-")
    command = [
        chrome,
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--allow-file-access-from-files",
        f"--user-data-dir={profile}",
        f"--window-size={width},{height}",
        "--virtual-time-budget=4000",
        f"--timeout={int(timeout * 1000)}",
        "--dump-dom",
        html_path.resolve().as_uri() + f"?qa={uuid.uuid4().hex}",
    ]
    process = subprocess.Popen(
        command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, start_new_session=True
    )
    chunks: list[str] = []

    def collect() -> None:
        for line in process.stdout or []:
            chunks.append(line)
            if "</html>" in line:
                break

    thread = threading.Thread(target=collect, daemon=True)
    thread.start()
    deadline = time.time() + timeout
    while time.time() < deadline:
        if "".join(chunks).rstrip().endswith("</html>"):
            break
        if process.poll() is not None and not thread.is_alive():
            break
        time.sleep(0.1)
    kill_group(process)
    shutil.rmtree(profile, ignore_errors=True)
    fit_match = re.search(r'data-fit="([0-9.]+)"', "".join(chunks))
    fill_match = re.search(r'data-fill="([0-9.]+)"', "".join(chunks))
    fit = float(fit_match.group(1)) if fit_match else None
    fill = float(fill_match.group(1)) if fill_match else None
    return fit, fill


def slugify(value: str, fallback: str) -> str:
    value = re.sub(r"[^\w\u4e00-\u9fff-]+", "-", value or "").strip("-")
    return (value[:40] or fallback).strip("-")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("spec", type=Path, help="card spec JSON")
    parser.add_argument("--out", type=Path, required=True, help="output directory for PNG files")
    parser.add_argument("--width", type=int, default=1080)
    parser.add_argument("--height", type=int, default=1440)
    parser.add_argument("--scale", type=float, default=1.0, help="device scale factor (2 doubles the pixel size)")
    parser.add_argument("--chrome", help="path to a Chrome/Chromium binary")
    parser.add_argument("--no-html", action="store_true", help="delete the intermediate HTML after rendering")
    parser.add_argument("--no-qa", action="store_true", help="skip the overflow check pass")
    args = parser.parse_args()
    if not args.spec.is_absolute():
        args.spec = SKILL_DIR / args.spec
    if not args.out.is_absolute():
        args.out = SKILL_DIR / args.out
    args.spec = args.spec.resolve()
    args.out = args.out.resolve()

    if abs(args.width / args.height - 3 / 4) > 0.001:
        print(f"warning: {args.width}x{args.height} is not 3:4 — 小红书 expects 1080x1440", file=sys.stderr)

    spec = json.loads(args.spec.read_text(encoding="utf-8"))
    cards = spec.get("cards") or []
    if not cards:
        sys.exit("The spec has no cards.")
    meta = spec.get("meta") or {}
    theme = {**DEFAULT_THEME, **(spec.get("theme") or {})}
    chrome = find_chrome(args.chrome)

    out_dir = args.out
    out_dir.mkdir(parents=True, exist_ok=True)
    html_dir = out_dir / "html"
    html_dir.mkdir(exist_ok=True)

    manifest = []
    crowded: list[str] = []
    sparse: list[str] = []
    for index, card in enumerate(cards, start=1):
        name = f"{index:02d}-{slugify(card.get('slug') or card.get('layout', 'card'), f'card-{index}')}"
        html_path = html_dir / f"{name}.html"
        png_path = out_dir / f"{name}.png"
        html_path.write_text(
            build_html(card, index, len(cards), meta, theme, args.spec.parent), encoding="utf-8"
        )
        screenshot(chrome, html_path, png_path, args.width, args.height, args.scale)
        width, height = png_size(png_path)
        if args.no_qa:
            scale_used, fill_used = None, None
        else:
            scale_used, fill_used = fit_scale(chrome, html_path, args.width, args.height)
        if scale_used is not None and scale_used < 0.85:
            crowded.append(f"{png_path.name} (content auto-shrunk to {scale_used:.0%})")
        if index > 1 and fill_used is not None and fill_used < 0.6:
            sparse.append(f"{png_path.name} (only {fill_used:.0%} filled)")
        manifest.append(
            {
                "order": index,
                "layout": template_of(card, meta),
                "file": png_path.name,
                "html": str(html_path.relative_to(out_dir)),
                "size": f"{width}x{height}",
                "fit_scale": scale_used,
                "fill": fill_used,
                "title": card.get("title"),
            }
        )
        ratio_ok = abs(width / height - 3 / 4) < 0.001
        mark = "ok" if ratio_ok else "NOT 3:4"
        fit_note = "" if scale_used is None or scale_used >= 0.85 else f"  text shrunk to {scale_used:.0%}"
        fill_note = "" if fill_used is None else f"  fill {fill_used:.0%}"
        print(f"  {index:02d}. {png_path.name}  {width}x{height}  [{mark}]{fit_note}{fill_note}")

    preview = [
        "<!doctype html><meta charset='utf-8'><title>预览</title>",
        "<style>body{background:#111;color:#eee;font-family:-apple-system,'PingFang SC',sans-serif;margin:0;padding:40px}"
        "h1{font-size:22px;font-weight:600;margin:0 0 8px}p{color:#999;margin:0 0 32px}"
        ".grid{display:flex;flex-wrap:wrap;gap:28px}"
        "figure{margin:0;width:360px}img{width:100%;border-radius:12px;display:block;box-shadow:0 18px 40px -20px #000}"
        "figcaption{margin-top:10px;font-size:13px;color:#aaa}</style>",
        f"<h1>{html_lib.escape(str(meta.get('title') or '小红书图片预览'))}</h1>",
        f"<p>{html_lib.escape(str(meta.get('source') or ''))} · 下图宽度 360px ≈ 手机信息流里的实际大小，以此验收字号</p><div class='grid'>",
    ]
    for row in manifest:
        preview.append(
            f"<figure><img src='{row['file']}' alt=''><figcaption>{row['order']}. {row['layout']} · "
            f"{html_lib.escape(str(row['title'] or ''))} · {row['size']}</figcaption></figure>"
        )
    preview.append("</div>")
    (out_dir / "preview.html").write_text("".join(preview), encoding="utf-8")
    (out_dir / "manifest.json").write_text(
        json.dumps({"meta": meta, "theme": theme, "images": manifest}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    if args.no_html:
        shutil.rmtree(html_dir, ignore_errors=True)

    if crowded:
        print("\nCrowded cards — below the 85% floor, trim the copy or split into two images:")
        for row in crowded:
            print(f"  - {row}")
    if sparse:
        print("\nUnder-filled pages — don't pad with whitespace: merge short pages or move")
        print("content over from a neighbouring page, then re-render:")
        for row in sparse:
            print(f"  - {row}")

    print(f"\n{len(manifest)} images -> {out_dir}\npreview: {out_dir / 'preview.html'}")


if __name__ == "__main__":
    main()

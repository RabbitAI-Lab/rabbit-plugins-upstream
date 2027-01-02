#!/usr/bin/env python3
"""Showreel — one command turns any repo / photo / idea into a star-worthy
15s vertical promo reel + animated README hero + social share card.

Local, zero API keys, zero dependencies (Python 3.9+ stdlib only).
"""
import argparse
import html
import json
import re
import sys
from pathlib import Path

__version__ = "0.1.0"

THEMES = {
    "neon": {
        "label": "Neon Night 霓虹夜色",
        "bg1": "#0b0620", "bg2": "#1b0f3a",
        "accent": "#ff2ea6", "accent2": "#00e5ff",
        "text": "#ffffff", "muted": "#c9b8ff",
        "particle": "#00e5ff",
    },
    "cafe": {
        "label": "Cafe Warm 暖调咖啡馆",
        "bg1": "#241407", "bg2": "#4a2a10",
        "accent": "#ffb35c", "accent2": "#ff7a59",
        "text": "#fff6ea", "muted": "#f0d3ae",
        "particle": "#ffd9a0",
    },
    "sakura": {
        "label": "Sakura 樱花",
        "bg1": "#2a0f1e", "bg2": "#5c1f3d",
        "accent": "#ff8fb8", "accent2": "#ffd1e3",
        "text": "#fff5f9", "muted": "#ffc7da",
        "particle": "#ffb7d1",
    },
    "studio": {
        "label": "Studio 影棚",
        "bg1": "#0d0f12", "bg2": "#23272e",
        "accent": "#f5c518", "accent2": "#ffffff",
        "text": "#ffffff", "muted": "#b9c0ca",
        "particle": "#f5c518",
    },
}


def esc(s):
    return html.escape(str(s), quote=True)


def wrap(text, width):
    words, lines, cur = str(text).split(), [], ""
    for w in words:
        if len(cur) + len(w) + 1 > width and cur:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    if cur:
        lines.append(cur)
    return lines[:4]


def particles_svg(theme, w, h, n=36, seed=7):
    out, x = [], seed
    for i in range(n):
        x = (x * 1103515245 + 12345) % (2 ** 31)
        px, py = x % w, (x // 97) % h
        r = 1.5 + (x % 30) / 10
        dur = 4 + (x % 50) / 10
        out.append(
            f'<circle cx="{px}" cy="{py}" r="{r:.1f}" fill="{theme["particle"]}" opacity="0.55">'
            f'<animate attributeName="cy" values="{py};{py - 46};{py}" dur="{dur:.1f}s" repeatCount="indefinite"/>'
            f'<animate attributeName="opacity" values="0.15;0.8;0.15" dur="{dur:.1f}s" repeatCount="indefinite"/></circle>'
        )
    return "\n".join(out)


def hero_svg(title, subtitle, theme_name):
    t = THEMES[theme_name]
    w, h = 1200, 480
    title_lines = wrap(title, 26)
    sub_lines = wrap(subtitle, 52)
    ty = 190 - (len(title_lines) - 1) * 34
    title_svg = "\n".join(
        f'<text x="600" y="{ty + i * 68}" text-anchor="middle" font-family="Segoe UI,Helvetica,Arial,sans-serif" '
        f'font-size="60" font-weight="800" fill="{t["text"]}">{esc(line)}</text>'
        for i, line in enumerate(title_lines)
    )
    sy = ty + len(title_lines) * 68 + 6
    sub_svg = "\n".join(
        f'<text x="600" y="{sy + i * 34}" text-anchor="middle" font-family="Segoe UI,Helvetica,Arial,sans-serif" '
        f'font-size="26" fill="{t["muted"]}">{esc(line)}</text>'
        for i, line in enumerate(sub_lines)
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{esc(title)}">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="{t["bg1"]}"/><stop offset="1" stop-color="{t["bg2"]}"/>
</linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="{t["accent"]}" stop-opacity="0"/>
<stop offset="0.5" stop-color="{t["accent"]}"/>
<stop offset="1" stop-color="{t["accent2"]}" stop-opacity="0"/>
</linearGradient>
</defs>
<rect width="{w}" height="{h}" fill="url(#bg)"/>
{particles_svg(t, w, h)}
<rect x="-300" y="0" width="300" height="{h}" fill="url(#rim)" opacity="0.35">
<animate attributeName="x" values="-300;1200" dur="5s" repeatCount="indefinite"/>
</rect>
<rect x="470" y="86" width="260" height="6" rx="3" fill="{t["accent"]}">
<animate attributeName="width" values="40;260;260" keyTimes="0;0.25;1" dur="4s" repeatCount="indefinite"/>
<animate attributeName="x" values="580;470;470" keyTimes="0;0.25;1" dur="4s" repeatCount="indefinite"/>
</rect>
{title_svg}
{sub_svg}
<text x="600" y="{h - 42}" text-anchor="middle" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="20" letter-spacing="4" fill="{t["accent2"]}">MADE WITH SHOWREEL · 15s · LOCAL · NO API KEY</text>
</svg>
'''


def share_card_svg(title, subtitle, theme_name):
    t = THEMES[theme_name]
    w, h = 1200, 630
    title_lines = wrap(title, 24)
    sub_lines = wrap(subtitle, 46)
    ty = 270 - (len(title_lines) - 1) * 40
    title_svg = "\n".join(
        f'<text x="90" y="{ty + i * 80}" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="72" font-weight="800" fill="{t["text"]}">{esc(line)}</text>'
        for i, line in enumerate(title_lines)
    )
    sy = ty + len(title_lines) * 80 + 10
    sub_svg = "\n".join(
        f'<text x="90" y="{sy + i * 40}" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="30" fill="{t["muted"]}">{esc(line)}</text>'
        for i, line in enumerate(sub_lines)
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{esc(title)}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="{t["bg1"]}"/><stop offset="1" stop-color="{t["bg2"]}"/></linearGradient></defs>
<rect width="{w}" height="{h}" fill="url(#bg)"/>
{particles_svg(t, w, h, n=28, seed=13)}
<circle cx="1050" cy="120" r="150" fill="{t["accent"]}" opacity="0.28"/>
<circle cx="1050" cy="120" r="95" fill="{t["accent2"]}" opacity="0.22"/>
<rect x="90" y="110" width="180" height="8" rx="4" fill="{t["accent"]}"/>
{title_svg}
{sub_svg}
<text x="90" y="{h - 56}" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="24" letter-spacing="3" fill="{t["accent2"]}">SHOWREEL · ONE COMMAND · YOUR REPO, AS A MOVIE TRAILER</text>
</svg>
'''


REEL_TEMPLATE = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>__TITLE__ — Showreel</title>
<style>body{margin:0;background:#111;display:flex;flex-direction:column;align-items:center;gap:12px;font-family:system-ui,sans-serif;color:#eee;padding:16px}
canvas{width:min(92vw,405px);aspect-ratio:9/16;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
button{background:#222;color:#fff;border:1px solid #444;border-radius:10px;padding:10px 16px;cursor:pointer;font-size:15px}
button:hover{background:#333}</style></head>
<body>
<canvas id="c" width="720" height="1280"></canvas>
<div><button id="rec">⏺ Record WebM (15s)</button> <button id="shot">📷 PNG poster</button></div>
<p style="opacity:.7;font-size:13px">Generated locally by Showreel · zero dependencies · no API key</p>
<script>
"use strict";
const TITLE=__TITLE_JSON__, SUB=__SUB_JSON__, THEME=__THEME_JSON__;
const cv=document.getElementById("c"), ctx=cv.getContext("2d");
const W=720,H=1280,t0=performance.now();
const P=[];for(let i=0;i<140;i++)P.push({x:Math.random()*W,y:Math.random()*H,r:1+Math.random()*3.2,s:.25+Math.random()*1.1,o:Math.random()*6.28});
function wrap(text,max){const words=text.split(/\\s+/),lines=[];let cur="";
for(const w of words){if((cur+" "+w).trim().length>max&&cur){lines.push(cur);cur=w}else cur=(cur+" "+w).trim()}
if(cur)lines.push(cur);return lines.slice(0,4)}
function draw(now){
const t=((now-t0)/1000)%15;
const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,THEME.bg1);g.addColorStop(1,THEME.bg2);
ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
// rim light sweep
const sx=((t/5)%1)* (W+500)-250;
const rg=ctx.createLinearGradient(sx-160,0,sx+160,0);
rg.addColorStop(0,"rgba(0,0,0,0)");rg.addColorStop(.5,THEME.accent+"55");rg.addColorStop(1,"rgba(0,0,0,0)");
ctx.fillStyle=rg;ctx.fillRect(0,0,W,H);
// particles
for(const p of P){p.y-=p.s;if(p.y<-6){p.y=H+6;p.x=Math.random()*W}
ctx.globalAlpha=.35+.45*Math.abs(Math.sin(t*1.4+p.o));ctx.fillStyle=THEME.particle;
ctx.beginPath();ctx.arc(p.x+Math.sin(t+p.o)*14,p.y,p.r,0,6.29);ctx.fill()}
ctx.globalAlpha=1;
// kinetic typography: title lines slide/stagger in first 2.5s, hold, subtitle fades
const lines=wrap(TITLE,16);ctx.textAlign="center";
lines.forEach((line,i)=>{
const lt=Math.max(0,Math.min(1,(t-.35*i)/.8));const ease=1-Math.pow(1-lt,3);
ctx.globalAlpha=ease;ctx.fillStyle=THEME.text;
ctx.font="800 74px system-ui,sans-serif";
ctx.fillText(line,W/2,470+i*92+(1-ease)*70);});
const st=Math.max(0,Math.min(1,(t-1.6)/1));
ctx.globalAlpha=st;ctx.fillStyle=THEME.muted;ctx.font="400 34px system-ui,sans-serif";
wrap(SUB,30).forEach((line,i)=>ctx.fillText(line,W/2,470+lines.length*92+54+i*46));
ctx.globalAlpha=1;
// accent bar grows
const bw=Math.min(1,t/1.2)*260;ctx.fillStyle=THEME.accent;
ctx.fillRect(W/2-bw/2,330,Math.max(6,bw),8);
// progress + footer
ctx.fillStyle=THEME.accent2;ctx.fillRect(0,H-10,W*(t/15),10);
ctx.fillStyle=THEME.muted;ctx.font="600 22px system-ui,sans-serif";
ctx.fillText("MADE WITH SHOWREEL",W/2,H-52);
requestAnimationFrame(draw)}
requestAnimationFrame(draw);
document.getElementById("shot").onclick=()=>{const a=document.createElement("a");
a.download="showreel-poster.png";a.href=cv.toDataURL("image/png");a.click()};
document.getElementById("rec").onclick=e=>{
const stream=cv.captureStream(30);const rec=new MediaRecorder(stream,{mimeType:"video/webm"});
const chunks=[];rec.ondataavailable=ev=>chunks.push(ev.data);
rec.onstop=()=>{const a=document.createElement("a");a.download="showreel.webm";
a.href=URL.createObjectURL(new Blob(chunks,{type:"video/webm"}));a.click();e.target.textContent="⏺ Record WebM (15s)"};
rec.start();e.target.textContent="⏺ Recording… 15s";setTimeout(()=>rec.stop(),15000)};
</script></body></html>
"""


def reel_html(title, subtitle, theme_name):
    return (REEL_TEMPLATE
            .replace("__TITLE_JSON__", json.dumps(title, ensure_ascii=False))
            .replace("__SUB_JSON__", json.dumps(subtitle, ensure_ascii=False))
            .replace("__THEME_JSON__", json.dumps(THEMES[theme_name], ensure_ascii=False))
            .replace("__TITLE__", esc(title)))


def caption(title, subtitle):
    return f"""{title} — {subtitle}

One command. Your repo, as a movie trailer. 🎬
Made locally with Showreel: 15s vertical reel + animated README hero + share card. Zero API keys, zero dependencies.
#Showreel #AgentSkills #ClaudeCode #Cursor #Codex #OpenSource #BuildInPublic

—

{title} —— {subtitle}

一条命令，把你的仓库做成电影预告片 🎬
用 Showreel 本地生成：15 秒竖屏视频 + README 动态首图 + 分享卡。零 API Key、零依赖。
#Showreel #AgentSkills #开源 #独立开发 #AI工具
"""


def make(title, subtitle, theme_name, out_dir):
    if theme_name not in THEMES:
        raise SystemExit(f"unknown theme {theme_name!r}; choose from {', '.join(THEMES)}")
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    files = {
        "hero.svg": hero_svg(title, subtitle, theme_name),
        "share-card.svg": share_card_svg(title, subtitle, theme_name),
        "reel.html": reel_html(title, subtitle, theme_name),
        "caption.txt": caption(title, subtitle),
    }
    for name, content in files.items():
        (out / name).write_text(content, encoding="utf-8")
    return sorted(files)


def parse_repo(path):
    """Read README first heading + first descriptive line."""
    p = Path(path)
    readme = None
    for name in ("README.md", "README_CN.md", "readme.md"):
        if (p / name).is_file():
            readme = p / name
            break
    if readme is None:
        raise SystemExit(f"no README.md found in {path}")
    text = readme.read_text(encoding="utf-8", errors="replace")
    title = p.resolve().name
    subtitle = ""
    lines = [ln.strip() for ln in text.splitlines()]
    for ln in lines:
        m = re.match(r"#\s+(.+)", ln)
        if m:
            title = re.sub(r"[*_`\[\]()]", "", m.group(1)).strip()
            break
    in_fence = False
    for ln in lines:
        if ln.startswith("```"):
            in_fence = not in_fence
            continue
        if in_fence or not ln or ln.startswith(("#", "!", "[", "<", "|", "-", ">", "---")):
            continue
        subtitle = re.sub(r"[*_`]", "", ln)
        subtitle = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", subtitle).strip()
        if len(subtitle) > 25 and "|" not in subtitle:
            break
        subtitle = ""
    if len(subtitle) > 110:
        subtitle = subtitle[:107].rstrip() + "…"
    return title, subtitle or "One command. Your repo, as a movie trailer."


def main(argv=None):
    ap = argparse.ArgumentParser(prog="showreel", description=__doc__)
    ap.add_argument("--version", action="version", version=f"showreel {__version__}")
    sub = ap.add_subparsers(dest="cmd", required=True)

    m = sub.add_parser("make", help="generate hero.svg + share-card.svg + reel.html + caption.txt")
    m.add_argument("--title", required=True)
    m.add_argument("--subtitle", default="One command. Your repo, as a movie trailer.")
    m.add_argument("--theme", default="neon", choices=sorted(THEMES))
    m.add_argument("--out", default="showreel-out")

    r = sub.add_parser("repo", help="auto-fill title/subtitle from a repo's README")
    r.add_argument("path")
    r.add_argument("--theme", default="neon", choices=sorted(THEMES))
    r.add_argument("--out", default="showreel-out")

    sub.add_parser("themes", help="list themes")
    sub.add_parser("doctor", help="check runtime")

    a = ap.parse_args(argv)
    if a.cmd == "themes":
        for name, t in THEMES.items():
            print(f"{name:8s} {t['label']}  accent {t['accent']} / {t['accent2']}")
        return 0
    if a.cmd == "doctor":
        print(f"showreel {__version__}")
        print(f"python {sys.version.split()[0]} (need >=3.9: {'OK' if sys.version_info >= (3, 9) else 'TOO OLD'})")
        print("dependencies: none (stdlib only)")
        print("api keys: none needed — everything renders locally")
        print(f"themes: {', '.join(THEMES)}")
        return 0
    if a.cmd == "repo":
        title, subtitle = parse_repo(a.path)
        print(f"title:    {title}")
        print(f"subtitle: {subtitle}")
    else:
        title, subtitle = a.title, a.subtitle
    files = make(title, subtitle, a.theme, a.out)
    for f in files:
        print(f"  {Path(a.out) / f}")
    print("Open reel.html in a browser to play/record the 15s vertical reel.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

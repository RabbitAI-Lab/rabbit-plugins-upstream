#!/usr/bin/env python3
"""EduSpark — turn any primary/middle-school topic or wrong question into a
single-file interactive micro-lesson HTML page.

Zero dependencies, zero API keys, zero network. The generated page works
offline from file:// and deploys as-is to GitHub Pages.

Examples:
    python3 edu_spark.py make --topic "鸡兔同笼" --grade 4
    python3 edu_spark.py make --topic "相遇问题" --distance 300 --v1 60 --v2 40
    python3 edu_spark.py make --topic "静夜思" --subject 语文
    python3 edu_spark.py make --topic "分数加减法" --points "先通分;再相加;最后约分" \
        --question "1/2 + 1/3 = ?" --answer "5/6" --choices "2/5,5/6,1/6,2/6"
    python3 edu_spark.py list
    python3 edu_spark.py doctor
"""
from __future__ import annotations

import argparse
import html
import re
import sys
from pathlib import Path

VERSION = "0.1.0"

TEMPLATES = {
    "chicken-rabbit": "鸡兔同笼可视化（滑块拖头数/脚数，假设法一步步拆）",
    "meeting": "行程相遇/追及动画（拖速度看两车相遇，公式自动生成）",
    "poetry": "古诗沉浸剧场（逐句白话 + 浏览器朗读 + 填空闯关）",
    "generic": "通用知识点微课（概念卡 + 分步讲解 + 选择题闯关）",
}

POEMS = {
    "元日": ("〔宋〕王安石", ["爆竹声中一岁除", "春风送暖入屠苏", "千门万户曈曈日", "总把新桃换旧符"],
             ["鞭炮声中旧年过去了", "春风送暖，喝屠苏酒迎新年", "家家户户被初升太阳照亮", "换上新桃符，如今贴新春联"]),
    "静夜思": ("〔唐〕李白", ["床前明月光", "疑是地上霜", "举头望明月", "低头思故乡"],
               ["月光洒在床前", "好像地上结了白霜", "抬头望明月", "低头想念家乡"]),
    "望庐山瀑布": ("〔唐〕李白", ["日照香炉生紫烟", "遥看瀑布挂前川", "飞流直下三千尺", "疑是银河落九天"],
                   ["阳光照香炉峰升起紫烟", "远看瀑布像白布挂山前", "飞流直下，夸张说三千尺", "好像银河从天上掉下来"]),
}


def solve_chicken_rabbit(heads: int, feet: int) -> tuple[int, int]:
    """Return (chickens, rabbits). Raises ValueError on impossible input."""
    if heads <= 0:
        raise ValueError("heads must be positive")
    if feet % 2 or not (2 * heads <= feet <= 4 * heads):
        raise ValueError(f"feet={feet} impossible for heads={heads} (need even, {2*heads}..{4*heads})")
    rabbits = (feet - 2 * heads) // 2
    return heads - rabbits, rabbits


def meeting_time(distance: float, v1: float, v2: float, mode: str = "meet") -> float:
    """Hours until two travellers meet (meet) or the faster catches up (chase)."""
    if distance <= 0 or v1 <= 0 or v2 <= 0:
        raise ValueError("distance and speeds must be positive")
    if mode == "meet":
        return distance / (v1 + v2)
    if mode == "chase":
        if v1 == v2:
            raise ValueError("equal speeds never catch up")
        return distance / abs(v1 - v2)
    raise ValueError(f"unknown mode: {mode}")


def detect_template(topic: str, subject: str = "") -> str:
    t = topic + subject
    if any(k in t for k in ("鸡兔", "鸡和兔", "头和脚")):
        return "chicken-rabbit"
    if any(k in t for k in ("相遇", "追及", "行程", "相向", "同向")):
        return "meeting"
    if any(k in t for k in ("古诗", "诗词", *POEMS)):
        return "poetry"
    return "generic"


def slugify(text: str) -> str:
    s = re.sub(r"[^\w\u4e00-\u9fff-]+", "-", text.strip().lower()).strip("-")
    return s or "lesson"


_CSS = """
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;
background:linear-gradient(180deg,#8f1212 0,#c81e1e 220px,#fff3df 221px,#fff8ec);color:#2b1a12;overflow-x:hidden}
.wrap{max-width:620px;margin:0 auto;padding:0 14px 60px}header{color:#fff;text-align:center;padding:30px 6px 20px}
h1{font-size:clamp(28px,8vw,40px);margin:8px 0}.sub{color:#ffe9c9;line-height:1.65}
.card{background:#fff;border:1.5px solid #f3ddba;border-radius:20px;box-shadow:0 10px 30px rgba(143,18,18,.14);
padding:18px 16px;margin-bottom:14px}.card h2{margin:0 0 10px;font-size:20px}
.btn{appearance:none;border:0;cursor:pointer;font:inherit;font-weight:800;border-radius:999px;padding:13px 20px;min-height:48px;
background:linear-gradient(135deg,#e33224,#8f1212);color:#fff}.btn:active{transform:scale(.96)}
label{display:flex;justify-content:space-between;font-weight:800;margin:14px 0 6px}output{color:#c81e1e;font-size:18px}
input[type=range]{width:100%;height:34px;accent-color:#c81e1e}
.animals{display:flex;flex-wrap:wrap;gap:4px;justify-content:center;background:#fff6e5;border-radius:16px;padding:14px 8px;min-height:88px}
.animals span{font-size:30px}.answer{text-align:center;font-weight:900;color:#8f1212;background:#fff1f1;border-radius:14px;padding:12px;margin-top:12px;line-height:1.6}
.steps li{background:#f7fbff;border-left:5px solid #2f6fed;border-radius:10px;padding:10px 12px;margin:8px 0;line-height:1.65}
.opts{display:grid;grid-template-columns:1fr 1fr;gap:9px}.opts button{font:inherit;font-weight:800;font-size:17px;cursor:pointer;
background:#fff;border:2px solid #f3ddba;border-radius:14px;padding:14px 8px;min-height:56px}
.opts button.right{background:#e6f9f0;border-color:#1d9e75}.opts button.wrong{background:#ffecec;border-color:#f2a3a3}
.line{display:block;width:100%;font:inherit;cursor:pointer;background:#fffdf7;border:1.5px solid #f3ddba;border-radius:14px;
padding:13px;font-size:21px;letter-spacing:.12em;font-weight:700;margin:8px 0;text-align:center}
.note{background:#f7fbff;border-left:5px solid #f5b921;border-radius:10px;padding:12px;line-height:1.75}
footer{text-align:center;color:#7a5c4a;font-size:13px;line-height:1.8}
"""


def _page(title: str, subtitle: str, body: str, script: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{html.escape(title)} · EduSpark 互动微课</title><style>{_CSS}</style></head>
<body><div class="wrap">
<header><div style="font-size:30px">🏮 🧧 🏮</div><h1>{html.escape(title)}</h1>
<p class="sub">{html.escape(subtitle)}</p></header>
{body}
<footer>EduSpark 生成 · 纯前端离线可用 · 不收集任何数据</footer>
</div><script>{script}</script></body></html>
"""


def _chicken_rabbit(topic: str, heads: int, feet: int) -> str:
    chickens, rabbits = solve_chicken_rabbit(heads, feet)
    body = f"""
<div class="card"><h2>🐔🐰 拖一拖，看懂原理</h2>
<label>头数 <output id="hv">{heads} 只</output></label>
<input type="range" id="heads" min="4" max="24" value="{heads}">
<label>脚数 <output id="fv">{feet} 只</output></label>
<input type="range" id="feet" min="{2*heads}" max="{4*heads}" step="2" value="{feet}">
<div class="animals" id="grid"></div><div class="answer" id="ans"></div>
<ol class="steps" id="steps"></ol></div>"""
    script = """
const $=id=>document.getElementById(id);
function render(){let h=+$('heads').value,f=+$('feet').value;
 $('feet').min=2*h;$('feet').max=4*h;f=Math.min(4*h,Math.max(2*h,f));if(f%2)f++;$('feet').value=f;
 const r=(f-2*h)/2,c=h-r;$('hv').textContent=h+' 只';$('fv').textContent=f+' 只';
 $('grid').innerHTML=Array.from({length:c},()=>'<span>🐔</span>').join('')+
   Array.from({length:r},()=>'<span>🐰</span>').join('');
 $('ans').textContent='✅ 鸡 '+c+' 只，兔 '+r+' 只（验算 '+c+'×2+'+r+'×4='+f+' ✔）';
 $('steps').innerHTML='<li>假设全是鸡：'+h+'×2='+(2*h)+' 脚</li><li>多出的脚：'+f+'−'+(2*h)+'='+(f-2*h)+'</li>'+
  '<li>多脚÷2=兔：'+(f-2*h)+'÷2='+r+' 只</li><li>鸡='+h+'−'+r+'='+c+' 只。口诀：假设全是鸡，多脚除以二，得兔。</li>';}
$('heads').addEventListener('input',render);$('feet').addEventListener('input',render);render();
"""
    return _page(topic, f"经典例题：{heads} 个头、{feet} 只脚——答案鸡 {chickens} 只、兔 {rabbits} 只，拖动滑块自己验证。", body, script)


def _meeting(topic: str, distance: float, v1: float, v2: float) -> str:
    t = meeting_time(distance, v1, v2, "meet")
    body = f"""
<div class="card"><h2>🚗💨 相遇问题实验室</h2>
<label>距离 <output id="dv">{distance:g} km</output></label>
<input type="range" id="dist" min="100" max="600" step="20" value="{distance:g}">
<label>红车速度 <output id="v1v">{v1:g} km/h</output></label>
<input type="range" id="v1" min="20" max="120" step="5" value="{v1:g}">
<label>蓝车速度 <output id="v2v">{v2:g} km/h</output></label>
<input type="range" id="v2" min="20" max="120" step="5" value="{v2:g}">
<div class="answer" id="ans"></div>
<ol class="steps"><li>相向而行，每小时一共靠近「速度和」千米。</li>
<li>相遇时间 = 距离 ÷ 速度和。</li><li>拖动滑块，验证你的计算。</li></ol></div>"""
    script = """
const $=id=>document.getElementById(id);
function render(){const S=+$('dist').value,a=+$('v1').value,b=+$('v2').value;
 $('dv').textContent=S+' km';$('v1v').textContent=a+' km/h';$('v2v').textContent=b+' km/h';
 $('ans').textContent='🤝 相遇时间 = '+S+' ÷ ('+a+'+'+b+') = '+(S/(a+b)).toFixed(2)+' 小时';}
['dist','v1','v2'].forEach(id=>$(id).addEventListener('input',render));render();
"""
    return _page(topic, f"两地相距 {distance:g} km，红车 {v1:g} km/h、蓝车 {v2:g} km/h 相向而行，{t:.2f} 小时相遇。", body, script)


def _poetry(topic: str) -> str:
    name = next((k for k in POEMS if k in topic), "静夜思")
    author, lines, notes = POEMS[name]
    lines_html = "".join(
        f'<button class="line" data-note="{html.escape(n)}">{html.escape(l)}</button>'
        for l, n in zip(lines, notes))
    body = f"""
<div class="card"><h2>📜 《{name}》{author}</h2>{lines_html}
<div class="note" id="note">👆 点任意一句看白话讲解。</div>
<p><button class="btn" id="read">🔊 朗读全诗</button></p></div>"""
    script = f"""
const $=id=>document.getElementById(id);
document.querySelectorAll('.line').forEach(b=>b.addEventListener('click',()=>$('note').textContent='📖 '+b.textContent+'：'+b.dataset.note));
$('read').addEventListener('click',()=>{{if(!('speechSynthesis' in window))return;
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance({lines!r}.join('，'));
 u.lang='zh-CN';u.rate=.82;speechSynthesis.speak(u);}});
"""
    return _page(f"古诗《{name}》", "点句看讲解，听朗读跟读，背诵不再死记硬背。", body, script)


def _generic(topic: str, grade: int, points: list[str], question: str,
             answer: str, choices: list[str]) -> str:
    pts = points or [f"先说清「{topic}」到底在问什么", "把大问题拆成 2-3 个小步骤",
                     "每一步都问自己：为什么可以这样做", "最后用一道小题检验是否真懂"]
    steps = "".join(f"<li>{html.escape(p)}</li>" for p in pts)
    quiz = ""
    if question and answer:
        opts = choices or [answer]
        if answer not in opts:
            opts = [answer, *opts]
        buttons = "".join(
            f'<button data-ok="{1 if o == answer else 0}">{html.escape(o)}</button>' for o in opts)
        quiz = f"""<div class="card"><h2>🎯 闯关检验</h2><p style="font-size:19px;font-weight:800">{html.escape(question)}</p>
<div class="opts">{buttons}</div><p id="msg" style="font-weight:800"></p></div>"""
    body = f"""
<div class="card"><h2>💡 核心思路（{grade} 年级）</h2><ol class="steps">{steps}</ol>
<div class="note">家长陪练法：让孩子把每一步<b>讲给你听</b>，能讲清，才是真学会。讲不清的那一步，就是要补的漏洞。</div></div>
{quiz}"""
    script = """
document.querySelectorAll('.opts button').forEach(b=>b.addEventListener('click',()=>{
 const ok=b.dataset.ok==='1';b.className=ok?'right':'wrong';
 document.getElementById('msg').textContent=ok?'🎉 答对啦，这个知识点过关！':'差一点，回到上面第 2 步再想想 💪';}));
"""
    return _page(topic, "把错题变成实验室：拆步骤、讲原理、闯关检验。", body, script)


def render_lesson(topic: str, grade: int = 4, subject: str = "", template: str = "",
                  heads: int = 10, feet: int = 28, distance: float = 300,
                  v1: float = 60, v2: float = 40, points: list[str] | None = None,
                  question: str = "", answer: str = "", choices: list[str] | None = None) -> str:
    tpl = template or detect_template(topic, subject)
    if tpl not in TEMPLATES:
        raise ValueError(f"unknown template {tpl!r}; choose from {sorted(TEMPLATES)}")
    if tpl == "chicken-rabbit":
        return _chicken_rabbit(topic, heads, feet)
    if tpl == "meeting":
        return _meeting(topic, distance, v1, v2)
    if tpl == "poetry":
        return _poetry(topic)
    return _generic(topic, grade, points or [], question, answer, choices or [])


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="edu_spark", description="EduSpark interactive micro-lesson generator")
    ap.add_argument("--version", action="version", version=f"edu-spark {VERSION}")
    sub = ap.add_subparsers(dest="cmd", required=True)

    mk = sub.add_parser("make", help="generate a single-file interactive lesson")
    mk.add_argument("--topic", required=True, help='e.g. "鸡兔同笼" / "静夜思" / "分数加减法"')
    mk.add_argument("--grade", type=int, default=4)
    mk.add_argument("--subject", default="")
    mk.add_argument("--template", default="", choices=["", *TEMPLATES])
    mk.add_argument("--heads", type=int, default=10)
    mk.add_argument("--feet", type=int, default=28)
    mk.add_argument("--distance", type=float, default=300)
    mk.add_argument("--v1", type=float, default=60)
    mk.add_argument("--v2", type=float, default=40)
    mk.add_argument("--points", default="", help="semicolon-separated steps for generic lessons")
    mk.add_argument("--question", default="")
    mk.add_argument("--answer", default="")
    mk.add_argument("--choices", default="", help="comma-separated options")
    mk.add_argument("--out", default="", help="output HTML path (default: <topic>.html)")

    sub.add_parser("list", help="list lesson templates")
    sub.add_parser("doctor", help="runtime check")
    args = ap.parse_args(argv)

    if args.cmd == "list":
        for k, v in TEMPLATES.items():
            print(f"{k:16s} {v}")
        print("poems: " + "、".join(POEMS))
        return 0
    if args.cmd == "doctor":
        print(f"edu-spark {VERSION} · python {sys.version.split()[0]} · zero dependencies · offline OK")
        return 0

    try:
        page = render_lesson(
            args.topic, grade=args.grade, subject=args.subject, template=args.template,
            heads=args.heads, feet=args.feet, distance=args.distance, v1=args.v1, v2=args.v2,
            points=[p.strip() for p in re.split(r"[;；]", args.points) if p.strip()],
            question=args.question, answer=args.answer,
            choices=[c.strip() for c in re.split(r"[,，]", args.choices) if c.strip()])
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    out = Path(args.out or f"{slugify(args.topic)}.html")
    out.write_text(page, encoding="utf-8")
    print(f"✅ {out} ({len(page.encode())} bytes) — open it in any browser, or deploy to GitHub Pages.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

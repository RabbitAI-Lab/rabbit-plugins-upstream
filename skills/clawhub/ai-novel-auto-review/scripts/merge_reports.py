#!/usr/bin/env python3
"""合并逐章质检 JSON，生成 Markdown 质检报告。

用法:
    python merge_reports.py --input <chapters_dir> --out <report.md> [--title 书名]

输入目录下每个 C*.json 为「逐章质检核心提示词」的返回结果，
允许被 ```json 代码块包裹，脚本会自动剥离。
"""

import argparse
import json
import re
import sys
from pathlib import Path

SEVERITY_ORDER = {"S1": 0, "S2": 1, "S3": 2, "S4": 3}
DIMENSION_LABELS = [
    ("structure", "结构"),
    ("character", "人物"),
    ("consistency", "一致性"),
    ("language_ai_flavor", "语言AI味"),
    ("dialogue", "对话"),
    ("pov", "视角"),
    ("pacing", "节奏"),
    ("foreshadowing", "伏笔"),
    ("compliance_originality", "合规原创"),
]


def load_json(path: Path):
    text = path.read_text(encoding="utf-8-sig", errors="replace").strip()
    text = re.sub(r"^```[a-zA-Z]*\s*", "", text)
    text = re.sub(r"\s*```$", "", text).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            try:
                return json.loads(text[start:end + 1])
            except json.JSONDecodeError:
                pass
    print(f"[warn] 无法解析 JSON: {path}", file=sys.stderr)
    return None


def natural_key(p: Path):
    nums = re.findall(r"\d+", p.stem)
    return (int(nums[0]) if nums else 10**9, p.stem)


def norm_text(s: str) -> str:
    return re.sub(r"[\s，。、“”‘’！？；：,.!?;:()（）\[\]【】\"'—\-…]+", "", str(s or ""))


def cell(s, limit=60) -> str:
    text = str(s if s is not None else "").replace("\n", " ").replace("|", "／").strip()
    if len(text) > limit:
        text = text[:limit] + "…"
    return text or "—"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True, help="逐章质检 JSON 所在目录")
    ap.add_argument("--out", required=True, help="输出的 Markdown 报告路径")
    ap.add_argument("--title", default="", help="书名，用于报告标题")
    args = ap.parse_args()

    in_dir = Path(args.input).expanduser()
    if not in_dir.is_dir():
        print(f"[error] 目录不存在: {in_dir}", file=sys.stderr)
        return 1

    files = sorted([p for p in in_dir.glob("C*.json") if not p.name.endswith(".state.json")], key=natural_key)
    if not files:
        print(f"[error] {in_dir} 下没有 C*.json", file=sys.stderr)
        return 1

    chapters = []
    for p in files:
        data = load_json(p)
        if isinstance(data, dict):
            data.setdefault("chapter_id", p.stem)
            chapters.append(data)
        else:
            chapters.append({"chapter_id": p.stem, "_broken": True, "issues": []})

    title = args.title or "小说"
    lines = [f"# {title} 质检报告", ""]

    # 概览
    valid = [c for c in chapters if not c.get("_broken")]
    scores = [c.get("overall_score") for c in valid if isinstance(c.get("overall_score"), (int, float))]
    all_issues = []
    for c in chapters:
        for it in c.get("issues") or []:
            if isinstance(it, dict):
                item = dict(it)
                item["_chapter"] = c.get("chapter_id", "")
                all_issues.append(item)

    total_s1 = sum(1 for i in all_issues if str(i.get("severity", "")).startswith("S1"))
    total_s2 = sum(1 for i in all_issues if str(i.get("severity", "")).startswith("S2"))
    avg = round(sum(scores) / len(scores), 1) if scores else "—"
    lines += [
        "## 一、概览",
        "",
        f"- 章节数：{len(chapters)}（成功解析 {len(valid)}）",
        f"- 逐章均分：{avg}",
        f"- 问题总数：{len(all_issues)}（S1 {total_s1} 条 / S2 {total_s2} 条）",
        f"- 人工复核必看：S1、S2 全部条目，以及合规风险段落",
        "",
        "| 章节 | 总分 | 问题数 | S1 | S2 | 章末钩子 |",
        "|---|---:|---:|---:|---:|---|",
    ]
    for c in chapters:
        issues = c.get("issues") or []
        s1 = sum(1 for i in issues if isinstance(i, dict) and str(i.get("severity", "")).startswith("S1"))
        s2 = sum(1 for i in issues if isinstance(i, dict) and str(i.get("severity", "")).startswith("S2"))
        hook = c.get("chapter_hook") or {}
        hook_txt = "有" if hook.get("has_hook") else ("无" if hook else "—")
        if c.get("_broken"):
            lines.append(f"| {c.get('chapter_id')} | 解析失败 | — | — | — | — |")
            continue
        lines.append(
            f"| {c.get('chapter_id')} | {c.get('overall_score', '—')} | {len(issues)} | {s1} | {s2} | {hook_txt} |"
        )

    # 维度均分
    lines += ["", "## 二、维度均分", "", "| 维度 | 均分 |", "|---|---:|"]
    for key, label in DIMENSION_LABELS:
        vals = []
        for c in valid:
            ds = c.get("dimension_scores") or {}
            v = ds.get(key)
            if isinstance(v, (int, float)):
                vals.append(v)
        lines.append(f"| {label} | {round(sum(vals) / len(vals), 1) if vals else '—'} |")

    # 问题清单
    lines += ["", "## 三、问题清单（按严重级别）", ""]
    if not all_issues:
        lines.append("未发现带证据的问题，仍需人工抽检。")
    else:
        ordered = sorted(
            all_issues,
            key=lambda i: (SEVERITY_ORDER.get(str(i.get("severity", ""))[:2], 9), -float(i.get("confidence") or 0)),
        )
        lines += [
            "| 级别 | 章节 | 编号 | 类别 | 定位 | 原文证据 | 问题 | 修改建议 | 置信度 |",
            "|---|---|---|---|---|---|---|---|---:|",
        ]
        for i in ordered:
            lines.append(
                "| {sev} | {ch} | {id} | {cat} | {loc} | {ev} | {pb} | {fx} | {cf} |".format(
                    sev=cell(i.get("severity", "—"), 6),
                    ch=cell(i.get("_chapter"), 10),
                    id=cell(i.get("id"), 12),
                    cat=cell(i.get("category"), 16),
                    loc=cell(i.get("location"), 30),
                    ev=cell(i.get("evidence"), 40),
                    pb=cell(i.get("problem"), 80),
                    fx=cell(i.get("fix"), 80),
                    cf=cell(i.get("confidence"), 6),
                )
            )

    # 跨章重复问题
    groups = {}
    for i in all_issues:
        key = (str(i.get("category", "")), norm_text(i.get("problem"))[:24])
        groups.setdefault(key, []).append(i)
    repeated = {k: v for k, v in groups.items() if len({x["_chapter"] for x in v}) > 1}
    lines += ["", "## 四、跨章重复 / 系统性问题", ""]
    if not repeated:
        lines.append("未发现跨章重复问题。")
    else:
        for (cat, _), items in sorted(repeated.items(), key=lambda kv: -len(kv[1])):
            chs = "、".join(sorted({str(x["_chapter"]) for x in items}, key=len))
            lines.append(f"- [{cat}] 涉及 {chs}：{cell(items[0].get('problem'), 100)}（{len(items)} 处）")

    # 人工复核
    manual = [i for i in all_issues if str(i.get("severity", "")).startswith(("S1", "S2")) or i.get("manual_review")]
    lines += ["", "## 五、人工复核清单", ""]
    if not manual:
        lines.append("无强制复核条目；建议按 5% 比例随机抽检。")
    else:
        for i in manual:
            lines.append(
                f"- [{i.get('severity', '—')}] {i.get('_chapter', '')} {i.get('id', '')}："
                f"{cell(i.get('problem'), 80)} → {cell(i.get('fix'), 80)}"
            )

    # Top 优先级
    lines += ["", "## 六、Top 修改优先级", ""]
    prio = sorted(
        all_issues,
        key=lambda i: (SEVERITY_ORDER.get(str(i.get("severity", ""))[:2], 9), -float(i.get("confidence") or 0)),
    )[:10]
    if not prio:
        lines.append("无待修问题。")
    else:
        for n, i in enumerate(prio, 1):
            lines.append(f"{n}. [{i.get('severity', '—')}] {i.get('_chapter', '')}：{cell(i.get('problem'), 90)}")

    lines += [
        "",
        "---",
        "",
        "> 本报告为 AI 初筛结果，不能替代人工终审、查重工具和法律判断。S1/S2 与合规风险必须人工确认。",
        "",
    ]

    out = Path(args.out).expanduser()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines), encoding="utf-8")
    print(f"报告已生成: {out}（章节 {len(chapters)}，问题 {len(all_issues)}）")
    return 0


if __name__ == "__main__":
    sys.exit(main())

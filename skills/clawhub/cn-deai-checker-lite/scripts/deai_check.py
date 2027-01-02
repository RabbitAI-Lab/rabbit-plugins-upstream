#!/usr/bin/env python3
# 中文去AI味体检 Lite — zero-dependency Chinese AI-flavour checker.
# Reads a text file (or stdin), never writes to the input.
# Score: 100 = most natural, 0 = strongest AI flavour (or empty).
# Heuristic style check, not an AI-authorship detector.
from __future__ import annotations

import argparse
import html
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

CLICHES = [
    "值得注意的是", "需要注意的是", "综上所述", "总而言之", "总的来说",
    "不可否认", "毋庸置疑", "毫无疑问", "众所周知", "显而易见",
    "在当今社会", "在当今时代", "随着社会的发展", "随着科技的发展",
    "随着时代的发展", "发挥着重要作用", "具有重要意义", "至关重要",
    "深入探讨", "全面了解", "让我们一起", "让我们来", "从某种意义上说",
    "不言而喻", "由此可见", "与此同时", "在此基础上", "进一步来说",
    "换句话说", "也就是说", "不难发现", "可以说", "总的来看",
    "日益重要", "不可或缺", "举足轻重", "方方面面", "息息相关",
    "应运而生", "蓬勃发展", "日新月异", "层出不穷", "琳琅满目",
    "奠定了坚实的基础", "提供了有力支撑", "注入了新的活力",
    "开启了新的篇章", "迈出了重要一步",
]

EMPTY_WORDS = [
    "非常", "极其", "十分", "特别", "相当", "真的", "其实", "实际上",
    "某种程度上", "一定程度上", "各种各样", "丰富多彩", "多姿多彩",
    "意义非凡", "影响深远", "博大精深", "源远流长", "美不胜收",
    "令人叹为观止", "无与伦比", "独一无二", "前所未有", "史无前例",
    "完美", "极致", "卓越", "优秀", "美好", "幸福", "重要", "关键",
]

CONNECTORS = [
    "因此", "然而", "但是", "此外", "同时", "另外", "于是", "所以",
    "并且", "而且", "不过", "尽管", "虽然", "如果", "那么", "总之",
    "首先", "其次", "最后", "一方面", "另一方面", "不仅", "不但",
    "反而", "甚至", "尤其", "特别是", "例如", "比如", "换言之",
    "反之", "相反", "同样", "进而", "从而", "以便", "为了",
    "由于", "因为", "既然", "除非", "无论",
]

PUNCTUATION = "，。！？；：、…—·「」『』《》〈〉（）()“”‘’\"'!?;:,."
SENTENCE_SPLIT = re.compile(r"[。！？!?；;\n]+")
CLAUSE_SPLIT = re.compile(r"[，、；：,;:]+")


def _count_terms(text, terms):
    counts = {}
    for term in terms:
        n = text.count(term)
        if n:
            counts[term] = n
    return dict(sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])))


def _sentences(text):
    return [s.strip() for s in SENTENCE_SPLIT.split(text)
            if len(s.strip()) >= 2]


def _paragraphs(text):
    parts = re.split(r"\n\s*\n|\n", text)
    return [p.strip() for p in parts if len(p.strip()) >= 4]


def _opening(paragraph, width=4):
    cleaned = re.sub(r"^[\s#>\-*0-9０-９.、）)]+", "", paragraph)
    cleaned = re.sub(r"[，。！？；：、\s]", "", cleaned)
    return cleaned[:width]


def _repeated_openings(paragraphs):
    openings = [_opening(p) for p in paragraphs]
    openings = [o for o in openings if len(o) >= 2]
    return [
        {"opening": opening, "count": count}
        for opening, count in Counter(openings).most_common()
        if count >= 2
    ]


def _parallelism(text, sentences):
    hits = []
    frames = (
        ("首先-其次-最后三段式", ("首先", "其次", "最后")),
        ("第一-第二-第三枚举", ("第一", "第二", "第三")),
        ("一方面-另一方面对举", ("一方面", "另一方面")),
        ("不仅-而且递进", ("不仅", "而且")),
        ("既-又-还并列", ("既", "又", "还")),
    )
    for name, markers in frames:
        if all(m in text for m in markers):
            hits.append({"type": name, "count": 1})
    triad_lists = sum(1 for s in sentences if s.count("、") >= 2)
    if triad_lists:
        hits.append({"type": "顿号三项以上并列", "count": triad_lists})
    even_triads = 0
    for sent in sentences:
        clauses = [c.strip() for c in CLAUSE_SPLIT.split(sent)
                   if len(c.strip()) >= 4]
        if len(clauses) >= 3:
            lengths = [len(c) for c in clauses[:3]]
            if max(lengths) - min(lengths) <= 2:
                even_triads += 1
    if even_triads:
        hits.append({"type": "三短句等长排比", "count": even_triads})
    return hits


def _grade(score, has_content):
    if not has_content:
        return "无内容", "没有可体检的文字"
    if score >= 85:
        return "A", "很自然，AI 味很淡"
    if score >= 70:
        return "B", "基本自然，少量套话可清"
    if score >= 55:
        return "C", "有明显 AI 腔，建议改一轮"
    if score >= 40:
        return "D", "AI 味较重，套话与排比偏多"
    return "E", "AI 味很重，建议重写开头与结构"


def analyze(text):
    """Return the full report dict. Pure function; no I/O."""
    stripped = text.strip()
    char_count = len(re.sub(r"\s", "", stripped))
    sentences = _sentences(stripped)
    paragraphs = _paragraphs(stripped)
    has_content = char_count > 0 and bool(sentences)
    lengths = [len(re.sub(r"\s", "", s)) for s in sentences]
    if lengths:
        mean_len = sum(lengths) / len(lengths)
        variance = sum((x - mean_len) ** 2 for x in lengths) / len(lengths)
        stdev = math.sqrt(variance)
        cv = stdev / mean_len if mean_len else 0.0
    else:
        mean_len = variance = stdev = cv = 0.0
    cliches = _count_terms(stripped, CLICHES)
    empty_words = _count_terms(stripped, EMPTY_WORDS)
    connectors = _count_terms(stripped, CONNECTORS)
    cliche_total = sum(cliches.values())
    empty_total = sum(empty_words.values())
    connector_total = sum(connectors.values())
    punct_total = sum(1 for ch in stripped if ch in PUNCTUATION)

    def per_100(n):
        return round(n * 100 / char_count, 2) if char_count else 0.0

    def per_1000(n):
        return round(n * 1000 / char_count, 2) if char_count else 0.0

    repeated = _repeated_openings(paragraphs)
    repeated_extra = sum(item["count"] - 1 for item in repeated)
    parallelism = _parallelism(stripped, sentences)
    parallelism_total = sum(item["count"] for item in parallelism)

    deductions = []

    def deduct(points, reason):
        if points > 0:
            deductions.append(
                {"points": round(points, 1), "reason": reason})

    if has_content:
        deduct(min(32.0, per_1000(cliche_total) * 4.0),
               "套话/套语 %d 处（每千字 %s 处）"
               % (cliche_total, per_1000(cliche_total)))
        deduct(min(15.0, per_1000(empty_total) * 1.2),
               "空泛形容/程度词 %d 处（每千字 %s 处）"
               % (empty_total, per_1000(empty_total)))
        if len(lengths) >= 4 and cv < 0.25:
            deduct(15.0, "句长过于整齐（变异系数 %.2f），像模板生成" % cv)
        elif len(lengths) >= 4 and cv < 0.40:
            deduct(8.0, "句长偏整齐（变异系数 %.2f）" % cv)
        if mean_len > 45:
            deduct(10.0, "平均句长 %.1f 字，句子偏长偏绕" % mean_len)
        elif mean_len > 35:
            deduct(5.0, "平均句长 %.1f 字，略长" % mean_len)
        deduct(min(12.0, repeated_extra * 4.0),
               "段落重复开头 %d 处" % repeated_extra)
        deduct(min(12.0, parallelism_total * 3.0),
               "排比/三段式结构 %d 处" % parallelism_total)
        conn_density = per_100(connector_total)
        if conn_density > 2.5:
            deduct(10.0, "连接词密度 %s/百字，逻辑连接词过密" % conn_density)
        elif conn_density > 1.5:
            deduct(5.0, "连接词密度 %s/百字，略密" % conn_density)
        punct_density = per_100(punct_total)
        if punct_density > 18:
            deduct(5.0, "标点密度 %s/百字，断句过碎" % punct_density)
        elif 0 < punct_density < 3 and char_count > 200:
            deduct(5.0, "标点密度 %s/百字，长句缺少停顿" % punct_density)

    total_deduction = sum(d["points"] for d in deductions)
    if has_content:
        score = int(round(max(0.0, min(100.0, 100.0 - total_deduction))))
    else:
        score = 0
    grade, grade_label = _grade(score, has_content)

    suggestions = []
    if not has_content:
        suggestions.append("输入为空：请提供一段中文文本再体检。")
    else:
        for term, n in list(cliches.items())[:5]:
            suggestions.append(
                "删掉或换掉套话「%s」（出现 %d 次），直接说结论或换成具体事实。"
                % (term, n))
        for term, n in list(empty_words.items())[:3]:
            if n >= 2:
                suggestions.append(
                    "「%s」出现 %d 次：能删则删，或换成数字、例子、细节。"
                    % (term, n))
        if len(lengths) >= 4 and cv < 0.40:
            suggestions.append(
                "句长太整齐：把一两句拆成短句，再把相邻短句合并，长短交错。")
        if mean_len > 35:
            suggestions.append("平均句长偏长：在逗号处断句，一句只讲一件事。")
        for item in repeated[:3]:
            suggestions.append(
                "有 %d 段以「%s」开头：换开头角度（时间、场景、问题、数字）。"
                % (item["count"], item["opening"]))
        for item in parallelism:
            suggestions.append(
                "检出「%s」×%d：保留最有力的一项，其余改成叙述或删掉。"
                % (item["type"], item["count"]))
        if per_100(connector_total) > 1.5:
            suggestions.append(
                "连接词偏多：删掉一半「因此/然而/此外」，让句子自己承接。")
        if not suggestions:
            suggestions.append(
                "整体自然：通读一遍，删掉任何一句删了也不影响意思的话即可。")

    return {
        "score": score,
        "grade": grade,
        "grade_label": grade_label,
        "char_count": char_count,
        "sentence_count": len(sentences),
        "paragraph_count": len(paragraphs),
        "sentence_length": {
            "mean": round(mean_len, 2),
            "variance": round(variance, 2),
            "stdev": round(stdev, 2),
            "coefficient_of_variation": round(cv, 3),
            "min": min(lengths) if lengths else 0,
            "max": max(lengths) if lengths else 0,
        },
        "cliches": {"total": cliche_total,
                    "per_1000_chars": per_1000(cliche_total),
                    "terms": cliches},
        "empty_words": {"total": empty_total,
                        "per_1000_chars": per_1000(empty_total),
                        "terms": empty_words},
        "repeated_openings": repeated,
        "parallelism": parallelism,
        "punctuation": {"total": punct_total,
                        "per_100_chars": per_100(punct_total)},
        "connectors": {"total": connector_total,
                       "per_100_chars": per_100(connector_total),
                       "terms": connectors},
        "deductions": deductions,
        "suggestions": suggestions,
        "note": "启发式文风体检，不是 AI 作者鉴定；分数高表示读起来更自然。",
    }


def render_text(report):
    stats = report["sentence_length"]
    lines = [
        "中文去AI味体检 Lite",
        "=" * 32,
        "得分：%d / 100（%s 级 — %s）" % (
            report["score"], report["grade"], report["grade_label"]),
        "字数：%d　句子：%d　段落：%d" % (
            report["char_count"], report["sentence_count"],
            report["paragraph_count"]),
        "",
        "【句长】均值 %s 字，方差 %s，标准差 %s，变异系数 %s"
        "（最短 %s / 最长 %s）" % (
            stats["mean"], stats["variance"], stats["stdev"],
            stats["coefficient_of_variation"], stats["min"], stats["max"]),
    ]
    cliche_terms = "、".join(
        "%s×%d" % (k, v) for k, v in report["cliches"]["terms"].items())
    lines.append("【套话】共 %d 处（每千字 %s）%s" % (
        report["cliches"]["total"], report["cliches"]["per_1000_chars"],
        ": " + cliche_terms if cliche_terms else ""))
    empty_terms = "、".join(
        "%s×%d" % (k, v) for k, v in report["empty_words"]["terms"].items())
    lines.append("【空话词】共 %d 处（每千字 %s）%s" % (
        report["empty_words"]["total"],
        report["empty_words"]["per_1000_chars"],
        ": " + empty_terms if empty_terms else ""))
    lines.append("【段落重复开头】" + ("、".join(
        "「%s」×%d" % (i["opening"], i["count"])
        for i in report["repeated_openings"]) or "无"))
    lines.append("【排比/三段式】" + ("、".join(
        "%s×%d" % (i["type"], i["count"])
        for i in report["parallelism"]) or "无"))
    lines.append("【标点密度】%s / 百字（共 %d 个）" % (
        report["punctuation"]["per_100_chars"],
        report["punctuation"]["total"]))
    conn_terms = "、".join(
        "%s×%d" % (k, v)
        for k, v in list(report["connectors"]["terms"].items())[:8])
    lines.append("【连接词密度】%s / 百字（共 %d 个）%s" % (
        report["connectors"]["per_100_chars"],
        report["connectors"]["total"],
        ": " + conn_terms if conn_terms else ""))
    if report["deductions"]:
        lines += ["", "【扣分项】"]
        lines += ["- -%s 分：%s" % (d["points"], d["reason"])
                  for d in report["deductions"]]
    lines += ["", "【逐条改写建议】"]
    lines += ["%d. %s" % (i, s)
              for i, s in enumerate(report["suggestions"], 1)]
    lines += ["", report["note"]]
    return "\n".join(lines)


_HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>__TITLE__ · __SCORE__ 分</title>
<style>
body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
  background: #f4f5f7; margin: 0; padding: 24px; color: #1c1e21; }
.card { max-width: 560px; margin: 0 auto; background: #fff;
  border-radius: 16px; padding: 28px;
  box-shadow: 0 4px 24px rgba(0,0,0,.08); }
h1 { font-size: 20px; margin: 0 0 4px; }
.sub { color: #6b7280; font-size: 13px; margin-bottom: 20px; }
.ring { width: 140px; height: 140px; border-radius: 50%; margin: 0 auto 8px;
  background: conic-gradient(__COLOR__ __DEG__deg, #e5e7eb 0deg);
  display: flex; align-items: center; justify-content: center; }
.ring-inner { width: 112px; height: 112px; border-radius: 50%;
  background: #fff; display: flex; flex-direction: column;
  align-items: center; justify-content: center; }
.score { font-size: 40px; font-weight: 700; color: __COLOR__; line-height: 1; }
.grade { text-align: center; font-size: 15px; margin: 6px 0 18px; }
table { width: 100%; border-collapse: collapse; font-size: 14px; }
td { padding: 7px 4px; border-bottom: 1px solid #eef0f2; }
td:first-child { color: #6b7280; width: 42%; }
ul { font-size: 14px; line-height: 1.7; padding-left: 20px; }
.snippet { background: #f8f9fa; border-radius: 10px; padding: 12px 14px;
  font-size: 13px; color: #4b5563; white-space: pre-wrap;
  word-break: break-word; }
.foot { color: #9ca3af; font-size: 12px; text-align: center; margin-top: 18px; }
</style>
</head>
<body>
<div class="card">
<h1>__TITLE__</h1>
<div class="sub">分数越高，读起来越自然、AI 味越淡（启发式文风体检，非 AI 作者鉴定）</div>
<div class="ring"><div class="ring-inner">
<div class="score">__SCORE__</div><div>/ 100</div>
</div></div>
<div class="grade">__GRADE__ 级 — __GRADE_LABEL__</div>
<table>
<tr><td>字数 / 句子 / 段落</td><td>__COUNTS__</td></tr>
<tr><td>平均句长（方差）</td><td>__SENT_LEN__</td></tr>
<tr><td>套话（每千字）</td><td>__CLICHES__</td></tr>
<tr><td>命中的套话</td><td>__CLICHE_TERMS__</td></tr>
<tr><td>连接词密度</td><td>__CONN_DENSITY__ / 百字</td></tr>
<tr><td>标点密度</td><td>__PUNCT_DENSITY__ / 百字</td></tr>
</table>
<h2 style="font-size:16px">改写建议</h2>
<ul>__SUGGESTIONS__</ul>
__SNIPPET__
<div class="foot">中文去AI味体检 Lite · 本地生成，无外部请求</div>
</div>
</body>
</html>
"""


def render_html(report, source_text="", title="中文去AI味体检"):
    """Self-contained score card: inline CSS, zero external requests.

    All user-derived strings are HTML-escaped.
    """
    score = report["score"]
    if score >= 70:
        color = "#1a9e54"
    elif score >= 55:
        color = "#e08a00"
    else:
        color = "#d64541"
    snippet = html.escape(source_text.strip()[:160])
    suggestions = "".join(
        "<li>%s</li>" % html.escape(s) for s in report["suggestions"])
    cliche_terms = "、".join(
        "%s×%d" % (html.escape(k), v)
        for k, v in report["cliches"]["terms"].items()) or "无"
    stats = report["sentence_length"]
    values = {
        "__TITLE__": html.escape(title),
        "__SCORE__": str(score),
        "__COLOR__": color,
        "__DEG__": "%.1f" % (score * 3.6),
        "__GRADE__": html.escape(report["grade"]),
        "__GRADE_LABEL__": html.escape(report["grade_label"]),
        "__COUNTS__": "%d / %d / %d" % (
            report["char_count"], report["sentence_count"],
            report["paragraph_count"]),
        "__SENT_LEN__": "%s 字（%s）" % (stats["mean"], stats["variance"]),
        "__CLICHES__": "%d 处（%s）" % (
            report["cliches"]["total"],
            report["cliches"]["per_1000_chars"]),
        "__CLICHE_TERMS__": cliche_terms,
        "__CONN_DENSITY__": str(report["connectors"]["per_100_chars"]),
        "__PUNCT_DENSITY__": str(report["punctuation"]["per_100_chars"]),
        "__SUGGESTIONS__": suggestions,
        "__SNIPPET__": ('<div class="snippet">%s…</div>' % snippet
                        if snippet else ""),
    }
    page = _HTML_TEMPLATE
    for key, value in values.items():
        page = page.replace(key, value)
    return page


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="中文去AI味体检 Lite：套话/句长/排比/密度体检与 0-100 分")
    parser.add_argument(
        "file", nargs="?", default="-",
        help="文本文件路径；省略或用 - 表示从 stdin 读取（只读输入）")
    parser.add_argument("--json", action="store_true", help="输出 JSON 报告")
    parser.add_argument("--html", metavar="PATH",
                        help="生成可分享的自包含 HTML 分数卡到 PATH")
    parser.add_argument("--title", default="中文去AI味体检",
                        help="HTML 分数卡标题")
    args = parser.parse_args(argv)
    if args.file == "-":
        text = sys.stdin.read()
    else:
        try:
            text = Path(args.file).read_text(
                encoding="utf-8", errors="replace")
        except OSError as exc:
            print("无法读取输入文件：%s" % exc, file=sys.stderr)
            return 2
    report = analyze(text)
    if args.html:
        Path(args.html).write_text(
            render_html(report, text, title=args.title), encoding="utf-8")
        print("HTML 分数卡已生成：%s" % args.html, file=sys.stderr)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(render_text(report))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

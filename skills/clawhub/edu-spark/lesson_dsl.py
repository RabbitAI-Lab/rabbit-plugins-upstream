#!/usr/bin/env python3
"""Lesson DSL — the contract between AI and the interactive renderer.

AI (or a rule parser) never writes HTML. It emits a small JSON document:
template id + numeric params + steps. This module validates that document
against a whitelist, re-computes the answer with a deterministic solver,
and generates practice variants. A malformed or wrong DSL is rejected or
downgraded — it can never become arbitrary code in a child's browser.
"""
from __future__ import annotations

import math
from fractions import Fraction
from typing import Any

DSL_VERSION = 1

# template -> {subject, title, params: {name: (min, max, integer?)}}
TEMPLATE_SPECS: dict[str, dict[str, Any]] = {
    "chicken-rabbit": {"subject": "数学", "title": "鸡兔同笼",
                       "params": {"heads": (2, 60, True), "feet": (4, 240, True)}},
    "meeting": {"subject": "数学", "title": "行程相遇",
                "params": {"distance": (10, 2000, False), "v1": (1, 300, False), "v2": (1, 300, False)}},
    "fraction-add": {"subject": "数学", "title": "分数加减法",
                     "params": {"a": (0, 99, True), "b": (1, 99, True), "c": (0, 99, True),
                                "d": (1, 99, True), "sign": (-1, 1, True)}},
    "ratio-share": {"subject": "数学", "title": "按比例分配",
                    "params": {"total": (1, 100000, False), "p1": (1, 99, False), "p2": (1, 99, False)}},
    "rectangle-area": {"subject": "数学", "title": "长方形面积与周长",
                       "params": {"length": (1, 1000, False), "width": (1, 1000, False)}},
    "equation-balance": {"subject": "数学", "title": "一元一次方程",
                         "params": {"a": (1, 99, False), "b": (-999, 999, False), "c": (-999, 999, False)}},
    "poetry": {"subject": "语文", "title": "古诗剧场",
               "params": {"poem_index": (0, 2, True)}},
    "mental-pk": {"subject": "综合", "title": "口算/英语 PK",
                  "params": {"level": (1, 3, True), "seconds": (30, 120, True)}},
}

POEM_TITLES = ["元日", "静夜思", "望庐山瀑布"]


def _num(x: Any) -> bool:
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def solve(template: str, params: dict[str, Any]) -> dict[str, Any]:
    """Deterministic answer for a template. Raises ValueError if impossible."""
    p = params
    if template == "chicken-rabbit":
        heads, feet = int(p["heads"]), int(p["feet"])
        if feet % 2 or not (2 * heads <= feet <= 4 * heads):
            raise ValueError(f"feet={feet} impossible for heads={heads}")
        rabbits = (feet - 2 * heads) // 2
        return {"chickens": heads - rabbits, "rabbits": rabbits}
    if template == "meeting":
        t = p["distance"] / (p["v1"] + p["v2"])
        return {"hours": round(t, 4), "meet_from_start_km": round(p["v1"] * t, 4)}
    if template == "fraction-add":
        sign = 1 if p.get("sign", 1) >= 0 else -1
        r = Fraction(int(p["a"]), int(p["b"])) + sign * Fraction(int(p["c"]), int(p["d"]))
        return {"numerator": r.numerator, "denominator": r.denominator,
                "text": f"{r.numerator}/{r.denominator}" if r.denominator != 1 else str(r.numerator)}
    if template == "ratio-share":
        parts = p["p1"] + p["p2"]
        return {"share1": round(p["total"] * p["p1"] / parts, 4),
                "share2": round(p["total"] * p["p2"] / parts, 4)}
    if template == "rectangle-area":
        return {"area": round(p["length"] * p["width"], 4),
                "perimeter": round(2 * (p["length"] + p["width"]), 4)}
    if template == "equation-balance":
        if p["a"] == 0:
            raise ValueError("coefficient a must be non-zero")
        return {"x": round((p["c"] - p["b"]) / p["a"], 4)}
    if template == "poetry":
        return {"title": POEM_TITLES[int(p["poem_index"])]}
    if template == "mental-pk":
        return {"level": int(p["level"]), "seconds": int(p["seconds"])}
    raise ValueError(f"unknown template: {template}")


def validate_dsl(dsl: Any) -> list[str]:
    """Return a list of validation errors (empty = valid & answer verified)."""
    errs: list[str] = []
    if not isinstance(dsl, dict):
        return ["dsl must be an object"]
    if dsl.get("version") != DSL_VERSION:
        errs.append(f"version must be {DSL_VERSION}")
    tpl = dsl.get("template")
    if tpl not in TEMPLATE_SPECS:
        return errs + [f"unknown template: {tpl!r}"]
    params = dsl.get("params")
    if not isinstance(params, dict):
        return errs + ["params must be an object"]
    for name, (lo, hi, integer) in TEMPLATE_SPECS[tpl]["params"].items():
        v = params.get(name)
        if not _num(v):
            errs.append(f"param {name} missing or not a number")
        elif not (lo <= v <= hi):
            errs.append(f"param {name}={v} out of range {lo}..{hi}")
        elif integer and int(v) != v:
            errs.append(f"param {name} must be an integer")
    extra = set(params) - set(TEMPLATE_SPECS[tpl]["params"])
    if extra:
        errs.append(f"unexpected params: {sorted(extra)}")
    conf = dsl.get("confidence", 1)
    if not _num(conf) or not (0 <= conf <= 1):
        errs.append("confidence must be 0..1")
    if errs:
        return errs
    try:
        expected = solve(tpl, params)
    except (ValueError, ZeroDivisionError) as e:
        return [f"unsolvable: {e}"]
    claimed = dsl.get("answer")
    if claimed is not None and claimed != expected:
        errs.append(f"answer mismatch: claimed {claimed}, solver says {expected}")
    return errs


def _steps(template: str, p: dict[str, Any], ans: dict[str, Any]) -> list[dict[str, str]]:
    g = lambda k: p[k]  # noqa: E731
    if template == "chicken-rabbit":
        extra = g("feet") - 2 * g("heads")
        return [
            {"say": f"先假设 {g('heads')} 只全是鸡，一共 {2*g('heads')} 只脚。", "highlight": "params"},
            {"say": f"实际多出 {extra} 只脚。把一只鸡换成兔，脚多 2 只。", "highlight": "stage"},
            {"say": f"多出的脚除以 2，兔子有 {ans['rabbits']} 只，鸡有 {ans['chickens']} 只。", "highlight": "answer"},
        ]
    if template == "meeting":
        return [
            {"say": f"相向而行，每小时一共靠近 {g('v1')}+{g('v2')}={g('v1')+g('v2')} 千米。", "highlight": "params"},
            {"say": f"相遇时间 = 距离 ÷ 速度和 = {g('distance')} ÷ {g('v1')+g('v2')}。", "highlight": "stage"},
            {"say": f"大约 {ans['hours']} 小时相遇，离出发点约 {ans['meet_from_start_km']} 千米。", "highlight": "answer"},
        ]
    if template == "fraction-add":
        op = "+" if p.get("sign", 1) >= 0 else "−"
        return [
            {"say": "分母不同不能直接加减，先通分，找最小公倍数。", "highlight": "params"},
            {"say": f"通分后分子再{op}，分母保持不变。", "highlight": "stage"},
            {"say": f"最后约分，答案是 {ans['text']}。", "highlight": "answer"},
        ]
    if template == "ratio-share":
        return [
            {"say": f"先算总份数：{g('p1')}+{g('p2')}={g('p1')+g('p2')} 份。", "highlight": "params"},
            {"say": "每份是多少，再乘各自的份数。", "highlight": "stage"},
            {"say": f"两份分别是 {ans['share1']} 和 {ans['share2']}。", "highlight": "answer"},
        ]
    if template == "rectangle-area":
        return [
            {"say": "面积 = 长 × 宽，想一想每行摆几个、摆几行。", "highlight": "params"},
            {"say": "周长 =（长 + 宽）× 2，是围一圈的长度。", "highlight": "stage"},
            {"say": f"面积 {ans['area']}，周长 {ans['perimeter']}。", "highlight": "answer"},
        ]
    if template == "equation-balance":
        return [
            {"say": "方程像天平，两边同时做同样的事，天平不倾斜。", "highlight": "params"},
            {"say": f"先把常数 {g('b')} 移到右边，再两边同除以 {g('a')}。", "highlight": "stage"},
            {"say": f"解得 x = {ans['x']}，代回去验算一下。", "highlight": "answer"},
        ]
    if template == "poetry":
        return [{"say": f"打开《{ans['title']}》剧场，点每一句看讲解，听朗读跟读。", "highlight": "stage"}]
    return [{"say": "60 秒轮流答题，答对加分，连对有奖励。", "highlight": "stage"}]


def _variants(template: str, p: dict[str, Any]) -> list[dict[str, Any]]:
    """Deterministic practice variants (举一反三), all solver-verified."""
    out: list[dict[str, Any]] = []
    try:
        if template == "chicken-rabbit":
            for dh, dr in [(2, 1), (-2, 1), (5, 2)]:
                h = int(p["heads"]) + dh
                r = max(0, min(h, solve(template, p)["rabbits"] + dr))
                out.append({"heads": h, "feet": 2 * h + 2 * r})
        elif template == "meeting":
            for f in (1.5, 0.5, 2):
                out.append({"distance": round(p["distance"] * f), "v1": p["v1"], "v2": p["v2"]})
        elif template == "fraction-add":
            out = [{"a": 1, "b": 2, "c": 1, "d": 4, "sign": 1},
                   {"a": 3, "b": 4, "c": 1, "d": 6, "sign": 1},
                   {"a": 5, "b": 6, "c": 1, "d": 3, "sign": -1}]
        elif template == "ratio-share":
            out = [{"total": p["total"] * 2, "p1": p["p1"], "p2": p["p2"]},
                   {"total": 90, "p1": 2, "p2": 1}, {"total": 120, "p1": 3, "p2": 2}]
        elif template == "rectangle-area":
            out = [{"length": p["length"] + 2, "width": p["width"]},
                   {"length": p["length"], "width": p["width"] + 3},
                   {"length": 10, "width": 6}]
        elif template == "equation-balance":
            out = [{"a": p["a"], "b": p["b"] + 3, "c": p["c"] + 3},
                   {"a": 2, "b": 5, "c": 17}, {"a": 3, "b": -4, "c": 11}]
        elif template == "poetry":
            out = [{"poem_index": (int(p["poem_index"]) + i) % 3} for i in (1, 2)]
        elif template == "mental-pk":
            out = [{"level": min(3, int(p["level"]) + 1), "seconds": 60}]
    except (ValueError, KeyError):
        return []
    verified = []
    for v in out:
        try:
            solve(template, v)
            verified.append(v)
        except (ValueError, ZeroDivisionError):
            pass
    return verified


def make_lesson(template: str, params: dict[str, Any], grade: int = 4,
                confidence: float = 1.0, source_text: str = "") -> dict[str, Any]:
    """Build a validated Lesson DSL document (answer solver-computed)."""
    if template not in TEMPLATE_SPECS:
        raise ValueError(f"unknown template: {template}")
    spec = TEMPLATE_SPECS[template]
    answer = solve(template, params)
    dsl = {
        "version": DSL_VERSION,
        "subject": spec["subject"],
        "grade": grade,
        "title": spec["title"],
        "template": template,
        "params": params,
        "steps": _steps(template, params, answer),
        "answer": answer,
        "variants": _variants(template, params),
        "confidence": confidence,
        "source_text": source_text[:500],
        "needs_parent_check": confidence < 0.75,
    }
    errs = validate_dsl(dsl)
    if errs:
        raise ValueError("; ".join(errs))
    return dsl

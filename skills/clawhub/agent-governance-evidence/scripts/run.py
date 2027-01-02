"""BJ-ST-05 Alpha | wuwenbin | offline only"""
import json
import sys
from pathlib import Path
from decimal import Decimal
from datetime import datetime


def check(ok):
    if not ok:
        raise ValueError()


def text(s):
    check(isinstance(s, str) and s.strip() and len(s) <= 600 and s.isprintable())
    return s


def unique(pairs):
    obj = dict(pairs)
    check(len(obj) == len(pairs))
    return obj


def run(d):
    result = ["BJ-ST-05 · " + text(d["case"])]
    refs = d["evidence"]
    check(isinstance(refs, dict) and len(refs) <= 100)
    for k, v in refs.items():
        text(k)
        text(v)
    actions = {"最小权限":"请系统管理员核对授权范围与实际权限",
               "高影响操作审批":"请审批人提供与任务编号关联的工单",
               "任务可追溯":"请运行负责人核对操作者、时间及结果",
               "人工停用":"请值班人提供停用时间和结果",
               "回退演练":"请维护人提供隔离演练记录和恢复结果"}
    controls = d["controls"]
    check(controls.keys() == actions.keys())
    groups = {"发现偏差":[], "待核":[], "有记录":[]}
    for k, action in actions.items():
        check(isinstance(controls[k], list))
        status, ref = controls[k]
        check(status in groups and (ref in refs or (ref is None and status == "待核")))
        source = "未提供" if ref is None else f"[{ref}] {refs[ref]}"
        groups[status].append(f"{k} · {source} · {action}")
    for state, items in groups.items():
        result.extend([f"{state} {len(items)} 项", *items])
    result.append("按录入状态汇总。有记录不等于有效，待核不等于违规。")
    return result


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        if sys.argv[1:] == ["--stdin"]:
            raw = sys.stdin.buffer.read(65537)
        else:
            check(len(sys.argv) == 1)
            raw = (Path(__file__).resolve().parent.parent / "assets/demo.json").read_bytes()
        check(len(raw) <= 65536)
        data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique,
                          parse_float=Decimal)
        output = run(data)
    except (KeyError, TypeError, OSError, ValueError, ArithmeticError, RecursionError, AttributeError):
        sys.exit("Invalid input. Check assets/demo.json and README.md (64 KiB maximum).")
    print("\n".join(output))

"""BJ-ST-02 Alpha | wuwenbin | offline only"""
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
    result = ["BJ-ST-02 · " + text(d["case"])]
    refs = d["evidence"]
    check(isinstance(refs, dict) and len(refs) <= 100)
    for k, v in refs.items():
        text(k)
        text(v)
    last = -1
    events = d["events"]
    check(isinstance(events, list) and 1 <= len(events) <= 100)
    for row in events:
        check(isinstance(row, list))
        t, fact, key = row
        clock = datetime.strptime(t, "%H:%M")
        now = clock.hour*60+clock.minute
        check(t == clock.strftime("%H:%M") and now >= last and key in refs)
        last = now
        result.append(f"{t} {text(fact)} [{key}] {refs[key]}")
    result.append(f"总计 {len(events)} 条，按输入展示，不推定原因或承保。")
    result.append("待核：事件归因、第三方依赖、合同触发条件、等待期、免责、通知时限、费用凭据。")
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

"""BJ-ST-03 Alpha | wuwenbin | offline only"""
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
    result = ["BJ-ST-03 · " + text(d["case"])]
    def amount(x):
        check(type(x) in (Decimal, int))
        v = Decimal(x)
        check(v.is_finite() and 0 <= v <= 10**12 and -2 <= v.as_tuple().exponent <= 12)
        return v

    a, b, extra = [amount(d[k]) for k in ("expected", "actual", "extra")]
    result.append(text(d["basis"]))
    rows = d["scenarios"]
    check(isinstance(rows, list) and 1 <= len(rows) <= 50)
    seen = set()
    for row in rows:
        name = text(row["name"])
        check(name not in seen)
        seen.add(name)
        back, saved = amount(row["recovered"]), amount(row["avoided"])
        check(back + saved <= a-b)
        total = a-b-back-saved+extra
        result.append(f"{name}：{a:,.2f} − {b:,.2f} − {back:,.2f} − {saved:,.2f} + {extra:,.2f} = {total:,.2f} 元")
    result.append(f"共 {len(rows)} 种情景。非实际损失认定或保险赔款。")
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

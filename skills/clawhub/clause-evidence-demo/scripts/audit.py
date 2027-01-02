"""Offline evidence check for a single synthetic record."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "assets"


def read(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


def audit(record, raw):
    labels = read("fields.json")
    if hashlib.sha256(raw).hexdigest() != record["sha256"]:
        raise ValueError("文件指纹不匹配")
    pages = raw.decode("utf-8").split("\f")
    facts = record["facts"]
    if facts.keys() != labels.keys():
        raise ValueError("字段集合不符")
    result = []
    for key, label in labels.items():
        f = facts[key]
        if f["state"] in ("冲突", "未定位", "待复核"):
            if len(f) != 1:
                raise ValueError(label + " 未决状态夹带数据")
            result.append((label, f["state"]))
            continue
        if set(f) != {"state", "page", "quote", "value"} or f["state"] != "已录入":
            raise ValueError(label + " 状态或结构错误")
        v, p = f["value"], f["page"]
        if key in ("wait", "count"):
            if type(v) is not int or v < int(key == "count"):
                raise ValueError(label + " 非法数字")
        elif not isinstance(v, str) or not v.strip():
            raise ValueError(label + " 非法文本")
        expected = f"{label}：{v}。"
        if (type(p) is not int or not 1 <= p <= len(pages)
                or f["quote"] != expected or expected not in pages[p-1].splitlines()):
            raise ValueError(label + " 原文行、字段值或页码不符")
        result.append((label, f"第{p}页 · 字面匹配"))
    return result


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        result = audit(read("sample.json"), (ROOT / "source.txt").read_bytes())
    except (KeyError, TypeError, OSError, ValueError) as err:
        sys.exit("Evidence check failed: " + ascii(str(err)))
    for item in result:
        print(*item)
    matched = sum(status.endswith("字面匹配") for _, status in result)
    print(f"BJ-ST-01 | total={len(result)} matched={matched} unresolved={len(result)-matched}")

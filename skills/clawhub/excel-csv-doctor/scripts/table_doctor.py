#!/usr/bin/env python3
"""Table Doctor: zero-dependency CSV/TSV health check, cleaning, HTML report.

Usage:
  python3 table_doctor.py check  input.csv
  python3 table_doctor.py clean  input.csv [-o cleaned.csv] [--overwrite]
  python3 table_doctor.py report input.csv [-o report.html] [--overwrite]

.xlsx is intentionally NOT parsed here (zero-dependency constraint).
Save the sheet as CSV first, or let the agent use an available xlsx library.
All processing is local; nothing is uploaded.
"""
from __future__ import annotations

import argparse
import csv
import html
import io
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path

ENCODINGS = ("utf-8-sig", "gb18030", "gbk", "big5", "latin-1")
AMOUNT_RE = re.compile(r"^[¥￥$€£]?\s*-?[\d][\d,]*(\.\d+)?\s*(元|CNY|USD)?$", re.I)
CURRENCY_RE = re.compile(r"[¥￥$€£]|元|CNY|USD", re.I)
DATE_PATTERNS = [
    ("YYYY-MM-DD", re.compile(r"^(\d{4})-(\d{1,2})-(\d{1,2})$")),
    ("YYYY/MM/DD", re.compile(r"^(\d{4})/(\d{1,2})/(\d{1,2})$")),
    ("YYYY.MM.DD", re.compile(r"^(\d{4})\.(\d{1,2})\.(\d{1,2})$")),
    ("YYYY年M月D日", re.compile(r"^(\d{4})年(\d{1,2})月(\d{1,2})日?$")),
    ("YYYYMMDD", re.compile(r"^(\d{4})(\d{2})(\d{2})$")),
]


def decode_bytes(raw: bytes) -> tuple[str, str]:
    """Decode trying common encodings; utf-8-sig first so BOM is stripped."""
    for enc in ENCODINGS:
        try:
            return raw.decode(enc), enc
        except (UnicodeDecodeError, LookupError):
            continue
    return raw.decode("utf-8", errors="replace"), "utf-8(replace)"


def detect_delimiter(text: str, suffix: str) -> str:
    if suffix == ".tsv":
        return "\t"
    sample = "\n".join(text.splitlines()[:20])
    try:
        return csv.Sniffer().sniff(sample, delimiters=",\t;|").delimiter
    except csv.Error:
        counts = {d: sample.count(d) for d in ",\t;|"}
        best = max(counts, key=counts.get)
        return best if counts[best] else ","


def read_table(path: Path) -> tuple[list[str], list[list[str]], dict]:
    if path.suffix.lower() in {".xlsx", ".xls", ".xlsm"}:
        raise SystemExit(
            "xlsx/xls not parsed by this zero-dependency script. "
            "Save the sheet as CSV (File > Save As > CSV UTF-8) and retry, "
            "or ask the agent to convert it with an available library first."
        )
    raw = path.read_bytes()
    text, encoding = decode_bytes(raw)
    delimiter = detect_delimiter(text, path.suffix.lower())
    rows = list(csv.reader(io.StringIO(text), delimiter=delimiter))
    # Drop fully-empty trailing rows for analysis (counted separately in check).
    header = rows[0] if rows else []
    width = len(header)
    data = []
    for r in rows[1:]:
        data.append((r + [""] * width)[:width] if width else r)
    meta = {"encoding": encoding, "delimiter": delimiter, "bytes": len(raw)}
    return [h.strip() for h in header], data, meta


def parse_date(value: str) -> tuple[date, str] | None:
    v = value.strip()
    for name, pat in DATE_PATTERNS:
        m = pat.match(v)
        if m:
            try:
                return date(int(m.group(1)), int(m.group(2)), int(m.group(3))), name
            except ValueError:
                return None
    return None


def parse_amount(value: str) -> float | None:
    v = value.strip()
    if not AMOUNT_RE.match(v):
        return None
    cleaned = CURRENCY_RE.sub("", v).replace(",", "").strip()
    try:
        return float(cleaned)
    except ValueError:
        return None


def infer_type(values: list[str]) -> str:
    vals = [v.strip() for v in values if v.strip()]
    if not vals:
        return "empty"
    def frac(pred):
        return sum(1 for v in vals if pred(v)) / len(vals)
    if frac(lambda v: parse_date(v) is not None) >= 0.8:
        return "date"
    if frac(lambda v: bool(re.fullmatch(r"-?\d+", v))) >= 0.8:
        return "integer"
    if frac(lambda v: parse_amount(v) is not None) >= 0.8:
        # Distinguish money-like from plain decimals.
        if any(CURRENCY_RE.search(v) or "," in v for v in vals):
            return "amount"
        return "number"
    return "text"


def quantile(sorted_vals: list[float], q: float) -> float:
    if not sorted_vals:
        return 0.0
    pos = (len(sorted_vals) - 1) * q
    lo, hi = int(pos), min(int(pos) + 1, len(sorted_vals) - 1)
    return sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (pos - lo)


def analyze(header: list[str], data: list[list[str]]) -> dict:
    blank = sum(1 for r in data if not any(c.strip() for c in r))
    seen, dup = set(), 0
    for r in data:
        key = tuple(c.strip() for c in r)
        if key in seen and any(key):
            dup += 1
        seen.add(key)
    columns = []
    for i, name in enumerate(header):
        values = [r[i] if i < len(r) else "" for r in data]
        non_empty = [v.strip() for v in values if v.strip()]
        col_type = infer_type(values)
        col = {
            "name": name or f"(col {i + 1})",
            "type": col_type,
            "empty_rate": (len(values) - len(non_empty)) / len(values) if values else 0.0,
            "unique": len(set(non_empty)),
            "examples": list(dict.fromkeys(non_empty))[:3],
        }
        if col_type in {"integer", "number", "amount"}:
            nums = sorted(n for n in (parse_amount(v) for v in non_empty) if n is not None)
            if nums:
                q1, q3 = quantile(nums, 0.25), quantile(nums, 0.75)
                iqr = q3 - q1
                lo, hi = q1 - 1.5 * iqr, q3 + 1.5 * iqr
                outliers = [n for n in nums if n < lo or n > hi] if iqr else []
                col.update(min=nums[0], max=nums[-1],
                           mean=sum(nums) / len(nums), outlier_count=len(outliers),
                           outlier_examples=outliers[:5])
            if col_type == "amount":
                styles = Counter()
                for v in non_empty:
                    styles["currency-symbol" if CURRENCY_RE.search(v) else
                           "thousand-separator" if "," in v else "plain"] += 1
                col["amount_styles"] = dict(styles)
        if col_type == "date":
            formats = Counter()
            for v in non_empty:
                parsed = parse_date(v)
                formats[parsed[1] if parsed else "unparseable"] += 1
            col["date_formats"] = dict(formats)
        columns.append(col)
    return {"rows": len(data), "cols": len(header), "blank_rows": blank,
            "duplicate_rows": dup, "columns": columns}


def normalize_cell(value: str) -> str:
    v = value.strip()
    if not v:
        return ""
    parsed_date = parse_date(v)
    if parsed_date:
        return parsed_date[0].isoformat()
    if CURRENCY_RE.search(v) or ("," in v and AMOUNT_RE.match(v)):
        amount = parse_amount(v)
        if amount is not None:
            return str(int(amount)) if amount == int(amount) else f"{amount:.2f}".rstrip("0").rstrip(".")
    return v


def clean_rows(data: list[list[str]]) -> tuple[list[list[str]], dict]:
    out, seen = [], set()
    stats = {"blank_removed": 0, "duplicates_removed": 0, "cells_normalized": 0}
    for r in data:
        cleaned = [normalize_cell(c) for c in r]
        stats["cells_normalized"] += sum(1 for a, b in zip(r, cleaned) if a != b)
        if not any(cleaned):
            stats["blank_removed"] += 1
            continue
        key = tuple(cleaned)
        if key in seen:
            stats["duplicates_removed"] += 1
            continue
        seen.add(key)
        out.append(cleaned)
    return out, stats


def format_check(header, data, meta, result) -> str:
    lines = [
        f"Encoding: {meta['encoding']} | Delimiter: {meta['delimiter']!r} | Bytes: {meta['bytes']}",
        f"Rows (data): {result['rows']} | Columns: {result['cols']} | "
        f"Blank rows: {result['blank_rows']} | Duplicate rows: {result['duplicate_rows']}",
        "",
    ]
    for col in result["columns"]:
        line = (f"- {col['name']}: type={col['type']}, empty={col['empty_rate']:.1%}, "
                f"unique={col['unique']}, examples={col['examples']}")
        if "mean" in col:
            line += (f", min={col['min']}, max={col['max']}, mean={col['mean']:.2f}, "
                     f"IQR outliers={col['outlier_count']} {col['outlier_examples']}")
        if "amount_styles" in col and len(col["amount_styles"]) > 1:
            line += f", INCONSISTENT amount formats: {col['amount_styles']}"
        if "date_formats" in col and len(col["date_formats"]) > 1:
            line += f", INCONSISTENT date formats: {col['date_formats']}"
        lines.append(line)
    return "\n".join(lines)


def render_html(path: Path, header, data, meta, result) -> str:
    e = html.escape
    rows_html = []
    for col in result["columns"]:
        notes = []
        if col.get("outlier_count"):
            notes.append(f"IQR outliers: {col['outlier_count']} {col['outlier_examples']}")
        if len(col.get("amount_styles", {})) > 1:
            notes.append(f"Amount formats: {col['amount_styles']}")
        if len(col.get("date_formats", {})) > 1:
            notes.append(f"Date formats: {col['date_formats']}")
        rows_html.append(
            f"<tr><td>{e(col['name'])}</td><td>{e(col['type'])}</td>"
            f"<td>{col['empty_rate']:.1%}</td><td>{col['unique']}</td>"
            f"<td>{e(', '.join(col['examples']))}</td><td>{e('; '.join(notes))}</td></tr>")
    preview = "".join(
        "<tr>" + "".join(f"<td>{e(c)}</td>" for c in r) + "</tr>" for r in data[:10])
    head = "".join(f"<th>{e(h)}</th>" for h in header)
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<title>Table Doctor Report — {e(path.name)}</title>
<style>body{{font-family:system-ui,sans-serif;margin:2rem;color:#222}}
table{{border-collapse:collapse;margin:1rem 0}}th,td{{border:1px solid #ccc;padding:.4rem .6rem;text-align:left}}
th{{background:#f3f4f6}}</style></head><body>
<h1>表格体检报告 / Table Health Report</h1>
<p>File: {e(path.name)} | Encoding: {e(meta['encoding'])} | Delimiter: {e(repr(meta['delimiter']))}</p>
<p>Rows: {result['rows']} | Columns: {result['cols']} | Blank rows: {result['blank_rows']} |
Duplicate rows: {result['duplicate_rows']}</p>
<table><tr><th>Column</th><th>Type</th><th>Empty</th><th>Unique</th><th>Examples</th><th>Notes</th></tr>
{''.join(rows_html)}</table>
<h2>Preview (first 10 rows)</h2>
<table><tr>{head}</tr>{preview}</table>
<p>Generated locally by table_doctor.py. No data was uploaded.</p>
</body></html>
"""


def resolve_output(src: Path, out: str | None, suffix: str, overwrite: bool) -> Path:
    dest = Path(out) if out else src.with_name(src.stem + suffix)
    if dest.resolve() == src.resolve() and not overwrite:
        raise SystemExit("Refusing to overwrite the input file. Choose -o or pass --overwrite.")
    if dest.exists() and not overwrite:
        raise SystemExit(f"Output already exists: {dest}. Pass --overwrite to replace it.")
    return dest


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    for name in ("check", "clean", "report"):
        p = sub.add_parser(name)
        p.add_argument("input")
        if name != "check":
            p.add_argument("-o", "--output")
            p.add_argument("--overwrite", action="store_true")
    args = parser.parse_args(argv)
    src = Path(args.input)
    if not src.is_file():
        raise SystemExit(f"Input not found: {src}")
    header, data, meta = read_table(src)
    result = analyze(header, data)
    if args.cmd == "check":
        print(format_check(header, data, meta, result))
    elif args.cmd == "clean":
        dest = resolve_output(src, args.output, ".cleaned.csv", args.overwrite)
        cleaned, stats = clean_rows(data)
        with dest.open("w", newline="", encoding="utf-8-sig") as f:
            writer = csv.writer(f)
            writer.writerow(header)
            writer.writerows(cleaned)
        print(f"Wrote {dest}: {len(cleaned)} rows kept, "
              f"{stats['blank_removed']} blank removed, "
              f"{stats['duplicates_removed']} duplicates removed, "
              f"{stats['cells_normalized']} cells normalized.")
    else:
        dest = resolve_output(src, args.output, ".report.html", args.overwrite)
        dest.write_text(render_html(src, header, data, meta, result), encoding="utf-8")
        print(f"Wrote {dest}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

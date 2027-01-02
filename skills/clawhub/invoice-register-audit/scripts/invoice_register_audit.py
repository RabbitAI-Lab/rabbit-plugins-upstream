#!/usr/bin/env python3
import csv
import io
import sys
from decimal import Decimal, InvalidOperation
from pathlib import Path

REQUIRED = ["发票号码", "开票方", "金额", "税额", "价税合计"]


def fail(msg):
    print(f"错误：{msg}", file=sys.stderr)
    sys.exit(2)


def read_text(path):
    try:
        data = Path(path).read_bytes()
    except OSError as e:
        fail(f"无法读取输入文件：{e}")
    for enc in ("utf-8-sig", "gb18030"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    fail("无法识别文件编码，请使用 UTF-8 或 GB18030")


def dec(value):
    value = (value or "").strip()
    if value == "":
        return Decimal("0")
    try:
        return Decimal(value)
    except InvalidOperation:
        fail(f"金额格式无效：{value}")


def fmt(value):
    return f"{value:.2f}"


def main():
    if len(sys.argv) != 2:
        fail("用法：python3 scripts/invoice_register_audit.py INPUT")

    text = read_text(sys.argv[1])
    reader = csv.DictReader(io.StringIO(text))
    if reader.fieldnames is None:
        fail("输入文件为空或不是有效 CSV")

    reader.fieldnames = [h.strip() for h in reader.fieldnames]
    missing = [c for c in REQUIRED if c not in reader.fieldnames]
    if missing:
        fail("缺少必需列：" + "、".join(missing))

    seen = {}
    duplicates = []
    mismatches = []
    summary = []
    total_amount = Decimal("0")
    total_tax = Decimal("0")
    total_gross = Decimal("0")
    count = 0

    for row_no, row in enumerate(reader, start=2):
        inv = (row.get("发票号码") or "").strip()
        seller = (row.get("开票方") or "").strip()
        amount = dec(row.get("金额"))
        tax = dec(row.get("税额"))
        gross = dec(row.get("价税合计"))

        diff = abs(amount + tax - gross)
        if diff > Decimal("0.01"):
            mismatches.append((row_no, inv, amount, tax, gross, diff))

        if inv:
            if inv in seen:
                duplicates.append((row_no, inv, seen[inv]))
                continue
            seen[inv] = row_no

        summary.append((row_no, inv, seller, amount, tax, gross))
        total_amount += amount
        total_tax += tax
        total_gross += gross
        count += 1

    print("重复发票:")
    if duplicates:
        for row_no, inv, first in duplicates:
            print(f"  第{row_no}行 发票号码 {inv} 重复（首次出现在第{first}行）")
    else:
        print("  无")

    print("金额不一致:")
    if mismatches:
        for row_no, inv, amount, tax, gross, diff in mismatches:
            label = inv if inv else "（缺失）"
            print(
                f"  第{row_no}行 发票号码 {label} "
                f"金额+税额={fmt(amount + tax)}，价税合计={fmt(gross)}，差额={fmt(diff)}"
            )
    else:
        print("  无")

    print("发票汇总:")
    if summary:
        for row_no, inv, seller, amount, tax, gross in summary:
            label = inv if inv else "（缺失）"
            print(
                f"  第{row_no}行 发票号码 {label} 开票方 {seller} "
                f"金额={fmt(amount)} 税额={fmt(tax)} 价税合计={fmt(gross)}"
            )
    else:
        print("  无")

    print("合计:")
    print(f"  发票张数: {count}")
    print(f"  金额合计: {fmt(total_amount)}")
    print(f"  税额合计: {fmt(total_tax)}")
    print(f"  价税合计合计: {fmt(total_gross)}")


if __name__ == "__main__":
    main()

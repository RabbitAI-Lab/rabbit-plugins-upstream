#!/usr/bin/env python3
import argparse
import json
import sys
from datetime import datetime, timedelta

DAYS_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]
DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]


def parse_field(text, lo, hi, name):
    if not text:
        raise ValueError(f"empty {name} field")
    values = set()
    for part in text.split(","):
        if not part:
            raise ValueError(f"empty item in {name} field")
        step = 1
        base = part
        if "/" in part:
            if part.count("/") != 1:
                raise ValueError(f"invalid step in {name} field: {part}")
            base, step_s = part.split("/", 1)
            if not step_s.isdigit():
                raise ValueError(f"invalid step in {name} field: {part}")
            step = int(step_s)
            if step <= 0:
                raise ValueError(f"step must be positive in {name} field: {part}")
        if base == "*":
            start, end = lo, hi
        elif "-" in base:
            if base.count("-") != 1:
                raise ValueError(f"invalid range in {name} field: {part}")
            a, b = base.split("-", 1)
            if not a.isdigit() or not b.isdigit():
                raise ValueError(f"invalid range in {name} field: {part}")
            start, end = int(a), int(b)
            if start < lo or end > hi or start > end:
                raise ValueError(f"range out of bounds in {name} field: {part}")
        else:
            if not base.isdigit():
                raise ValueError(f"invalid value in {name} field: {part}")
            start = int(base)
            if start < lo or start > hi:
                raise ValueError(f"value out of bounds in {name} field: {part}")
            end = hi if "/" in part else start
        values.update(range(start, end + 1, step))
    if not values:
        raise ValueError(f"empty {name} field")
    return values


def parse_cron(expr):
    fields = expr.strip().split()
    if len(fields) != 5:
        raise ValueError(f"cron expression must have exactly 5 fields, got {len(fields)}")
    minute = parse_field(fields[0], 0, 59, "minute")
    hour = parse_field(fields[1], 0, 23, "hour")
    dom = parse_field(fields[2], 1, 31, "day-of-month")
    month = parse_field(fields[3], 1, 12, "month")
    dow_raw = parse_field(fields[4], 0, 7, "day-of-week")
    dow = {0 if d == 7 else d for d in dow_raw}
    return {
        "minute": minute,
        "hour": hour,
        "dom": dom,
        "month": month,
        "dow": dow,
        "fields": fields,
        "dom_restricted": fields[2] != "*",
        "dow_restricted": fields[4] != "*",
    }


def fmt(values):
    return ",".join(str(v) for v in sorted(values))


def explain_cron(parsed):
    f = parsed["fields"]
    minute_zh = "每分钟" if f[0] == "*" else f"第 {fmt(parsed['minute'])} 分钟"
    hour_zh = "每小时" if f[1] == "*" else f"第 {fmt(parsed['hour'])} 点"
    month_zh = "每月" if f[3] == "*" else f"{fmt(parsed['month'])} 月"
    if not parsed["dom_restricted"] and not parsed["dow_restricted"]:
        day_zh = "每天"
    elif parsed["dom_restricted"] and not parsed["dow_restricted"]:
        day_zh = f"每月第 {fmt(parsed['dom'])} 天"
    elif not parsed["dom_restricted"] and parsed["dow_restricted"]:
        day_zh = "、".join(DAYS_ZH[d] for d in sorted(parsed["dow"]))
    else:
        day_zh = f"每月第 {fmt(parsed['dom'])} 天或 " + "、".join(
            DAYS_ZH[d] for d in sorted(parsed["dow"])
        )
    zh = f"{month_zh}，{day_zh}，{hour_zh}，{minute_zh}执行。"

    minute_en = "every minute" if f[0] == "*" else f"at minute(s) {fmt(parsed['minute'])}"
    hour_en = "every hour" if f[1] == "*" else f"at hour(s) {fmt(parsed['hour'])}"
    month_en = "every month" if f[3] == "*" else f"in month(s) {fmt(parsed['month'])}"
    if not parsed["dom_restricted"] and not parsed["dow_restricted"]:
        day_en = "every day"
    elif parsed["dom_restricted"] and not parsed["dow_restricted"]:
        day_en = f"on day(s) {fmt(parsed['dom'])} of the month"
    elif not parsed["dom_restricted"] and parsed["dow_restricted"]:
        day_en = "on " + ", ".join(DAYS_EN[d] for d in sorted(parsed["dow"]))
    else:
        day_en = (
            f"on day(s) {fmt(parsed['dom'])} of the month or on "
            + ", ".join(DAYS_EN[d] for d in sorted(parsed["dow"]))
        )
    en = f"Run {minute_en} {hour_en} {day_en} {month_en}."
    return zh, en


def matches(dt, parsed):
    if dt.month not in parsed["month"]:
        return False
    if dt.hour not in parsed["hour"]:
        return False
    if dt.minute not in parsed["minute"]:
        return False
    dom_match = dt.day in parsed["dom"]
    cron_dow = (dt.weekday() + 1) % 7
    dow_match = cron_dow in parsed["dow"]
    if parsed["dom_restricted"] and parsed["dow_restricted"]:
        return dom_match or dow_match
    if parsed["dom_restricted"]:
        return dom_match
    if parsed["dow_restricted"]:
        return dow_match
    return True


def get_next_runs(parsed, start, count):
    if count <= 0:
        return []
    current = start.replace(second=0, microsecond=0) + timedelta(minutes=1)
    results = []
    max_iter = 366 * 5 * 24 * 60
    for _ in range(max_iter):
        if matches(current, parsed):
            results.append(current)
            if len(results) >= count:
                break
        current += timedelta(minutes=1)
    return results


def main():
    parser = argparse.ArgumentParser(description="Cron Expression Explainer")
    parser.add_argument("expr", help="5-field cron expression")
    parser.add_argument("--next", type=int, default=0, help="number of next run times")
    parser.add_argument("--from", dest="from_time", default=None, help="YYYY-MM-DD HH:MM")
    parser.add_argument("--json", action="store_true", help="output JSON")
    args = parser.parse_args()

    if args.next < 0:
        sys.stderr.write("Error: --next must be non-negative\n")
        return 2

    try:
        parsed = parse_cron(args.expr)
    except Exception as e:
        sys.stderr.write(f"Error: {e}\n")
        return 2

    zh, en = explain_cron(parsed)
    runs = []
    start_dt = None
    if args.next > 0:
        if args.from_time:
            try:
                start_dt = datetime.strptime(args.from_time, "%Y-%m-%d %H:%M")
            except ValueError:
                sys.stderr.write("Error: --from time format must be 'YYYY-MM-DD HH:MM'\n")
                return 2
        else:
            start_dt = datetime.now().replace(second=0, microsecond=0)
        runs = get_next_runs(parsed, start_dt, args.next)

    if args.json:
        out = {"expression": args.expr, "chinese": zh, "english": en}
        if args.next > 0:
            out["next_runs"] = [dt.strftime("%Y-%m-%d %H:%M") for dt in runs]
        print(json.dumps(out, ensure_ascii=False, indent=2))
        return 0

    print(f"Expression: {args.expr}")
    print(f"中文解释: {zh}")
    print(f"English:  {en}")
    if args.next > 0:
        print(f"\nNext {args.next} run times (from {start_dt.strftime('%Y-%m-%d %H:%M')}):")
        for dt in runs:
            print(f" - {dt.strftime('%Y-%m-%d %H:%M')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

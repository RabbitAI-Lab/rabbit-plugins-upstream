#!/usr/bin/env python3
"""Convert bank and card statements between formats: CSV, Excel, OFX/QFX/QBO, QIF, CAMT.053, MT940 and bank API
JSON in; clean CSV, Excel, OFX, QIF, and ready-to-import Xero and QuickBooks CSVs out. Checks the running balance,
drops transactions repeated in overlapping statements, and lists recurring payments (subscriptions).

    python convert_statement.py jan.csv feb.csv --to xlsx,ofx --out converted/
    python convert_statement.py statement.xml --to xero --date-out dmy --out converted/
    python convert_statement.py export.qif --to quickbooks,csv --currency GBP --out converted/

--to: csv, xlsx, ofx, qif, xero, quickbooks or all (default csv,xlsx). --date-format auto|dmy|mdy|ymd for reading
ambiguous dates; --date-out dmy|mdy for Xero, QuickBooks and QIF. --account-names "Current,Savings" names the
files' accounts. Standard library only; nothing is uploaded.
"""
import argparse
import csv
import hashlib
import os
import re
import sys
from collections import defaultdict
from datetime import date, datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parse_statements  # noqa: E402
from parse_statements import balance_breaks, read_account  # noqa: E402
from xlsx_out import write_xlsx  # noqa: E402


def merchant(desc):
    """A stable name for grouping recurring payments: drop card numbers, dates, refs and city tails."""
    d = desc.split(" — ")[0].upper()  # "Party — Reference"
    d = re.sub(r"\b(POS|DEBIT|CARD|PURCHASE|PAYMENT|DD|DIRECT DEBIT|STO|SO|FPO|BGC|VISA|MASTERCARD|CONTACTLESS|RECURRING|ACH|WEB|PPD)\b", " ", d)
    d = re.sub(r"[*#]+", " ", d)
    d = re.sub(r"\b\d[\d/.\-:]*\b", " ", d)
    d = re.sub(r"\b[A-Z]{0,2}\d+[A-Z\d]*\b", " ", d)
    d = re.sub(r"\s+", " ", d).strip()
    return " ".join(d.split()[:3])


OTHER = r"(?i)\b(rent|mortgage|loan|transfer|tfr|to a/c|savings|bacs|batch|bulk|sto|so|standing order|fpo|payroll|wages|salary|hmrc|irs|tax)\b"


def recurring(txns):
    """Outgoing payments to one merchant at a steady weekly, monthly, quarterly or yearly rhythm."""
    by = defaultdict(list)
    for t in txns:
        if t["amount"] < 0 and merchant(t["description"]):
            by[(t.get("ccy", ""), merchant(t["description"]))].append(t)
    out = []
    for (ccy, m), ts in by.items():
        ts = sorted(ts, key=lambda t: t["date"])
        if len(ts) < 2:
            continue
        days = [(date.fromisoformat(b["date"]) - date.fromisoformat(a["date"])).days for a, b in zip(ts, ts[1:])]
        gaps = sorted(days)
        med = gaps[len(gaps) // 2]
        cadence = next((n for n, lo, hi, need in (("weekly", 6, 8, 3), ("monthly", 26, 35, 2), ("quarterly", 85, 97, 2),
                                                 ("yearly", 355, 375, 2)) if lo <= med <= hi and len(ts) >= need), None)
        if not cadence or sum(1 for g in days if abs(g - med) <= max(3, med * 0.15)) < len(days) * 0.6:
            continue
        amts = [abs(t["amount"]) for t in ts]
        typical = sorted(amts)[len(amts) // 2]
        if max(amts) > typical * 1.5 and cadence != "monthly":
            continue
        per_year = {"weekly": 52, "monthly": 12, "quarterly": 4, "yearly": 1}[cadence]
        changed = [f"{ts[i]['date']}: {amts[i - 1]:.2f} -> {amts[i]:.2f}" for i in range(1, len(ts)) if abs(amts[i] - amts[i - 1]) > 0.005]
        other = typical > 250 or max(amts) > min(amts) * 1.5 or re.search(OTHER, ts[-1]["description"])
        out.append({"merchant": m, "cadence": cadence, "count": len(ts), "typical": typical, "last": ts[-1]["date"], "ccy": ccy,
                    "yearly_cost": typical * per_year, "account": ts[-1].get("account", ""), "price_changes": changed[-2:],
                    "kind": "other" if other else "subscription"})
    return sorted(out, key=lambda r: -r["yearly_cost"])


def fitid(t, n):
    return hashlib.sha1(f"{t['account']}|{t['date']}|{t['amount']:.2f}|{t['description']}|{n}".encode()).hexdigest()[:20].upper()


def ofx(account, txns, currency, bal):
    acct = re.sub(r"[^A-Za-z0-9-]", "", account)[-22:] or "ACCOUNT"
    ds = sorted(t["date"] for t in txns)
    now = datetime.now().strftime("%Y%m%d%H%M%S")
    lines = ["OFXHEADER:100", "DATA:OFXSGML", "VERSION:102", "SECURITY:NONE", "ENCODING:USASCII", "CHARSET:1252",
             "COMPRESSION:NONE", "OLDFILEUID:NONE", "NEWFILEUID:NONE", "", "<OFX>", "<SIGNONMSGSRSV1><SONRS>",
             "<STATUS><CODE>0<SEVERITY>INFO</STATUS>", f"<DTSERVER>{now}", "<LANGUAGE>ENG", "</SONRS></SIGNONMSGSRSV1>",
             "<BANKMSGSRSV1><STMTTRNRS><TRNUID>1", "<STATUS><CODE>0<SEVERITY>INFO</STATUS>", "<STMTRS>", f"<CURDEF>{currency}",
             f"<BANKACCTFROM><BANKID>000000000<ACCTID>{acct}<ACCTTYPE>CHECKING</BANKACCTFROM>",
             f"<BANKTRANLIST><DTSTART>{ds[0].replace('-', '')}<DTEND>{ds[-1].replace('-', '')}"]
    seen = defaultdict(int)
    for t in txns:
        key = (t["date"], t["amount"], t["description"])
        seen[key] += 1
        name = re.sub(r"[<>&]", " ", t["description"])
        lines += ["<STMTTRN>", f"<TRNTYPE>{'CREDIT' if t['amount'] >= 0 else 'DEBIT'}", f"<DTPOSTED>{t['date'].replace('-', '')}",
                  f"<TRNAMT>{t['amount']:.2f}", f"<FITID>{fitid(t, seen[key])}", f"<NAME>{name[:32]}"]
        if len(name) > 32:
            lines.append(f"<MEMO>{name[:255]}")
        lines.append("</STMTTRN>")
    lines.append("</BANKTRANLIST>")
    if bal is not None:
        lines.append(f"<LEDGERBAL><BALAMT>{bal:.2f}<DTASOF>{ds[-1].replace('-', '')}</LEDGERBAL>")
    lines += ["</STMTRS></STMTTRNRS></BANKMSGSRSV1>", "</OFX>"]
    return "\r\n".join(lines) + "\r\n"


def fmt_date(iso, order):
    y, m, d = iso.split("-")
    return f"{d}/{m}/{y}" if order == "dmy" else f"{m}/{d}/{y}"


def qif(txns, order):
    out = ["!Type:Bank"]
    for t in txns:
        out += [f"D{fmt_date(t['date'], order)}", f"T{t['amount']:.2f}", f"P{t['description'][:64]}"]
        if len(t["description"]) > 64:
            out.append(f"M{t['description']}")
        out.append("^")
    return "\n".join(out) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("statements", nargs="+")
    ap.add_argument("--to", default="csv,xlsx")
    ap.add_argument("--out", default="converted")
    ap.add_argument("--date-format", default="auto", choices=["auto", "dmy", "mdy", "ymd"])
    ap.add_argument("--date-out", choices=["dmy", "mdy"], help="date order for Xero, QuickBooks and QIF (default: as read)")
    ap.add_argument("--currency", help="default USD; a CAMT/MT940 file's own currency wins")
    ap.add_argument("--account-names")
    ap.add_argument("--keep-overlap", action="store_true", help="don't drop repeats from overlapping statements")
    a = ap.parse_args(argv)
    a.currency = (a.currency or "").upper()
    if a.currency not in ("", "USD", "CAD"):  # outside North America an ambiguous 03/04 is 3 April
        parse_statements.AMBIGUOUS = "dmy"
    fmts = {"csv", "xlsx", "ofx", "qif", "xero", "quickbooks"} if a.to == "all" else {x.strip().lower() for x in a.to.split(",")}
    bad = fmts - {"csv", "xlsx", "ofx", "qif", "xero", "quickbooks"}
    if bad:
        sys.exit(f"unknown --to format(s): {', '.join(sorted(bad))}")
    names = [x.strip() for x in a.account_names.split(",")] if a.account_names else None
    if names and len(names) != len(a.statements):
        sys.exit("--account-names needs one name per file")
    accounts = defaultdict(lambda: {"txns": [], "files": [], "breaks": [], "notes": [], "skipped": 0})
    for i, p in enumerate(a.statements):
        if not os.path.exists(p):
            sys.exit(f"not found: {p}")
        base = names[i] if names else re.sub(r"[-_ ]?(19|20)\d\d[-_]?\d\d([-_]?\d\d)?$", "", os.path.splitext(os.path.basename(p))[0]) or "Account"
        for name, txns, skipped, note, *stmt in read_account(p, base, a.date_format):
            acc = accounts[name if not names else base]
            acc["id"] = acc.get("id") or parse_statements.ACCOUNT_NO.get(p) or (name if re.match(r"[A-Z]{2}\d\d[A-Z\d]{8,30}$|[\d/ -]{6,}$", name) else "")
            brk, order = balance_breaks(txns) if not stmt or stmt[0] is None else (stmt[0], "statement")
            txns = sorted(txns, key=lambda t: (t["date"], t["row"] if order != "newest first" else -t["row"]))
            for t in txns:
                t["account"], t["file"] = name if not names else base, os.path.basename(p)
            acc["txns"] += txns
            acc["files"].append(os.path.basename(p))
            acc["breaks"] += [(os.path.basename(p), b) for b in brk]
            acc["skipped"] += len(skipped)
            if note:
                acc["notes"].append(f"{os.path.basename(p)}: {note}")
    if not any(acc["txns"] for acc in accounts.values()):
        print("No transactions found.")
        return 1
    os.makedirs(a.out, exist_ok=True)
    rep = ["# Statement conversion report", ""]
    all_txns, overlap_total = [], 0
    xsheets = []
    for name, acc in accounts.items():
        txns = sorted(acc["txns"], key=lambda t: t["date"])
        if not a.keep_overlap and len(acc["files"]) > 1:
            # a transaction in two files (overlapping statement periods) is kept once
            first_file, kept, dropped = {}, [], 0
            for t in txns:
                k = (t["date"], round(t["amount"], 2), re.sub(r"\s+", " ", t["description"]).strip().lower(), t.get("balance"))
                f0 = first_file.setdefault(k, [t["file"], 0])
                if f0[0] != t["file"] and f0[1] > 0:
                    f0[1] -= 1
                    dropped += 1
                    continue
                if f0[0] == t["file"]:
                    f0[1] += 1
                kept.append(t)
            txns, overlap_total = kept, overlap_total + dropped
            acc["dropped"] = dropped
        found = sorted({t["ccy"] for t in txns if t.get("ccy")})
        ccy = found[0] if len(found) == 1 else a.currency or "USD"
        if found and found != [a.currency] and a.currency:
            acc["notes"].append(f"**The file says {', '.join(found)}, not --currency {a.currency}**")
            print(f"warning: {name}: {acc['notes'][-1]}", file=sys.stderr)
        for t in txns:
            t["ccy"] = t.get("ccy") or ccy
        acc["txns"] = txns
        all_txns += txns
        slug = re.sub(r"[^\w.-]+", "_", name).strip("_") or "account"
        bal = next((t["balance"] for t in reversed(txns) if t.get("balance") is not None), None)
        dout = a.date_out or (a.date_format if a.date_format in ("dmy", "mdy") else "mdy" if ccy in ("USD", "CAD") else "dmy")
        if "csv" in fmts:
            with open(os.path.join(a.out, f"{slug}.csv"), "w", encoding="utf-8-sig", newline="") as f:
                w = csv.writer(f)
                w.writerow(["date", "description", "amount", "money_out", "money_in", "balance", "account", "source_file"])
                for t in txns:
                    w.writerow([t["date"], t["description"], f"{t['amount']:.2f}", f"{-t['amount']:.2f}" if t["amount"] < 0 else "",
                                f"{t['amount']:.2f}" if t["amount"] >= 0 else "", f"{t['balance']:.2f}" if t.get("balance") is not None else "",
                                name, t["file"]])
        if "xero" in fmts:
            with open(os.path.join(a.out, f"{slug}-xero.csv"), "w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Date", "Amount", "Payee", "Description", "Reference"])
                for t in txns:
                    w.writerow([fmt_date(t["date"], dout), f"{t['amount']:.2f}", merchant(t["description"]).title()[:50],
                                t["description"], t.get("ref", "") or ""])
        if "quickbooks" in fmts:
            with open(os.path.join(a.out, f"{slug}-quickbooks.csv"), "w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Date", "Description", "Amount"])
                for t in txns:
                    w.writerow([fmt_date(t["date"], dout), t["description"] or "(no description)", f"{t['amount']:.2f}"])
        if "ofx" in fmts:
            open(os.path.join(a.out, f"{slug}.ofx"), "w", encoding="cp1252", errors="replace", newline="").write(ofx(acc["id"] or name, txns, ccy, bal))
        if "qif" in fmts:
            open(os.path.join(a.out, f"{slug}.qif"), "w", encoding="utf-8", newline="\n").write(qif(txns, dout))
        if "xlsx" in fmts:
            xsheets.append((name[:31], ["Date", "Description", "Amount", "Money out", "Money in", "Balance", "Source file"],
                            [[date.fromisoformat(t["date"]), t["description"], round(t["amount"], 2), round(-t["amount"], 2) if t["amount"] < 0 else None,
                              round(t["amount"], 2) if t["amount"] >= 0 else None, t.get("balance"), t["file"]] for t in txns],
                            {"money": [2, 3, 4, 5]}))
        ins = sum(t["amount"] for t in txns if t["amount"] > 0)
        outs = -sum(t["amount"] for t in txns if t["amount"] < 0)
        rep += [f"## {name}", "",
                f"- {len(txns)} transactions, {txns[0]['date']} to {txns[-1]['date']}, from {', '.join(acc['files'])}.",
                f"- Money in {ins:,.2f}; money out {outs:,.2f}; net {ins - outs:,.2f}{' ' + ccy if found or a.currency else ''}" + (f"; closing balance {bal:,.2f}." if bal is not None else ".")]
        if "ofx" in fmts:
            rep.append(f"- OFX account ID: {acc['id'] or 'the file name (no account number in the file)'}.")
        if acc.get("dropped"):
            rep.append(f"- {acc['dropped']} transactions appeared in two overlapping files and were kept once.")
        if acc["breaks"]:
            rep.append(f"- **Balance doesn't add up in {len(acc['breaks'])} place(s)** (missing pages, edited rows or misread lines):")
            rep += [f"  - {f}: {b}" for f, b in acc["breaks"][:20]]
        elif any(t.get("balance") is not None for t in txns):
            rep.append("- Running balance checked: every row adds up.")
        else:
            rep.append("- No balance column, so the running balance couldn't be checked.")
        if acc["skipped"]:
            rep.append(f"- {acc['skipped']} rows skipped (headers, totals or unreadable lines).")
        rep += [f"- {n}" for n in acc["notes"]]
        rep.append("")
    subs = sorted(recurring(all_txns), key=lambda s: s["kind"] != "subscription")
    if xsheets:
        xsheets.append(("Recurring payments", ["Merchant", "How often", "Times seen", "Usual amount", "Last paid", "About per year", "Account",
                                               "Currency", "Kind"],
                        [[s["merchant"].title(), s["cadence"], s["count"], round(s["typical"], 2), date.fromisoformat(s["last"]),
                          round(s["yearly_cost"], 2), s["account"], s["ccy"], s["kind"]] for s in subs], {"money": [3, 5]}))
        write_xlsx(os.path.join(a.out, "statements.xlsx"), xsheets)
    rep += ["## Recurring payments", ""]
    for kind, title in (("subscription", "Likely subscriptions"), ("other", "Other (rent, transfers, batch, large or varying amounts)")):
        group = [s for s in subs if s["kind"] == kind]
        if group:
            tot = defaultdict(float)
            for s in group:
                tot[s["ccy"]] += s["yearly_cost"]
            rep += [f"### {title}", "", "| Merchant | How often | Seen | Usual amount | Last paid | About per year | Price changes |", "|---|---|---|---|---|---|---|"]
            rep += [f"| {s['merchant'].title()} | {s['cadence']} | {s['count']} | {s['typical']:,.2f} | {s['last']} | {s['yearly_cost']:,.2f} {s['ccy']} | "
                    f"{'; '.join(s['price_changes']) or '-'} |" for s in group]
            rep += ["", "About " + "; ".join(f"{v:,.2f} {c}" for c, v in sorted(tot.items())) + " a year.", ""]
    rep.append("Needs two or more payments at a steady interval" + (", so new and yearly ones may need a longer history." if subs else ": none found."))
    rep += ["", "Written: " + ", ".join(sorted(fmts)) + f" in `{a.out}`."]
    open(os.path.join(a.out, "conversion-report.md"), "w", encoding="utf-8").write("\n".join(rep) + "\n")
    n_breaks = sum(len(acc["breaks"]) for acc in accounts.values())
    print(f"{len(all_txns)} transactions in {len(accounts)} account(s) -> {a.out}/ ({', '.join(sorted(fmts))}); "
          f"{len(subs)} recurring payments; " + (f"{n_breaks} balance break(s)" if n_breaks else "balances OK or not given")
          + (f"; {overlap_total} overlapping repeats dropped" if overlap_total else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())

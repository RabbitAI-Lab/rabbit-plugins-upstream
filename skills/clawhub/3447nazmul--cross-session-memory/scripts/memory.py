#!/usr/bin/env python3
"""cross-session-memory: file-first memory for AI agents. Stdlib only.

No server, no vector database, no API key, no cloud cost. Memories live in
one plain JSON store plus a human-readable MEMORY.md mirror, so they can be
read in a text editor, diffed in git, and resumed by any later session.

Commands: init, remember, recall, brief, forget, supersede, expire,
session-end, audit, export, status. Run `memory.py --help` for details.
Exit codes: 0 ok, 1 audit/usage failure, 2 bad input (secret refused,
duplicate key, unknown key, invalid value).
"""

import argparse
import hashlib
import json
import os
import re
import sys
import tempfile
import uuid
from datetime import datetime, timedelta, timezone

SCHEMA_VERSION = 1
DEFAULT_STORE = os.path.join(".agent-memory", "memory.json")
KINDS = ("fact", "decision", "preference", "task", "outcome", "episode")

# A value that looks like one of these is never stored. The check runs on
# every text the tool is asked to remember, and on supersede as well.
SECRET_PATTERNS = [
    (r"sk-[A-Za-z0-9]{20,}", "OpenAI-style API key"),
    (r"gh[pousr]_[A-Za-z0-9]{20,}", "GitHub token"),
    (r"AKIA[0-9A-Z]{16}", "AWS access key"),
    (r"-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----", "private key"),
    (r"(?i)(api[_-]?key|access[_-]?token|password|passwd|secret)\s*[:=]\s*\S+", "credential assignment"),
    (r"(?i)bearer\s+[A-Za-z0-9\-_.]{20,}", "bearer token"),
    (r"xox[baprs]-[A-Za-z0-9-]{10,}", "Slack token"),
]


def now_iso():
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def parse_time(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def approx_tokens(text):
    """Rough token estimate (chars / 4). Deliberately conservative: the
    brief builder uses it only to stay under a budget, never as a bill."""
    return max(1, len(text) // 4)


def find_secret(text):
    for pattern, label in SECRET_PATTERNS:
        if re.search(pattern, text):
            return label
    return None


def word_tokens(text):
    return set(re.findall(r"[a-z0-9]{3,}", text.lower()))


def load_store(path):
    if not os.path.exists(path):
        raise SystemExit("no store at %s (run: memory.py init --store %s)" % (path, path))
    with open(path, "r", encoding="utf-8") as fh:
        data = json.load(fh)
    if data.get("schema_version") != SCHEMA_VERSION:
        raise SystemExit("unsupported store schema: %r" % (data.get("schema_version"),))
    return data


def save_store(path, data):
    directory = os.path.dirname(path)
    if directory:
        os.makedirs(directory, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=directory or ".", prefix=".memory-", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2, sort_keys=True)
            fh.write("\n")
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def active_records(data, scope=None):
    out = [r for r in data["records"] if r["status"] == "active"]
    if scope:
        out = [r for r in out if r["scope"] == scope]
    return out


def find_record(data, scope, key):
    for record in data["records"]:
        if record["scope"] == scope and record["key"] == key:
            return record
    return None


def cmd_init(args):
    if os.path.exists(args.store) and not args.force:
        print("store already exists: %s (use --force to reset)" % args.store, file=sys.stderr)
        return 2
    data = {"schema_version": SCHEMA_VERSION, "created_at": now_iso(), "records": []}
    save_store(args.store, data)
    print("created store: %s" % args.store)
    return 0


def cmd_remember(args):
    secret = find_secret(args.text)
    if secret:
        print("refused: text looks like a %s -- secrets are never stored" % secret, file=sys.stderr)
        return 2
    if not 0.0 <= args.confidence <= 1.0:
        print("confidence must be between 0 and 1", file=sys.stderr)
        return 2
    data = load_store(args.store)
    if find_record(data, args.scope, args.key) is not None and \
            find_record(data, args.scope, args.key)["status"] == "active":
        print("duplicate: %s/%s already active (use supersede to change it)" % (args.scope, args.key), file=sys.stderr)
        return 2
    created = now_iso()
    expires = None
    if args.ttl_days:
        expires = (parse_time(created) + timedelta(days=args.ttl_days)).isoformat().replace("+00:00", "Z")
    record = {
        "id": "r-" + uuid.uuid4().hex[:12],
        "scope": args.scope,
        "key": args.key,
        "kind": args.kind,
        "text": args.text,
        "confidence": args.confidence,
        "created_at": created,
        "updated_at": created,
        "source": args.source,
        "ttl_days": args.ttl_days,
        "expires_at": expires,
        "status": "active",
        "history": [],
    }
    data["records"].append(record)
    save_store(args.store, data)
    print("remembered %s/%s [%s]" % (args.scope, args.key, args.kind))
    return 0


def cmd_recall(args):
    data = load_store(args.store)
    records = active_records(data, args.scope)
    if args.kind:
        records = [r for r in records if r["kind"] == args.kind]
    query_words = word_tokens(args.query) if args.query else set()
    scored = []
    for record in records:
        hay = word_tokens(record["key"] + " " + record["text"])
        overlap = len(query_words & hay) if query_words else 0
        age_days = max(0.0, (datetime.now(timezone.utc) - parse_time(record["created_at"])).total_seconds() / 86400.0)
        recency = 1.0 / (1.0 + age_days / 30.0)
        score = 2.0 * overlap + record["confidence"] + 0.5 * recency
        scored.append((score, record))
    scored.sort(key=lambda item: (-item[0], item[1]["created_at"]), reverse=False)
    if args.query:
        scored = [item for item in scored if item[0] >= 2.0] or scored[:0]
        if not scored:
            print("no matching memories")
            return 0
    chosen = [record for _, record in scored[: args.limit]]
    if args.json:
        print(json.dumps(chosen, indent=2))
        return 0
    for record in chosen:
        print("%s/%s [%s] (conf %.2f) %s" % (
            record["scope"], record["key"], record["kind"], record["confidence"], record["text"]))
    print("(%d shown, %d active in scope)" % (len(chosen), len(records)))
    return 0


def cmd_brief(args):
    data = load_store(args.store)
    records = active_records(data, args.scope)
    lines = []
    tasks = [r for r in records if r["kind"] == "task"]
    decisions = sorted((r for r in records if r["kind"] == "decision"),
                       key=lambda r: r["created_at"], reverse=True)[:5]
    prefs = [r for r in records if r["kind"] == "preference"]
    facts = sorted((r for r in records if r["kind"] == "fact"),
                   key=lambda r: (-r["confidence"], r["created_at"]))[:5]
    episodes = sorted((r for r in records if r["kind"] == "episode"),
                      key=lambda r: r["created_at"], reverse=True)[:2]
    if tasks:
        lines.append("OPEN TASKS")
        lines.extend("- %s: %s" % (r["key"], r["text"]) for r in tasks)
    if decisions:
        lines.append("RECENT DECISIONS")
        lines.extend("- %s: %s" % (r["key"], r["text"]) for r in decisions)
    if prefs:
        lines.append("PREFERENCES")
        lines.extend("- %s: %s" % (r["key"], r["text"]) for r in prefs)
    if facts:
        lines.append("KEY FACTS")
        lines.extend("- %s: %s" % (r["key"], r["text"]) for r in facts)
    if episodes:
        lines.append("LAST SESSIONS")
        lines.extend("- %s: %s" % (r["key"], r["text"]) for r in episodes)
    if not lines:
        print("no memories yet -- nothing to resume")
        return 0
    budget = args.max_tokens
    omitted = 0
    while lines and approx_tokens("\n".join(lines)) > budget and len(lines) > 1:
        lines.pop()
        omitted += 1
    text = "\n".join(lines)
    print(text)
    print("---")
    print("brief: ~%d tokens (budget %d, %d lines omitted)" % (approx_tokens(text), budget, omitted))
    return 0


def cmd_forget(args):
    data = load_store(args.store)
    record = find_record(data, args.scope, args.key)
    if record is None:
        print("unknown key: %s/%s" % (args.scope, args.key), file=sys.stderr)
        return 2
    if record["status"] != "active":
        print("already %s: %s/%s" % (record["status"], args.scope, args.key), file=sys.stderr)
        return 2
    record["history"].append({"text": record["text"], "at": now_iso(), "reason": "forgotten"})
    record["status"] = "forgotten"
    record["updated_at"] = now_iso()
    save_store(args.store, data)
    print("forgot %s/%s (kept as tombstone in history)" % (args.scope, args.key))
    return 0


def cmd_supersede(args):
    secret = find_secret(args.text)
    if secret:
        print("refused: text looks like a %s -- secrets are never stored" % secret, file=sys.stderr)
        return 2
    data = load_store(args.store)
    record = find_record(data, args.scope, args.key)
    if record is None or record["status"] != "active":
        print("no active record: %s/%s (use remember to create it)" % (args.scope, args.key), file=sys.stderr)
        return 2
    record["history"].append({"text": record["text"], "at": now_iso(), "reason": "superseded"})
    record["text"] = args.text
    record["updated_at"] = now_iso()
    record["confidence"] = args.confidence
    save_store(args.store, data)
    print("superseded %s/%s (old value kept in history)" % (args.scope, args.key))
    return 0


def cmd_expire(args):
    data = load_store(args.store)
    now = datetime.now(timezone.utc)
    count = 0
    for record in data["records"]:
        if record["status"] == "active" and record["expires_at"] and parse_time(record["expires_at"]) <= now:
            record["history"].append({"text": record["text"], "at": now_iso(), "reason": "expired"})
            record["status"] = "expired"
            record["updated_at"] = now_iso()
            count += 1
    save_store(args.store, data)
    print("expired %d record(s)" % count)
    return 0


def cmd_session_end(args):
    secret = find_secret(args.summary)
    if secret:
        print("refused: text looks like a %s -- secrets are never stored" % secret, file=sys.stderr)
        return 2
    data = load_store(args.store)
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    n = 1 + sum(1 for r in data["records"]
                if r["scope"] == args.scope and r["kind"] == "episode"
                and r["created_at"].startswith(stamp))
    key = "episode-%s-%d" % (stamp, n)
    created = now_iso()
    data["records"].append({
        "id": "r-" + uuid.uuid4().hex[:12],
        "scope": args.scope,
        "key": key,
        "kind": "episode",
        "text": args.summary,
        "confidence": 0.9,
        "created_at": created,
        "updated_at": created,
        "source": args.source,
        "ttl_days": 0,
        "expires_at": None,
        "status": "active",
        "history": [],
    })
    save_store(args.store, data)
    print("session logged: %s/%s" % (args.scope, key))
    return 0


def cmd_audit(args):
    data = load_store(args.store)
    problems = []
    seen = set()
    for record in data["records"]:
        ident = (record["scope"], record["key"])
        if record["status"] == "active":
            if ident in seen:
                problems.append("duplicate active key: %s/%s" % ident)
            seen.add(ident)
            secret = find_secret(record["text"])
            if secret:
                problems.append("secret in %s/%s: %s" % (record["scope"], record["key"], secret))
        if record["expires_at"] and not record["ttl_days"]:
            problems.append("expires_at without ttl_days: %s/%s" % ident)
    if problems:
        print("AUDIT FAIL (%d problem(s))" % len(problems))
        for problem in problems:
            print("- " + problem)
        return 1
    print("AUDIT PASS: %d records, %d active, no duplicates, no secrets" % (
        len(data["records"]), len(active_records(data))))
    return 0


def cmd_export(args):
    data = load_store(args.store)
    out = args.output or os.path.join(os.path.dirname(args.store) or ".", "MEMORY.md")
    records = active_records(data)
    sections = ["# Agent memory (exported %s)" % now_iso(), ""]
    for scope in sorted(set(r["scope"] for r in records)):
        sections.append("## %s" % scope)
        for kind in KINDS:
            group = [r for r in records if r["scope"] == scope and r["kind"] == kind]
            if group:
                sections.append("### %s" % kind)
                sections.extend("- %s: %s" % (r["key"], r["text"]) for r in group)
        sections.append("")
    with open(out, "w", encoding="utf-8") as fh:
        fh.write("\n".join(sections))
    print("exported %d active memories to %s" % (len(records), out))
    return 0


def cmd_status(args):
    data = load_store(args.store)
    size = os.path.getsize(args.store)
    print("store: %s (%d bytes)" % (args.store, size))
    for kind in KINDS:
        n = sum(1 for r in data["records"] if r["kind"] == kind and r["status"] == "active")
        if n:
            print("  %s: %d" % (kind, n))
    total = len(active_records(data))
    print("  total active: %d (all records: %d)" % (total, len(data["records"])))
    return 0


def build_parser():
    parser = argparse.ArgumentParser(prog="memory.py",
                                     description="File-first cross-session memory for AI agents.")
    parser.add_argument("--store", default=DEFAULT_STORE, help="store path (default: %(default)s)")
    sub = parser.add_subparsers(dest="command", required=True)

    p = sub.add_parser("init", help="create an empty store")
    p.add_argument("--force", action="store_true")
    p.set_defaults(func=cmd_init)

    p = sub.add_parser("remember", help="store a fact, decision, preference, task or outcome")
    p.add_argument("scope"); p.add_argument("key"); p.add_argument("text")
    p.add_argument("--kind", choices=KINDS, default="fact")
    p.add_argument("--confidence", type=float, default=0.8)
    p.add_argument("--ttl-days", type=int, default=0, dest="ttl_days")
    p.add_argument("--source", default="")
    p.set_defaults(func=cmd_remember)

    p = sub.add_parser("recall", help="recall memories, ranked by relevance")
    p.add_argument("--query", default=""); p.add_argument("--scope", default="")
    p.add_argument("--kind", choices=KINDS, default="")
    p.add_argument("--limit", type=int, default=5)
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_recall)

    p = sub.add_parser("brief", help="print a session-resume packet under a token budget")
    p.add_argument("--scope", default=""); p.add_argument("--max-tokens", type=int, default=800)
    p.set_defaults(func=cmd_brief)

    p = sub.add_parser("forget", help="forget a key (kept as a tombstone)")
    p.add_argument("scope"); p.add_argument("key")
    p.set_defaults(func=cmd_forget)

    p = sub.add_parser("supersede", help="replace a value, keeping the old one in history")
    p.add_argument("scope"); p.add_argument("key"); p.add_argument("text")
    p.add_argument("--confidence", type=float, default=0.8)
    p.set_defaults(func=cmd_supersede)

    p = sub.add_parser("expire", help="expire records past their TTL")
    p.set_defaults(func=cmd_expire)

    p = sub.add_parser("session-end", help="log an end-of-session episode summary")
    p.add_argument("summary"); p.add_argument("--scope", default="default"); p.add_argument("--source", default="")
    p.set_defaults(func=cmd_session_end)

    p = sub.add_parser("audit", help="check store integrity (duplicates, secrets)")
    p.set_defaults(func=cmd_audit)

    p = sub.add_parser("export", help="write a human-readable MEMORY.md digest")
    p.add_argument("--output", default="")
    p.set_defaults(func=cmd_export)

    p = sub.add_parser("status", help="show store counts and size")
    p.set_defaults(func=cmd_status)
    return parser


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        return args.func(args)
    except SystemExit as exc:
        print(str(exc), file=sys.stderr)
        return 2
    except (OSError, ValueError, KeyError, json.JSONDecodeError) as exc:
        print("error: %s" % exc, file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

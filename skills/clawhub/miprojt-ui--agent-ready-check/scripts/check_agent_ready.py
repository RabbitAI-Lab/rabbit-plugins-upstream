#!/usr/bin/env python3
"""Agent-Ready Check — local, dependency-free (Python 3.8+ standard library only).

Scores one public URL 0-4 for AI-agent readiness:
  1. /llms.txt
  2. a public OpenAPI file (/openapi.json, /api/openapi.json, /docs/openapi.json, /swagger.json)
  3. an MCP endpoint (/mcp, /.well-known/mcp) or an MCP mention on the page / in llms.txt
  4. an x402 / HTTP 402 pay-per-call mention on the page / in llms.txt / in OpenAPI

Usage:
  python3 scripts/check_agent_ready.py https://example.com/docs/
  python3 scripts/check_agent_ready.py https://example.com/docs/ --json
"""
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

UA = "agent-ready-check-local/1.0 (SKILL.md)"
TIMEOUT = 12
MAX_BYTES = 400_000
MCP_STATUSES = {200, 400, 401, 405, 415}


def normalize(raw):
    u = urllib.parse.urlparse(raw.strip())
    if u.scheme not in ("http", "https") or not u.hostname:
        raise ValueError("pass a public http(s) URL, e.g. https://example.com/docs/")
    host = u.hostname.lower()
    if host in ("localhost", "127.0.0.1", "0.0.0.0") or host.endswith((".local", ".internal")):
        raise ValueError("only public http(s) URLs are supported")
    path = u.path or "/"
    origin = f"{u.scheme}://{u.netloc}"
    page = origin + path + (("?" + u.query) if u.query else "")
    return origin, page


def fetch(url):
    req = urllib.request.Request(url, method="GET", headers={"User-Agent": UA, "Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            ctype = (r.headers.get("Content-Type") or "").lower()
            body = r.read(MAX_BYTES).decode("utf-8", "replace")
            return {"url": url, "status": r.status, "content_type": ctype, "body": body}
    except urllib.error.HTTPError as e:
        try:
            body = e.read(MAX_BYTES).decode("utf-8", "replace")
        except Exception:
            body = ""
        return {"url": url, "status": e.code, "content_type": "", "body": body}
    except Exception as e:
        return {"url": url, "status": 0, "content_type": "", "body": "", "error": str(e)}


def looks_html(res):
    body = (res.get("body") or "").lstrip().lower()
    return "html" in res.get("content_type", "") or body.startswith("<!doctype") or body.startswith("<html")


def page_text(res):
    body = res.get("body") or ""
    if not looks_html(res):
        return re.sub(r"\s+", " ", body)
    body = re.sub(r"<script[\s\S]*?</script>", " ", body, flags=re.I)
    body = re.sub(r"<style[\s\S]*?</style>", " ", body, flags=re.I)
    body = re.sub(r"<[^>]+>", " ", body)
    return re.sub(r"\s+", " ", body)


def is_llms_ok(res):
    return res["status"] == 200 and bool((res.get("body") or "").strip()) and not looks_html(res)


def is_openapi(res):
    if res["status"] != 200:
        return False
    body = res.get("body") or ""
    text_ok = body.lstrip().startswith("{") or any(t in res.get("content_type", "") for t in ("json", "yaml", "yml"))
    return text_ok and re.search(r'"?openapi"?\s*:', body) is not None


def main(argv):
    args = [a for a in argv[1:] if a != "--json"]
    as_json = "--json" in argv[1:]
    if len(args) != 1:
        print(__doc__.strip())
        return 2
    try:
        origin, page_url = normalize(args[0])
    except ValueError as e:
        print(f"Error: {e}", file=sys.stderr)
        return 2

    page = fetch(page_url)
    llms = fetch(origin + "/llms.txt")
    oa_paths = ["/openapi.json", "/api/openapi.json", "/docs/openapi.json", "/swagger.json"]
    oa_results = [(p, fetch(origin + p)) for p in oa_paths]
    oa_hit = next(((p, r) for p, r in oa_results if is_openapi(r)), None)
    mcp = fetch(origin + "/mcp")
    well_mcp = fetch(origin + "/.well-known/mcp")

    text = page_text(page) if 200 <= page["status"] < 500 else ""
    llms_body = llms.get("body") or "" if is_llms_ok(llms) else ""
    mcp_on_page = bool(re.search(r"\bmcp\b|model\s+context\s+protocol", text, re.I))
    mcp_in_llms = bool(re.search(r"\bmcp\b|model\s+context\s+protocol", llms_body, re.I))
    mcp_endpoint = None
    if mcp["status"] in MCP_STATUSES:
        mcp_endpoint = {"at": "/mcp", "status": mcp["status"]}
    elif well_mcp["status"] in MCP_STATUSES:
        mcp_endpoint = {"at": "/.well-known/mcp", "status": well_mcp["status"]}

    x402_re = re.compile(r"\bx402\b|\bhttp\s*402\b|\b402\s+payment\s+required\b", re.I)
    x402_on_page = bool(x402_re.search(text))
    x402_in_llms = bool(x402_re.search(llms_body))
    x402_in_oa = bool(oa_hit and x402_re.search(oa_hit[1].get("body") or ""))

    checks = {
        "llms_txt": {
            "pass": bool(is_llms_ok(llms)),
            "status": llms["status"],
            "found_at": "/llms.txt" if is_llms_ok(llms) else None,
        },
        "openapi": {
            "pass": oa_hit is not None,
            "found_at": oa_hit[0] if oa_hit else None,
            "statuses": {p: r["status"] for p, r in oa_results},
        },
        "mcp": {
            "pass": bool(mcp_endpoint or mcp_in_llms or mcp_on_page),
            "endpoint": mcp_endpoint,
            "mentioned_in_llms": mcp_in_llms,
            "mentioned_on_page": mcp_on_page,
        },
        "x402": {
            "pass": bool(x402_on_page or x402_in_llms or x402_in_oa),
            "on_page": x402_on_page,
            "in_llms": x402_in_llms,
            "in_openapi": x402_in_oa,
        },
    }
    score = sum(1 for c in checks.values() if c["pass"])
    result = {"url": page_url, "origin": origin, "page_status": page["status"], "score": score, "max": 4, "checks": checks}
    if as_json:
        print(json.dumps(result, indent=2))
    else:
        print(f"Agent-Ready Check for {page_url}")
        print(f"Score: {score}/4")
        print(f"- llms.txt: {'PASS' if checks['llms_txt']['pass'] else 'FAIL'} ({checks['llms_txt']['found_at'] or 'HTTP ' + str(checks['llms_txt']['status'])})")
        print(f"- public openapi.json: {'PASS' if checks['openapi']['pass'] else 'FAIL'} ({checks['openapi']['found_at'] or 'not found at ' + ', '.join(oa_paths)})")
        if checks["mcp"]["pass"]:
            how = f"endpoint {checks['mcp']['endpoint']['at']}" if checks["mcp"]["endpoint"] else ("mentioned in llms.txt" if mcp_in_llms else "mentioned on the page")
            print(f"- MCP endpoint/manifest: PASS ({how})")
        else:
            print("- MCP endpoint/manifest: FAIL (not found at /mcp or /.well-known/mcp, not mentioned on the page or in llms.txt)")
        print(f"- x402 / HTTP 402 mention: {'PASS' if checks['x402']['pass'] else 'FAIL'}")
        gaps = []
        if not checks["llms_txt"]["pass"]:
            gaps.append("Publish a short /llms.txt pointing to your docs, OpenAPI file and MCP manifest.")
        if not checks["openapi"]["pass"]:
            gaps.append("Publish a public openapi.json (at /openapi.json or another standard path).")
        if not checks["mcp"]["pass"]:
            gaps.append("Add an MCP endpoint (/mcp or /.well-known/mcp) or mention your MCP manifest on the page and in llms.txt.")
        if not checks["x402"]["pass"]:
            gaps.append("Document an x402 / HTTP 402 USDC-on-Base pay-per-call route for low-volume agent calls.")
        if gaps:
            print("Top gaps:")
            for i, g in enumerate(gaps, 1):
                print(f"{i}. {g}")
        else:
            print("All four checks pass — nice, agent-ready.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))

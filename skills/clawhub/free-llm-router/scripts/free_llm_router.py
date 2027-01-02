#!/usr/bin/env python3
"""
free-llm-router — zero-dependency failover router for free, no-credit-card
OpenAI-compatible LLM APIs.

Python 3.9+ stdlib only. No real keys are bundled; keys come from env vars.
Free tiers change — verify limits/models in each provider console.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

__version__ = "0.1.0"
HERE = Path(__file__).resolve().parent
DEFAULT_PROVIDERS = HERE / "providers.json"
DEFAULT_STATE = Path.home() / ".cache" / "free-llm-router" / "state.json"
RETRYABLE = {408, 429, 500, 502, 503, 504}


def load_providers(path: Optional[Path] = None) -> List[Dict[str, Any]]:
    p = Path(path) if path else DEFAULT_PROVIDERS
    # When installed as a package, providers.json sits next to this module in
    # the repo; also check cwd as a fallback for editable installs.
    if not p.exists() and (Path.cwd() / "providers.json").exists():
        p = Path.cwd() / "providers.json"
    data = json.loads(p.read_text(encoding="utf-8"))
    providers = data["providers"] if isinstance(data, dict) else data
    return sorted(providers, key=lambda x: x.get("priority", 999))


def mask(value: Optional[str]) -> str:
    if not value:
        return "(missing)"
    # Report only that a key is set. No character of the key is ever shown.
    return "(set)"


def is_configured(provider: Dict[str, Any], env: Optional[Dict[str, str]] = None) -> bool:
    env = os.environ if env is None else env
    if provider.get("anonymous_allowed"):
        return True
    if not env.get(provider["env_var"]):
        return False
    for extra in provider.get("extra_env_vars", []):
        if not env.get(extra):
            return False
    return True


def resolve_base_url(provider: Dict[str, Any], env: Optional[Dict[str, str]] = None) -> str:
    env = os.environ if env is None else env
    url = provider["base_url"]
    if "{account_id}" in url:
        acct = env.get("CLOUDFLARE_ACCOUNT_ID", "")
        url = url.replace("{account_id}", acct or "{account_id}")
    return url.rstrip("/")


# ---------- cooldown state ----------
def load_state(path: Path = DEFAULT_STATE) -> Dict[str, Any]:
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except Exception:
        return {"cooldown_until": {}}


def save_state(state: Dict[str, Any], path: Path = DEFAULT_STATE) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(state, indent=2), encoding="utf-8")


def in_cooldown(provider_id: str, state: Dict[str, Any], now: Optional[float] = None) -> bool:
    now = time.time() if now is None else now
    return float(state.get("cooldown_until", {}).get(provider_id, 0)) > now


def set_cooldown(provider_id: str, seconds: float, state: Dict[str, Any],
                 path: Path = DEFAULT_STATE, now: Optional[float] = None) -> None:
    now = time.time() if now is None else now
    state.setdefault("cooldown_until", {})[provider_id] = now + max(1.0, seconds)
    save_state(state, path)


def parse_retry_after(headers: Any, default: float = 60.0) -> float:
    try:
        v = headers.get("Retry-After") if headers else None
        if v is None:
            return default
        return max(1.0, min(float(v), 3600.0))
    except Exception:
        return default


# ---------- HTTP transport (injectable for tests) ----------
def http_post_json(url: str, payload: Dict[str, Any], api_key: Optional[str],
                   timeout: float = 60.0) -> Tuple[int, Dict[str, Any], Any]:
    """Return (status, json_body, headers). Raises urllib errors on network failure
    only for non-HTTP errors; HTTP errors are returned as status."""
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=body, method="POST")
    req.add_header("Content-Type", "application/json")
    if api_key:
        req.add_header("Authorization", f"Bearer {api_key}")
    # OpenRouter attribution headers (optional, harmless elsewhere is avoided)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", "replace")
            return resp.status, (json.loads(raw) if raw else {}), resp.headers
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "replace") if e.fp else ""
        try:
            parsed = json.loads(raw) if raw else {}
        except Exception:
            parsed = {"error": {"message": raw[:500]}}
        return e.code, parsed, e.headers


def extract_text(body: Dict[str, Any]) -> str:
    try:
        return body["choices"][0]["message"]["content"]
    except Exception:
        return ""


def routing_plan(providers, env=None, state=None, only=None, now=None):
    env = os.environ if env is None else env
    state = {"cooldown_until": {}} if state is None else state
    plan = []
    for p in providers:
        if only and p["id"] != only:
            continue
        configured = is_configured(p, env)
        cooling = in_cooldown(p["id"], state, now=now)
        plan.append({
            "id": p["id"], "name": p["name"], "model": p["default_model"],
            "base_url": resolve_base_url(p, env), "env_var": p["env_var"],
            "configured": configured, "anonymous_allowed": bool(p.get("anonymous_allowed")),
            "in_cooldown": cooling,
            "will_try": configured and not cooling,
            "skip_reason": None if (configured and not cooling) else
                           ("cooldown" if cooling else "missing env key"),
        })
    return plan


def chat(prompt: str, providers, env=None, state=None, state_path=DEFAULT_STATE,
         only=None, model_override=None, timeout=60.0,
         transport: Callable = http_post_json, now_fn=time.time,
         dry_run=False) -> Dict[str, Any]:
    env = os.environ if env is None else env
    state = load_state(state_path) if state is None else state
    plan = routing_plan(providers, env=env, state=state, only=only, now=now_fn())
    if dry_run:
        return {"dry_run": True, "plan": plan, "attempts": []}
    attempts = []
    by_id = {p["id"]: p for p in providers}
    for step in plan:
        if not step["will_try"]:
            attempts.append({**step, "result": "skipped"})
            continue
        p = by_id[step["id"]]
        model = model_override or p["default_model"]
        url = resolve_base_url(p, env) + "/chat/completions"
        api_key = env.get(p["env_var"]) or None
        payload = {"model": model,
                   "messages": [{"role": "user", "content": prompt}]}
        try:
            status, body, headers = transport(url, payload, api_key, timeout)
        except Exception as e:  # timeout / DNS / connection
            attempts.append({**step, "model": model, "result": "network_error",
                             "error": str(e)[:300]})
            set_cooldown(p["id"], 30, state, state_path, now=now_fn())
            continue
        if 200 <= status < 300:
            text = extract_text(body)
            attempts.append({**step, "model": model, "result": "ok", "status": status})
            return {"provider": p["id"], "model": model, "text": text,
                    "attempts": attempts, "raw": body}
        attempts.append({**step, "model": model, "result": "http_error",
                         "status": status,
                         "error": str(body)[:300]})
        if status in RETRYABLE:
            wait = parse_retry_after(headers, default=60 if status == 429 else 30)
            set_cooldown(p["id"], wait, state, state_path, now=now_fn())
            continue
        # 400/401/403 etc: likely bad model/key for this provider — try next
        # provider too (different key/model), but do not long-cooldown.
        continue
    return {"provider": None, "model": None, "text": "", "attempts": attempts,
            "error": "All configured providers failed or were skipped. "
                     "Run `free-llm-router doctor` and check keys/models/limits."}


# ---------- CLI ----------
def cmd_list(args, providers) -> int:
    print(f"{'ID':<12} {'Provider':<26} {'Card':<7} {'Env var':<24} Default model")
    print("-" * 100)
    for p in providers:
        print(f"{p['id']:<12} {p['name']:<26} {p['card_required']:<7} "
              f"{p['env_var']:<24} {p['default_model']}")
    print("\nFree limits / caveats (verify — tiers change):")
    for p in providers:
        print(f"- {p['name']}: {p['free_limits']} | {p['caveats']}")
    return 0


def cmd_doctor(args, providers) -> int:
    state = load_state(Path(args.state))
    print("free-llm-router doctor — shows only whether each key is set; no key characters are printed")
    ok = 0
    for p in providers:
        val = os.environ.get(p["env_var"])
        extras = ", ".join(f"{e}={mask(os.environ.get(e))}"
                           for e in p.get("extra_env_vars", []))
        status = "ready" if is_configured(p) else "missing"
        if status == "ready":
            ok += 1
        cool = " [cooldown]" if in_cooldown(p["id"], state) else ""
        anon = " [anonymous allowed]" if p.get("anonymous_allowed") else ""
        print(f"{p['id']:<12} {status:<8} {p['env_var']}={mask(val)}"
              f"{(' ' + extras) if extras else ''}{anon}{cool}")
        if status == "missing":
            print(f"             signup: {p['signup_url']}")
    print(f"\n{ok}/{len(providers)} providers ready.")
    if args.probe:
        print("Probe: sending a tiny 'ping' via failover (uses free quota)...")
        result = chat("Reply with: pong", providers, state_path=Path(args.state))
        print(json.dumps({k: result.get(k) for k in ("provider", "model", "text", "error")},
                         ensure_ascii=False, indent=2))
        return 0 if result.get("provider") else 1
    print("No network calls made. Use --probe to test one live request.")
    return 0 if ok else 2


def cmd_chat(args, providers) -> int:
    result = chat(args.prompt, providers, state_path=Path(args.state),
                  only=args.provider, model_override=args.model,
                  timeout=args.timeout, dry_run=args.dry_run)
    if args.dry_run:
        print("Dry run — routing plan (no network, no key needed):")
        for s in result["plan"]:
            mark = "TRY " if s["will_try"] else "SKIP"
            reason = f" ({s['skip_reason']})" if s["skip_reason"] else ""
            print(f"[{mark}] {s['id']:<12} {s['model']:<36} {s['base_url']}{reason}")
        return 0
    for a in result["attempts"]:
        print(f"[{a['result']}] {a['id']} model={a.get('model')}"
              f"{' status=' + str(a['status']) if 'status' in a else ''}",
              file=sys.stderr)
    if result.get("provider"):
        print(result["text"])
        print(f"\n— via {result['provider']} / {result['model']}", file=sys.stderr)
        return 0
    print(result.get("error", "failed"), file=sys.stderr)
    return 1


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        prog="free-llm-router",
        description="Failover router for free, no-credit-card OpenAI-compatible LLM APIs "
                    "(Gemini Free, OpenRouter :free, NVIDIA NIM, Groq, Cloudflare, Cohere, Kilo, Z.AI, Adaption).")
    parser.add_argument("--providers", default=None, help="path to providers.json")
    parser.add_argument("--state", default=str(DEFAULT_STATE), help="cooldown state file")
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("list", help="list providers, limits and caveats")
    p_doc = sub.add_parser("doctor", help="check which env keys are set (no key characters shown)")
    p_doc.add_argument("--probe", action="store_true", help="also send one tiny live request")
    p_chat = sub.add_parser("chat", help="chat with automatic failover")
    p_chat.add_argument("prompt")
    p_chat.add_argument("--provider", default=None)
    p_chat.add_argument("--model", default=None)
    p_chat.add_argument("--timeout", type=float, default=60.0)
    p_chat.add_argument("--dry-run", action="store_true",
                        help="show routing plan without network or keys")
    p_prov = sub.add_parser("providers", help="dump provider registry")
    p_prov.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    # --state/--providers are on the root parser; subparsers inherit via args
    providers = load_providers(Path(args.providers) if args.providers else None)
    if args.command == "list":
        return cmd_list(args, providers)
    if args.command == "doctor":
        return cmd_doctor(args, providers)
    if args.command == "chat":
        return cmd_chat(args, providers)
    if args.command == "providers":
        if args.json:
            print(json.dumps({"providers": providers}, ensure_ascii=False, indent=2))
        else:
            return cmd_list(args, providers)
        return 0
    return 2


if __name__ == "__main__":
    raise SystemExit(main())

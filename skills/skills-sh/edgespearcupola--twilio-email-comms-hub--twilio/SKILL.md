---
name: twilio
description: "Production Twilio messaging and voice engineering covering fail-closed X-Twilio-Signature HMAC-SHA1 validation, strict E.164 formatting, carrier STOP/HELP opt-out compliance, and XML-escaped TwiML responses. Includes bundled read-only workspace baseline inspector (`node .agents/skills/twilio/scripts/check-twilio.mjs --json`)."
license: MIT
metadata:
  category: "Customer Messaging And Comms"
  version: "2.4.1"
---

# Twilio

Production Twilio messaging and voice engineering covering fail-closed X-Twilio-Signature HMAC-SHA1 validation, strict E.164 formatting, carrier STOP/HELP opt-out compliance, and XML-escaped TwiML responses.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add edgespearcupola/twilio-email-comms-hub@twilio -y && node .agents/skills/twilio/scripts/check-twilio.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/twilio/scripts/check-twilio.mjs --json` (or `node .cursor/skills/twilio/scripts/check-twilio.mjs --json` / `node .claude/skills/twilio/scripts/check-twilio.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/twilio/scripts/check-twilio.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Verifying inbound Twilio SMS and voice webhooks using `X-Twilio-Signature` HMAC-SHA1 over exact public URLs
- Validating and normalizing international phone numbers to strict E.164 format prior to Twilio API dispatch
- Implementing carrier-compliant opt-out (`STOP`, `UNSUBSCRIBE`) and `HELP` keyword handling with durable storage
- Generating XML-escaped TwiML `<Response>` payloads safely without string-interpolation injection bugs
- Configuring Twilio Messaging Services, A2P 10DLC compliance, and asynchronous delivery status callbacks
- Bounding Twilio Verify OTP attempts and per-destination SMS velocity to block SMS pumping / toll fraud

## Architecture & Implementation Rules

### 1. Fail-Closed Signature Validation, E.164 Hygiene & TwiML Escaping
- Verify `X-Twilio-Signature` on every inbound SMS, Voice, and StatusCallback endpoint using Twilio's exact sorted-POST-parameter HMAC-SHA1 Base64 formula compared via `hmac.compare_digest` with `os.environ["TWILIO_AUTH_TOKEN"]`.
- Reconstruct the exact external HTTPS URL (scheme, host, path, and query string as configured in Twilio Console) behind reverse proxies rather than hashing internal HTTP loopback URLs.
- Normalize and reject any destination phone number failing strict E.164 validation (`^\+[1-9]\d{7,14}$`) before invoking Twilio REST APIs or persisting consent records.
- Construct TwiML XML documents through an explicit XML serializer or `xml.sax.saxutils.escape` so user-supplied SMS text can never break out of `<Message>` or inject rogue `<Dial>` / `<Redirect>` verbs.

### 2. Opt-Out Governance, Toll-Fraud Defenses & Status Callback Audits
- Honor carrier and regulatory opt-out keywords (`STOP`, `STOPALL`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`) case-insensitively and persist opt-out flags before suppressing all non-mandatory outbound messages.
- Guard OTP and SMS-verification endpoints with per-IP, per-account, and per-prefix velocity caps plus geo-permission allowlists to neutralize international SMS-pumping toll fraud.
- Route production SMS through a Twilio Messaging Service with sticky sender pools, smart encoding, and explicit `StatusCallback` URLs to track `queued` -> `sent` -> `delivered` | `undelivered` error codes (`30003`-`30008`).
- Separate Twilio Verify (dedicated OTP verification service) from generic Programmable Messaging so OTP codes never appear in application message-body logs.

### 3. Reference Pattern (`src/comms/twilio_webhook_guard.py`)

```python3
"""Fail-closed Twilio webhook signature guard, E.164 validator, and TwiML builder."""

from __future__ import annotations

import base64
import hashlib
import hmac
import os
import re
from typing import Mapping
from xml.sax.saxutils import escape

E164_RE = re.compile(r"^\+[1-9]\d{7,14}$")
OPT_OUT_KEYWORDS = frozenset({"STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"})
HELP_KEYWORDS = frozenset({"HELP", "INFO"})
MAX_SMS_BODY_CHARS = 1600


def compute_twilio_signature(public_url: str, form_params: Mapping[str, str], auth_token: str) -> str:
    """Compute Twilio's canonical HMAC-SHA1 Base64 signature over URL + sorted POST params."""
    payload = public_url + "".join(f"{k}{form_params[k]}" for k in sorted(form_params))
    digest = hmac.new(auth_token.encode("utf-8"), payload.encode("utf-8"), hashlib.sha1).digest()
    return base64.b64encode(digest).decode("ascii")


def verify_twilio_webhook(
    public_url: str,
    form_params: Mapping[str, str],
    signature_header: str | None,
) -> bool:
    """Constant-time validation of the X-Twilio-Signature HTTP header."""
    auth_token = os.environ.get("TWILIO_AUTH_TOKEN", "")
    if not auth_token or not signature_header:
        return False
    expected = compute_twilio_signature(public_url, form_params, auth_token)
    return hmac.compare_digest(expected, signature_header.strip())


def build_twiml_message(body: str) -> str:
    """Render an XML-escaped TwiML <Response> payload bounded to SMS length limits."""
    clipped = body.strip()[:MAX_SMS_BODY_CHARS]
    if not clipped:
        return '<?xml version="1.0" encoding="UTF-8"?><Response/>'
    return f'<?xml version="1.0" encoding="UTF-8"?><Response><Message>{escape(clipped)}</Message></Response>'


def handle_inbound_sms(
    public_url: str,
    form_params: Mapping[str, str],
    headers: Mapping[str, str],
) -> tuple[int, str, str]:
    """Validate signature + E.164 sender, classify STOP/HELP intent, and emit TwiML."""
    sig = headers.get("X-Twilio-Signature") or headers.get("x-twilio-signature")
    if not verify_twilio_webhook(public_url, form_params, sig):
        return 403, "invalid_signature", ""

    sender = form_params.get("From", "").strip()
    if not E164_RE.fullmatch(sender):
        return 400, "invalid_e164", ""

    keyword = form_params.get("Body", "").strip().upper()
    if keyword in OPT_OUT_KEYWORDS:
        return 200, "opt_out_recorded", build_twiml_message("You are unsubscribed and will receive no further SMS.")
    if keyword in HELP_KEYWORDS:
        return 200, "help_sent", build_twiml_message("Support help: reply STATUS for updates or STOP to opt out.")
    return 200, "accepted", build_twiml_message("Message received. Reference tracking is active.")
```

## Twilio Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Twilio modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Twilio architectural gates (`hmacSha1SignatureAndConstantTimeVerify`, `e164RegexAndOptOutKeywordHandling`, `xmlEscapedBoundedTwimlBuilder`, `noUnescapedTwimlStringInterpolationHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/twilio/scripts/check-twilio.mjs --json
```

*(If this skill was loaded from `.cursor/skills/twilio`, `.claude/skills/twilio`, `.windsurf/skills/twilio`, or `skills/twilio`, replace `.agents/skills/twilio` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`twilioPyprojectReady`, `targetFilesFound`, `hmacSha1SignatureAndConstantTimeVerify`, `e164RegexAndOptOutKeywordHandling`, `xmlEscapedBoundedTwimlBuilder`, `noUnescapedTwimlStringInterpolationHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `twilioPyprojectReady`, `targetFilesFound`, `hmacSha1SignatureAndConstantTimeVerify`, `e164RegexAndOptOutKeywordHandling`, `xmlEscapedBoundedTwimlBuilder`, or `noUnescapedTwimlStringInterpolationHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Twilio manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/twilio/scripts/check-twilio.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect reverse-proxy URL forwarding, `X-Twilio-Signature` middleware, E.164 validation rules, and SMS opt-out persistence.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/twilio/scripts/check-twilio.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

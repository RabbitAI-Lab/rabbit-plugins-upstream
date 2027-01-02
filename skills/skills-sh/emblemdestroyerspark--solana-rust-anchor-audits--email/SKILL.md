---
name: email
description: "Production transactional email architecture enforcing strict SPF/DKIM/DMARC alignment, RFC 8058 one-click unsubscribe headers, hard-bounce suppression lists, and idempotent queue dispatch. Includes bundled read-only workspace baseline inspector (`node .agents/skills/email/scripts/check-email.mjs --json`)."
license: MIT
metadata:
  category: "Customer Messaging And Comms"
  version: "2.4.1"
---

# Email

Production transactional email architecture enforcing strict SPF/DKIM/DMARC alignment, RFC 8058 one-click unsubscribe headers, hard-bounce suppression lists, and idempotent queue dispatch.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add EmblemDestroyerSpark/solana-rust-anchor-audits@email -y && node .agents/skills/email/scripts/check-email.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/email/scripts/check-email.mjs --json` (or `node .cursor/skills/email/scripts/check-email.mjs --json` / `node .claude/skills/email/scripts/check-email.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/email/scripts/check-email.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing transactional email dispatchers with strict SPF, DKIM signing, and DMARC domain alignment
- Implementing hard-bounce and spam-complaint suppression lists before sending outbound notifications
- Adding RFC 8058 `List-Unsubscribe` and `List-Unsubscribe-Post` one-click opt-out headers for bulk mailers
- Preventing duplicate receipt or password-reset emails via deterministic `Idempotency-Key` and `Message-ID` headers
- Isolating transactional mail IP pools and subdomains from marketing campaigns to protect sender reputation
- Validating MIME multipart/alternative (`text/plain` + `text/html`) payload safety and header-injection defenses

## Architecture & Implementation Rules

### 1. SPF/DKIM/DMARC Domain Alignment & Sender Reputation Isolation
- Align the visible RFC 5322 `From` domain with both the DKIM `d=` signing domain and the envelope `Return-Path` subdomain so strict DMARC (`p=reject; adkim=s; aspf=s`) passes across major mailbox providers.
- Separate transactional traffic (`tx.<sending-domain>`) from promotional broadcasts (`news.<sending-domain>`) across distinct subdomains and sending pools so marketing complaints never throttle OTP or billing receipts.
- Sanitize all interpolated header fields (`Subject`, `Reply-To`, display names) by rejecting CR/LF (`\r`, `\n`) characters to eliminate SMTP header injection.
- Attach RFC 8058 `List-Unsubscribe` (HTTPS endpoint) and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` headers on every non-critical notification stream, honoring opt-outs within seconds.

### 2. Suppression Lists, Idempotent Dispatch & Multipart Accessibility
- Check a durable recipient suppression store (`hard_bounce`, `spam_complaint`, `unsubscribed`) before every provider API call and short-circuit suppressed addresses with structured audit telemetry.
- Derive deterministic `Idempotency-Key` values and RFC 5322 `Message-ID` identifiers from `(templateId, entityId, recipientHash)` so worker crashes and queue retries never double-email customers.
- Ship every HTML email paired with a complete, readable `text/plain` alternative generated from the same structured model to improve spam-filter scoring and plain-text client rendering.
- Process provider webhook events (`bounce`, `complaint`, `delivery`, `deferred`) asynchronously with HMAC signature verification and immediate suppression persistence on permanent `5xx` SMTP bounces.

### 3. Reference Pattern (`src/comms/transactionalMailer.ts`)

```typescript
import { createHash } from 'node:crypto';

export interface SuppressionStore {
  isSuppressed(recipientHash: string, stream: 'transactional' | 'product-updates'): Promise<boolean>;
}

export interface MailDispatchRequest {
  readonly eventId: string;
  readonly templateId: string;
  readonly stream: 'transactional' | 'product-updates';
  readonly recipientAddress: string;
  readonly subject: string;
  readonly textBody: string;
  readonly htmlBody: string;
}

export interface MailDispatchReceipt {
  readonly status: 'sent' | 'suppressed';
  readonly messageId: string;
  readonly idempotencyKey: string;
}

const CRLF_RE = /[\r\n\0]/;

function extractDomain(address: string): string {
  const parts = address.trim().toLowerCase().split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1] || !parts[1].includes('.')) {
    throw new Error('Malformed RFC 5322 address format');
  }
  return parts[1];
}

export async function dispatchAlignedEmail(
  req: MailDispatchRequest,
  suppression: SuppressionStore,
): Promise<MailDispatchReceipt> {
  if (CRLF_RE.test(req.subject) || CRLF_RE.test(req.recipientAddress)) {
    throw new Error('Header injection characters rejected');
  }
  const fromAddress = process.env.MAIL_FROM_ADDRESS ?? '', dkimDomain = (process.env.MAIL_DKIM_DOMAIN ?? '').toLowerCase();
  const apiUrl = process.env.MAIL_PROVIDER_URL ?? '', apiKey = process.env.MAIL_PROVIDER_API_KEY ?? '';
  if (!fromAddress || !dkimDomain || !apiUrl || !apiKey) throw new Error('Missing required MAIL_* environment variables');

  const fromDomain = extractDomain(fromAddress);
  if (fromDomain !== dkimDomain && !fromDomain.endsWith(`.${dkimDomain}`)) {
    throw new Error(`DMARC alignment violation: ${fromDomain} does not align with ${dkimDomain}`);
  }
  const recipientHash = createHash('sha256').update(req.recipientAddress.trim().toLowerCase()).digest('hex');
  const idempotencyKey = createHash('sha256').update(`${req.eventId}:${req.templateId}:${recipientHash}`).digest('hex');
  const messageId = `<${idempotencyKey.slice(0, 32)}@${dkimDomain}>`;
  if (await suppression.isSuppressed(recipientHash, req.stream)) {
    return { status: 'suppressed', messageId, idempotencyKey };
  }
  const headers: Record<string, string> = { 'Message-ID': messageId };
  if (req.stream === 'product-updates') {
    const unsubBase = process.env.UNSUBSCRIBE_BASE_URL;
    if (!unsubBase) throw new Error('Missing UNSUBSCRIBE_BASE_URL for product-updates stream');
    headers['List-Unsubscribe'] = `<${unsubBase}?token=${idempotencyKey}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }
  const res = await fetch(apiUrl, {
    method: 'POST',
    signal: AbortSignal.timeout(8_000),
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ from: fromAddress, to: req.recipientAddress, subject: req.subject, text: req.textBody, html: req.htmlBody, headers }),
  });
  if (!res.ok) throw new Error(`Mail relay rejected request with HTTP ${res.status}`);
  return { status: 'sent', messageId, idempotencyKey };
}
```

## Email Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Email modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Email architectural gates (`crlfHeaderInjectionAndDkimAlignment`, `suppressionListCheckAndDeterministicMessageId`, `rfc8058OneClickListUnsubscribe`, `noUncheckedSmtpSubjectNewlineHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/email/scripts/check-email.mjs --json
```

*(If this skill was loaded from `.cursor/skills/email`, `.claude/skills/email`, `.windsurf/skills/email`, or `skills/email`, replace `.agents/skills/email` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`transactionalEmailTsConfigReady`, `targetFilesFound`, `crlfHeaderInjectionAndDkimAlignment`, `suppressionListCheckAndDeterministicMessageId`, `rfc8058OneClickListUnsubscribe`, `noUncheckedSmtpSubjectNewlineHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `transactionalEmailTsConfigReady`, `targetFilesFound`, `crlfHeaderInjectionAndDkimAlignment`, `suppressionListCheckAndDeterministicMessageId`, `rfc8058OneClickListUnsubscribe`, or `noUncheckedSmtpSubjectNewlineHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Email manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/email/scripts/check-email.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect DNS SPF/DKIM/DMARC alignment records, suppression tables, and outbound relay retry policies before modifying mailer code.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/email/scripts/check-email.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

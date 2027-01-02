---
name: oauth
description: "Production OAuth 2.1 and OpenID Connect authentication patterns covering mandatory PKCE (S256), constant-time CSRF state validation, RFC 9207 issuer checks, and refresh-token rotation. Includes bundled read-only workspace baseline inspector (`node .agents/skills/oauth/scripts/check-oauth.mjs --json`)."
license: MIT
metadata:
  category: "Auth Identity And Security"
  version: "2.4.1"
---

# OAuth

Production OAuth 2.1 and OpenID Connect authentication patterns covering mandatory PKCE (S256), constant-time CSRF state validation, RFC 9207 issuer checks, and refresh-token rotation.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add MajestyWidowBeam/solana-spl-anchor-kit@oauth -y && node .agents/skills/oauth/scripts/check-oauth.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/oauth/scripts/check-oauth.mjs --json` (or `node .cursor/skills/oauth/scripts/check-oauth.mjs --json` / `node .claude/skills/oauth/scripts/check-oauth.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/oauth/scripts/check-oauth.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Implementing OAuth 2.1 Authorization Code flows with PKCE (S256) for web, SPA, or native clients
- Hardening OAuth callback handlers against CSRF, authorization-code injection, and mix-up attacks
- Validating OIDC ID tokens against cached JWKS keys with strict `iss`, `aud`, `exp`, and `nonce` checks
- Designing refresh-token rotation with replay detection and secure HttpOnly session cookies

## Architecture & Implementation Rules

### 1. Mandatory PKCE (S256), Exact Redirect Matching & Mix-Up Defense
- Use only the OAuth 2.1 Authorization Code grant with `code_challenge_method=S256` and at least 32 bytes of CSPRNG verifier entropy; never enable deprecated Implicit (`response_type=token`) or Resource Owner Password grants.
- Bind cryptographically random `state`, `nonce`, and `code_verifier` values to short-lived `HttpOnly; Secure; SameSite=Lax` cookies (or server session store) and verify `state` with constant-time comparison (`timingSafeEqual`).
- Enforce exact byte-for-byte `redirect_uri` allowlists with no wildcard subdomains or open-redirect query parameters, and validate the RFC 9207 `iss` callback parameter when using multiple identity providers.

### 2. Short-Lived Access Tokens, Refresh Rotation & Revocation Hygiene
- Keep JWT access tokens short-lived (5-15 minutes), scoped to minimal least-privilege permissions, and bound to a single intended audience (`aud`) checked on every API gateway boundary.
- Implement refresh-token rotation on every renewal and revoke the entire token family immediately if a previously rotated refresh token is replayed.
- Strip `Authorization` headers, `code_verifier`, and raw token payloads from application logs, traces, and error telemetry before serialization.

### 3. Reference Pattern (`src/auth/oauthPkceClient.ts`)

```typescript
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export interface OAuthProviderConfig {
  readonly issuer: string;
  readonly authorizationEndpoint: string;
  readonly tokenEndpoint: string;
  readonly clientId: string;
  readonly clientSecret?: string;
  readonly redirectUri: string;
  readonly scopes: readonly string[];
}

export interface PkceSession {
  readonly state: string; readonly nonce: string;
  readonly codeVerifier: string; readonly codeChallenge: string;
}

export interface TokenResponse {
  readonly access_token: string; readonly token_type: string;
  readonly expires_in: number; readonly refresh_token?: string; readonly id_token?: string;
}

export function createPkceSession(): PkceSession {
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  return {
    state: randomBytes(24).toString('base64url'),
    nonce: randomBytes(24).toString('base64url'),
    codeVerifier,
    codeChallenge,
  };
}

export function buildAuthorizationUrl(cfg: OAuthProviderConfig, pkce: PkceSession): string {
  const url = new URL(cfg.authorizationEndpoint);
  const params: Record<string, string> = {
    response_type: 'code', client_id: cfg.clientId, redirect_uri: cfg.redirectUri,
    scope: cfg.scopes.join(' '), state: pkce.state, nonce: pkce.nonce,
    code_challenge: pkce.codeChallenge, code_challenge_method: 'S256',
  };
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url.toString();
}

export async function exchangeAuthorizationCode(
  cfg: OAuthProviderConfig, pkce: PkceSession, cb: { code: string; state: string; iss?: string },
): Promise<TokenResponse> {
  const expected = Buffer.from(pkce.state, 'utf8');
  const actual = Buffer.from(cb.state, 'utf8');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new Error('OAuth callback CSRF state mismatch');
  }
  if (cb.iss && cb.iss !== cfg.issuer) throw new Error(`Unexpected OAuth issuer: ${cb.iss}`);
  const body = new URLSearchParams({
    grant_type: 'authorization_code', client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri, code: cb.code, code_verifier: pkce.codeVerifier,
  });
  if (cfg.clientSecret) body.set('client_secret', cfg.clientSecret);
  const res = await fetch(cfg.tokenEndpoint, {
    method: 'POST', signal: AbortSignal.timeout(8_000), body: body.toString(),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Token exchange failed with HTTP ${res.status}`);
  const token = (await res.json()) as TokenResponse;
  if (!token.access_token || token.token_type?.toLowerCase() !== 'bearer') throw new Error('Invalid token response');
  return token;
}
```

## OAuth Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing OAuth modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and OAuth architectural gates (`pkceS256ChallengeGeneration`, `constantTimeStateAndIssuerCheck`, `boundedTokenExchangeTimeout`, `noImplicitGrantOrPlainPkceHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/oauth/scripts/check-oauth.mjs --json
```

*(If this skill was loaded from `.cursor/skills/oauth`, `.claude/skills/oauth`, `.windsurf/skills/oauth`, or `skills/oauth`, replace `.agents/skills/oauth` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`oauthTsRuntimeConfigReady`, `targetFilesFound`, `pkceS256ChallengeGeneration`, `constantTimeStateAndIssuerCheck`, `boundedTokenExchangeTimeout`, `noImplicitGrantOrPlainPkceHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `oauthTsRuntimeConfigReady`, `targetFilesFound`, `pkceS256ChallengeGeneration`, `constantTimeStateAndIssuerCheck`, `boundedTokenExchangeTimeout`, or `noImplicitGrantOrPlainPkceHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved OAuth manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/oauth/scripts/check-oauth.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect OAuth provider discovery metadata, PKCE cookie flags, callback state validation, and token storage boundaries before modifying auth flows.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/oauth/scripts/check-oauth.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

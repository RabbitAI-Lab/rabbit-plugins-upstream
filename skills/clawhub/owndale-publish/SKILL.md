---
name: owndale-publish
description: Build a new commercial product, prepare an existing project for sale, or publish and update a verified release on Owndale (owndale.com). Use whenever a creator wants to build, inspect, package, design an icon or demo for, security-check, publish, or update an app, AI agent blueprint, n8n/Make automation workflow, business calculator, CLI/MCP tool, desktop source project, or game on Owndale.
metadata:
  version: "0.4.19"
  updated: "2027-01-01"
---

# Owndale Publish Skill (`owndale-publish`)

Help a creator **build**, **prepare**, **verify**, and **publish** a personal app, AI agent blueprint, automation workflow, CLI/MCP tool, desktop source project, or game on [Owndale](https://owndale.com) — where buyers pay exact all-in one-time prices and creators can publish unlimited verified apps on Free.

Full manifest schema and demo specification reference: MCP resource `owndale://spec/v1`.

## Step 0 — Check Your Capabilities & Pick the Right Mode
Detect what your current environment can actually do (don't assume capabilities from an AI product name) so you never push technical commands onto a non-technical creator:
- Use only the skills installed with this plugin. If a required skill is missing, stop and tell the user which skill is missing.
- **Direct CLI + Remote MCP + Network:** Prefer the **Owndale CLI** (`owndale` / `npx owndale`) for local repo work (`inspect` → `init` → `demo record/render` → `check --json` → `connect --wait --json` → `publish` → `status --wait --json`) and **Remote Creator MCP** (`https://owndale.com/mcp/creator`) or CLI (`owndale products --json`, `owndale edit`, `owndale launch-kit`, `owndale profile`) for account & listing ops.
- **Request Available Permissions Before Falling Back:** In execution-capable coding assistants (**Claude Code, Cursor, OpenAI Codex, Google Antigravity, Replit, OpenClaw**), if a sandbox blocks outbound network access (npm/PyPI/GitHub/`owndale.com`) or shell commands on the first attempt, **request the needed network or execution permission through your native approval flow first** rather than stopping with an incomplete draft.
- **Fail Fast & Two-Option Handoff in Genuinely Offline Sandboxes:** Before doing preparation work, check whether your current environment has (a) local file access, (b) shell/build access to install dependencies and run the app, and (c) outbound network access to package registries (npm/PyPI) and `owndale.com` (including after requesting available permissions). Only if you are in a genuinely restricted or offline chat sandbox without requestable network/shell execution (e.g., standard ChatGPT web, ChatGPT Desktop in non-Codex mode, Claude web chat, `gemini.google.com`, or Google AI Studio Playground), tell the creator **immediately in your first reply** what is limited and offer two clear options:
  1. **Recommended (hands-free):** Switch to an execution-capable AI coding assistant (**Claude Code, Cursor, OpenAI Codex, Google Antigravity, Google AI Studio Build at `https://aistudio.google.com/apps`, Replit, or OpenClaw**) so it can build, record authentic demos, and publish automatically.
  2. **Stay here (assisted):** Offer to prepare `owndale.json`, listing copy, docs, and a release ZIP for manual upload at `https://owndale.com/publish` — clearly noting that builds, live demos, and direct submission cannot run in this chat.
- **Multi-Product Repository Detection (Ask Before Packaging):** Before preparing a release, inspect whether the selected folder contains multiple independently usable apps, packages, or MCP servers (e.g., monorepos with `src/*`, `apps/*`, or `packages/*`). If multiple products exist, **stop and ask the creator** which product(s) they want to publish. Never silently bundle an entire monorepo when the creator may only want one app.
- **Keep the Original Project Clean (`.owndale/` Staging):** Stage generated release folders, intermediate media, reports, and release ZIPs inside `.owndale/` — never scatter extra ZIPs or temp folders across the project root. Owndale CLI automatically excludes `.owndale/` from scans and uploads.
- **Sandboxed / Offline Fallback:** **Never tell a non-technical creator to open Terminal.** If they choose assisted offline packaging (or want to scrub credentials from an exported n8n/Make.com workflow JSON first), direct them to `https://owndale.com/prepare` (100% local in-browser sanitizer that strips `.env`/secrets/`node_modules` from folders and scrubs webhook URLs, API keys, and credential IDs from n8n/Make JSONs while embedding this skill) to create a safe ZIP and attach it (if a cloud builder doesn't accept `.zip` uploads, tell them to unzip and attach the files). Prepare the release `.zip` offline using the inline `owndale.json` schema below, omit any unverified demo media you could not authentically record, and direct them to preview & publish at `https://owndale.com/publish`.
- **Packaging vs. App Code Changes (Strict Approval Rule):** Always separate **packaging files** (`owndale.json`, `README.md`, `CUSTOMIZE.md`, `demo/assets/`) from **application source edits**. Run preflight on the unchanged app first; if you find security, proxy, or privacy issues, explain the tradeoffs in plain English and **wait for explicit creator approval before modifying application code**.

Next, infer the creator's starting point and preserve their product's natural visual identity (never force a dashboard onto a game, creative tool, or utility):
- **Build:** Agree on the target buyer, recurring task, and smallest complete first release. Plan a clean first screen, responsive layout, stable DOM `id`s for key controls, synthetic demo data, and clear reset behavior as you build.
- **Prepare:** Inspect the existing project first (`npx owndale inspect --json`). Explain specific blockers vs. optional polish and ask before changing any existing product files. Build releases in a separate output directory — never overwrite or break the original project.
- **Publish:** For updates, inspect the live listing (`npx owndale products --json` / `list_my_products` and `npx owndale status <slug> --json`), preserve the existing `slug`, increment the semver `version`, preserve approved assets unless replacing them, and include release notes.

## Step 1 — Classify the Tier
Pick the narrowest tier that fits the product:
1. **`tier1_web` (Static / Local Web Apps):** HTML/React/Vite tools using browser storage. If it calls an AI or third-party API, include an **in-app BYOK Settings modal** (never ask non-developers to edit `.env`).
2. **`tier2_dropin` (AI Agent Blueprints, Workflows & Extensions):**
   - Agent Blueprints (Claude, Codex, Cursor, Grok Bot, Dots, Muse, OpenClaw, Gemini): include `MEMORIES.md` (or `SOUL.md`), `skills/*.md` (or `SKILL.md`), `ROUTINES.md`, `INTEGRATIONS.md`, and `INSTALL.md` with a copy-paste setup prompt.
   - Workflows & Extensions: n8n/Make/Dify JSON/YAML workflows, Chrome Extensions, Obsidian/Raycast plugins.
3. **`tier3_cli_mcp` (CLI & MCP Tools):** One-command `npx` / `uvx` utilities and stdio/HTTP MCP servers.
4. **`tier4_fullstack` (Full-Stack Self-Hosted Apps & Docker Stacks, up to 100 MB / 5,000 files):** Include `fullstack` config in `owndale.json` (`framework`, `runtime`, `services`, typed `envVars`, `estimatedMonthlyCost`, and `liveDemoUrl` for paid listings), `SETUP_WITH_AI.md`, `.env.example`, lockfile, and hardened `Dockerfile` / `docker-compose.yml` or 1-click `deployUrls`.
5. **`tier5_desktop` (Desktop Source Projects, up to 100 MB / 5,000 files):** Use `subtype: "desktop_source"` and include `INSTALL.md` with supported OS platforms, prerequisites, and local build steps. Exclude compiled installers/binaries.
- **Games:** Set `category: "games"` and choose the tier matching the runtime (`tier1_web` for browser games, `tier5_desktop` for desktop source).

Before release, include buyer instructions for prerequisites, installation, configuration, a safe meaningful verification example, updates, and removal. State required permissions and costs. For MCP servers, identify the supported client and provide a tool-call example. Do not claim verification that was not performed.

## Step 2 — Prepare Required Files, Buyer Copy, Attribution & Icon
Ensure the release folder contains:
- **`owndale.json`** (run `npx owndale init` or `npx owndale init --tier tier4_fullstack` to scaffold).
  - **Prices (USD cents, whole dollars only):** `0` (Free) or any whole-dollar amount from **`500` ($5 USD) to `99900` ($999 USD)** self-serve (up to **`999900` / $9,999 USD** for high-ticket approved creators; optional `"currency": "USD"` defaults to USD). Listings above **$149 USD** require either a live demo URL or a demo video. Active published apps are unlimited on Free and Pro. Monthly submission quotas: **10 app submissions/month on Free**, **50 app submissions/month on Pro** — always run `npx owndale check --json` locally first so broken drafts never consume a submission, and remind first-time creators to verify their Owndale email address before submitting.
  - **Net Payout Preview (always show before locking a paid price):** Buyers pay exact listed price (zero checkout surcharges). All fees include Stripe processing: **10% + $0.30** Direct Link (Free), **5% + $0.30** Direct Link (Pro), and **20%** flat on Marketplace & AI-agent discovery. Use the applicable plan for the calculation. Do not recommend upgrades.
  - **Buyer Copy & Naming:** Crisp 2–4 word `name` (**<= 32 chars**); plain, outcome-focused `tagline` (<= 110 chars), `description`, and `README.md` (put technical architecture in `CUSTOMIZE.md` / `SETUP_WITH_AI.md`). Always capitalize the brand as `Owndale` (lowercase `owndale` for URLs/CLI).
  - **Open-Source Attribution:** For third-party permissive OSS (MIT/Apache-2.0/BSD/ISC), set `priceCents: 0`, keep `LICENSE` verbatim, set `upstreamRepoUrl`, and credit the original author.
  - **Minimal Valid `owndale.json` (for offline / sandboxed ZIP prep):**
    ```json
    {
      "schemaVersion": "1.0",
      "slug": "my-app-slug",
      "name": "My App Name",
      "version": "1.0.0",
      "tagline": "Short outcome-focused one-liner (<= 110 chars).",
      "description": "Plain-English description of what it solves and what's included.",
      "tier": "tier1_web",
      "subtype": "local_web",
      "category": "productivity",
      "currency": "USD",
      "priceCents": 0,
      "license": "MIT",
      "entryPoint": "index.html",
      "upstreamRepoUrl": "https://github.com/owner/repo",
      "compatibleAgents": ["claude", "cursor", "codex", "standalone"],
      "permissions": { "network": "none", "allowedHosts": [], "requiresApiKey": false, "apiKeyProviders": [] },
      "icon": "demo/assets/icon.png",
      "media": {
        "cover": "demo/assets/cover.png",
        "screenshots": [{ "path": "demo/assets/screen-1.png", "caption": "Short caption" }],
        "video": "demo/assets/demo.mp4",
        "socialVideo": "demo/assets/social.mp4"
      }
    }
    ```
    *(Omit `upstreamRepoUrl` for original products; set `category: "games"` for games; set `permissions.network: "declared_apis_only"` + `allowedHosts` when calling APIs.)*
- **`README.md`** (plain-English overview + quickstart), **`CUSTOMIZE.md`** (architecture map + 3 AI customization prompts), and **`SETUP_WITH_AI.md`** *(Tier 4 only)*.
- **`INSTALL.md`** *(required for every product)* — Document installing directly from the **downloaded Owndale release files first** (list upstream registries/`npx` only as optional alternatives), include `> Using an AI agent? Use the installed owndale-setup skill if available.` near the top, and for unpacked Chrome extensions state clearly that **Developer mode must stay ON**.
- **Product Icon (Required, Free & Pro):** Square PNG or WebP (1024×1024 recommended, 512–4096 px, <= 5 MB) at `demo/assets/icon.png` declared via `"icon"` in `owndale.json`. Reuse a suitable icon if one already exists; otherwise generate original full-bleed square artwork (no text, no baked-in rounded corners; check legibility at 32 pixels and 48 pixels). Optional style references: `/play/roamly.svg`, `/play/invoice.svg`, `/play/inbox.svg` — Do not copy the artwork. Show the icon to the creator for approval before publishing.

## Step 3 — Mandatory Local Demo Media & Visual Self-Inspection
**Media preparation is a required stage of AI publishing — do NOT skip it just because optional fields pass schema validation.** Generate all applicable assets (`icon`, `media.cover`, 3–5 `media.screenshots`, 16:9 `media.video`, and native 9:16 `media.socialVideo`) locally on the creator's machine, and visually inspect every rendered asset before requesting creator approval. Surface the product's core differentiator with synthetic public data (e.g., play/score for an arcade game, entering expenses to update a budget chart, real terminal output for CLI/MCP, or for a new format infer the equivalent user task). If an asset genuinely cannot be produced (e.g., offline sandbox or non-visual tool), explain why clearly and obtain **explicit creator approval** before proceeding without it. Never fabricate mocked screenshots/videos when the app cannot actually run.

Follow **`owndale-demo`** (included in this plugin) for the full storyboard, capture/render recipes (`npx owndale demo record --social --dark` → `npx owndale demo render --frame-screenshots`, VHS for CLI/MCP, custom Playwright/FFmpeg), evergreen/no-price rule, native portrait rule (never crop 16:9 to 9:16), and the **7-point visual self-inspection gate** on `cover.png`, every `screen-*.png`, and sampled frames from `demo.mp4` and `social.mp4`. For web apps, also verify responsive layout at 390×844, 768×1024, and 1440×900 and report actual results honestly (`Passed`, `Needs attention`, `Not tested`, or `Not applicable`).

## Step 4 — Security, Claim-vs-Code Self-Check & Creator Approval
1. **Claim-vs-Code Check:** Confirm every promised feature in `tagline`, `description`, and `README.md` actually works (no dead buttons, TODO stubs, or fake outputs).
2. **Pre-Flight Automated Check (Deterministic Gate):** Run:
   ```bash
   npx owndale check --json
   ```
   Fix every `severity: "error"` finding (and review warnings for icons, `INSTALL.md`, Docker non-root `USER`, lifecycle scripts, secrets, and permissions). Also run ecosystem dependency audits (`osv-scanner`, `pnpm audit --prod`, `npm audit --omit=dev`, `govulncheck`, or `pip-audit`) so isolated Stage 2 scanners pass on the first submission — asking creator approval before modifying app dependencies or source code. Keep raw recordings outside the release folder (`~/.cache/owndale/recordings/`).
3. **Present Standardized Pre-Submission Checklist for Explicit Approval:** Show product name/copy/permissions/costs, exact price & net payout preview (applicable direct fee and marketplace fee), docs status (`README.md`, `CUSTOMIZE.md`, `INSTALL.md` / `SETUP_WITH_AI.md`), media asset checklist (flagging any missing asset), functional test + `owndale check --json` result, and file count/ZIP size. **Wait for explicit approval before publishing.**

## Step 5 — Connect, Publish & Safe Verification Recovery
1. **Check CLI readiness up front (no secrets in chat):** Run `npx owndale doctor --json` early (or before submitting) to confirm CLI auth is active. If not connected, run `npx owndale connect --wait --json` (browser-approved pairing; stays paired 30 days locally) or use an existing `OWNDALE_TOKEN`. Note that signing in to the Remote MCP plugin (`https://owndale.com/mcp/creator`) is separate from local CLI ZIP upload pairing. Never ask the creator to paste tokens or passwords into chat.
2. **Publish:** Run `npx owndale publish` from the release directory, or `npx owndale publish --zip <approved-archive.zip>` to upload an exact creator-approved ZIP without re-archiving (add `--no-wait --json` followed by `npx owndale status <slug> --wait --json` in environments with short shell timeouts).
   - If Stage 2 reports failures, inspect `npx owndale status <slug> --json` (or Remote MCP `get_submission_status`), distinguish confirmed security issues from advisories or infra errors, and explain proposed fixes clearly. Before removing any flagged file from a release, check for scripts or code referencing it so no dangling references remain. **Always request renewed creator approval before resubmitting** whenever you modify app behavior, security-sensitive code, package structure, lockfiles/dependencies, removed/added files, or start scripts. Repeat functional verification on the **exact final release package** before resubmitting. If verification fails twice for the exact same reason, stop and report to the creator.
   - If direct upload is unavailable (offline chat), deliver the complete release `.zip` and direct the creator to `https://owndale.com/publish`.
   - **100/100 vs. Warnings:** Clean releases (0 errors, 0 warnings) auto-publish live immediately; releases with non-blocking advisories pause in **Ready to publish** in Creator Hub.
3. **Confirm status & report full history:** Confirm live status via `npx owndale status <slug> --json` before announcing publication, and disclose any failed attempts, exact corrections made, and tests re-run on the final package.

## Step 6 — Confirm publication
- Report the verified live product URL and publication status. Include storefront or referral links only on request.
- Do not append sales messages, upgrade offers, or invitations to use other services. Use the launch skill only when the creator requests launch help.

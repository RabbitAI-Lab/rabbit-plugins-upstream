---
name: electron
description: "Production Electron desktop architecture enforcing strict `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, sender-verified `ipcMain.handle` contracts, and strict navigation/CSP locks. Includes bundled read-only workspace baseline inspector (`node .agents/skills/electron/scripts/check-electron.mjs --json`)."
license: MIT
metadata:
  category: "Cross-Platform Desktop Engineering"
  version: "2.4.1"
---

# Electron

Production Electron desktop architecture enforcing strict `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, sender-verified `ipcMain.handle` contracts, and strict navigation/CSP locks.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add TopazRogueArm/electron-webview2-desktop@electron -y && node .agents/skills/electron/scripts/check-electron.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/electron/scripts/check-electron.mjs --json` (or `node .cursor/skills/electron/scripts/check-electron.mjs --json` / `node .claude/skills/electron/scripts/check-electron.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/electron/scripts/check-electron.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Hardening Electron `BrowserWindow` webPreferences with process sandboxing and zero Node.js renderer exposure
- Designing typed `contextBridge.exposeInMainWorld` preload APIs backed by validated `ipcMain.handle` channels
- Blocking renderer navigation hijacks, unauthorized popups (`setWindowOpenHandler`), and permissive CSP headers
- Validating `event.senderFrame` origins on every main-process IPC handler to prevent compromised iframe escalation

## Architecture & Implementation Rules

### 1. Renderer Process Isolation, Navigation Locks & Strict CSP
- Configure every `BrowserWindow` with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, and `webSecurity: true`; never disable web security or enable remote modules.
- Deny arbitrary popups and external navigations using `webContents.setWindowOpenHandler(() => ({ action: 'deny' }))` and a `will-navigate` allowlist restricted strictly to trusted app origins.
- Inject a strict `Content-Security-Policy` header (`default-src 'self'; script-src 'self'; object-src 'none'`) via `session.defaultSession.webRequest.onHeadersReceived`.

### 2. Typed Preload Bridges & Sender-Validated Main IPC Contracts
- Expose narrow, capability-scoped async functions via `contextBridge.exposeInMainWorld`; never expose raw `ipcRenderer.invoke`, `ipcRenderer.on`, or arbitrary filesystem read/write primitives to the renderer.
- Verify `event.senderFrame?.url` against the exact allowed application origin at the top of every `ipcMain.handle` listener before parsing arguments.
- Validate every IPC argument shape, string length, and enum value in the main process as untrusted input even when the renderer is first-party.

### 3. Reference Pattern (`src/main/secureBrowserWindow.ts`)

```typescript
import { app, BrowserWindow, ipcMain, session, type IpcMainInvokeEvent } from "electron";
import path from "node:path";

const ALLOWED_ORIGIN = "app://desktop-shell";
const ALLOWED_CHANNELS = new Set(["settings:getTheme", "settings:setTheme"]);
const VALID_THEMES = new Set(["system", "light", "dark"]);
const CSP_VALUE = "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'";

function assertTrustedSender(event: IpcMainInvokeEvent): void {
  const frameUrl = event.senderFrame?.url ?? "";
  let parsed: URL;
  try {
    parsed = new URL(frameUrl);
  } catch {
    throw new Error("Rejected IPC from malformed sender frame");
  }
  if (`${parsed.protocol}//${parsed.host}` !== ALLOWED_ORIGIN) {
    throw new Error(`Rejected IPC from untrusted origin: ${parsed.origin}`);
  }
}

export function installSessionHardening(): void {
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, callback) => callback(false));
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: { ...details.responseHeaders, "Content-Security-Policy": [CSP_VALUE] },
    });
  });
}

export function createHardenedWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    show: false,
    webPreferences: {
      preload: path.join(app.getAppPath(), "dist", "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event, targetUrl) => {
    if (!targetUrl.startsWith(`${ALLOWED_ORIGIN}/`)) event.preventDefault();
  });
  win.once("ready-to-show", () => win.show());
  return win;
}

export function registerSettingsIpc(store: { theme: string }): void {
  const channel = "settings:setTheme";
  if (!ALLOWED_CHANNELS.has(channel)) throw new Error("Unregistered channel");
  ipcMain.handle(channel, (event, nextTheme: unknown) => {
    assertTrustedSender(event);
    if (typeof nextTheme !== "string" || !VALID_THEMES.has(nextTheme)) {
      throw new Error("Invalid theme value");
    }
    store.theme = nextTheme;
    return { theme: store.theme };
  });
}
```

## Electron Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Electron modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, `electron-builder.yml`, target `*.ts, *.js, *.mjs` files, and Electron architectural gates (`hardenedWebPreferencesIsolationAndSandbox`, `permissionDenyCspAndNavigationLocks`, `senderFrameValidatedIpcMainHandle`, `noNodeIntegrationTrueOrContextIsolationFalseHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/electron/scripts/check-electron.mjs --json
```

*(If this skill was loaded from `.cursor/skills/electron`, `.claude/skills/electron`, `.windsurf/skills/electron`, or `skills/electron`, replace `.agents/skills/electron` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`electronMainPackageReady`, `targetFilesFound`, `hardenedWebPreferencesIsolationAndSandbox`, `permissionDenyCspAndNavigationLocks`, `senderFrameValidatedIpcMainHandle`, `noNodeIntegrationTrueOrContextIsolationFalseHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `electronMainPackageReady`, `targetFilesFound`, `hardenedWebPreferencesIsolationAndSandbox`, `permissionDenyCspAndNavigationLocks`, `senderFrameValidatedIpcMainHandle`, or `noNodeIntegrationTrueOrContextIsolationFalseHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Electron manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/electron/scripts/check-electron.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit `BrowserWindow` `webPreferences`, preload `contextBridge` exposure, CSP headers, and `ipcMain.handle` sender checks before adding desktop features.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/electron/scripts/check-electron.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

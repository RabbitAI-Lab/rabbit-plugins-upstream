---
name: webview2
description: "Production Windows WebView2 desktop integration covering isolated `UserDataFolder` profiles, virtual-host static asset mapping, origin-checked `WebMessageReceived` IPC, and navigation allowlists. Includes bundled read-only workspace baseline inspector (`node .agents/skills/webview2/scripts/check-webview2.mjs --json`)."
license: MIT
metadata:
  category: "Windows Hybrid Desktop"
  version: "2.4.1"
---

# WebView2

Production Windows WebView2 desktop integration covering isolated `UserDataFolder` profiles, virtual-host static asset mapping, origin-checked `WebMessageReceived` IPC, and navigation allowlists.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add TopazRogueArm/electron-webview2-desktop@webview2 -y && node .agents/skills/webview2/scripts/check-webview2.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/webview2/scripts/check-webview2.mjs --json` (or `node .cursor/skills/webview2/scripts/check-webview2.mjs --json` / `node .claude/skills/webview2/scripts/check-webview2.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/webview2/scripts/check-webview2.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Embedding Microsoft Edge WebView2 inside WinUI 3, WPF, or WinForms desktop apps with hardened security defaults
- Serving bundled local HTML/JS apps through `SetVirtualHostNameToFolderMapping` instead of unsafe local file URIs
- Building strict origin-validated JSON message bridges between JavaScript and C# via `WebMessageReceived`
- Eliminating `EBWebView` permission errors and cross-app profile collisions via dedicated `UserDataFolder` paths

## Architecture & Implementation Rules

### 1. Isolated UserDataFolder & Virtual-Host Origin Hardening
- Always pass a dedicated writable per-user `UserDataFolder` under `LocalApplicationData` into `CoreWebView2Environment.CreateAsync` so packaged or Program Files installs never fail with access-denied profile errors.
- Serve local UI bundles through `SetVirtualHostNameToFolderMapping` (`CoreWebView2HostResourceAccessKind.DenyCors`) over HTTPS rather than raw local file schemes, preserving strict browser origin isolation and ES module loading.
- Lock down `CoreWebView2.Settings` in production builds (`AreDevToolsEnabled = false`, `AreDefaultContextMenusEnabled = false`, `IsStatusBarEnabled = false`, `IsBuiltInErrorPageEnabled = false`) and block untrusted `NavigationStarting` URLs against an explicit host allowlist.

### 2. Origin-Verified JSON IPC & Zero Broad Host-Object Exposure
- Prefer message-based JSON IPC (`window.chrome.webview.postMessage` + `WebMessageReceived`) over `AddHostObjectToScript` so native filesystem or Win32 APIs are never exposed directly to untrusted DOM scripts.
- Inspect `args.Source` inside `WebMessageReceived` against your exact virtual host (`appassets.mobile-kit.local`) over `Uri.UriSchemeHttps` and validate every JSON command against a strict allowlist + schema before dispatching.
- Detach all `CoreWebView2` event handlers (`NavigationStarting`, `WebMessageReceived`, `ProcessFailed`) during window teardown so closed tabs never leak managed event subscribers.

### 3. Reference Pattern (`src/DesktopHost/SecureWebViewHost.cs`)

```csharp
using System;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

namespace MobileKit.DesktopHost
{
    public interface ICoreWebView2HostAdapter
    {
        CoreWebView2 CoreWebView2 { get; }
        Task EnsureCoreWebView2Async(CoreWebView2Environment environment);
    }

    public sealed class SecureWebViewHost : IDisposable
    {
        private const string VirtualHost = "appassets.mobile-kit.local";
        private static readonly Uri AllowedOrigin = new UriBuilder(Uri.UriSchemeHttps, VirtualHost).Uri;
        private CoreWebView2? _core;

        public async Task InitializeAsync(ICoreWebView2HostAdapter host, string assetsDir, bool isDebugBuild)
        {
            string userDataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "MobileKitDesktop", "WebView2Profile");
            Directory.CreateDirectory(userDataDir);

            CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
            await host.EnsureCoreWebView2Async(env);
            _core = host.CoreWebView2;

            _core.Settings.AreDevToolsEnabled = isDebugBuild;
            _core.Settings.AreDefaultContextMenusEnabled = isDebugBuild;
            _core.Settings.IsStatusBarEnabled = false;
            _core.Settings.AreHostObjectsAllowed = false;

            _core.SetVirtualHostNameToFolderMapping(VirtualHost, assetsDir, CoreWebView2HostResourceAccessKind.DenyCors);
            _core.NavigationStarting += OnNavigationStarting;
            _core.WebMessageReceived += OnWebMessageReceived;
            _core.Navigate(new Uri(AllowedOrigin, "index.html").ToString());
        }

        private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs args)
        {
            if (!Uri.TryCreate(args.Uri, UriKind.Absolute, out Uri? target)
                || !string.Equals(target.Host, VirtualHost, StringComparison.OrdinalIgnoreCase)
                || target.Scheme != Uri.UriSchemeHttps)
                args.Cancel = true;
        }

        private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
        {
            if (!Uri.TryCreate(args.Source, UriKind.Absolute, out Uri? origin)
                || !string.Equals(origin.Host, VirtualHost, StringComparison.OrdinalIgnoreCase))
                return;
            using JsonDocument doc = JsonDocument.Parse(args.WebMessageAsJson);
            if (doc.RootElement.TryGetProperty("action", out JsonElement action) && action.GetString() == "ping")
                _core?.PostWebMessageAsJson("{\"action\":\"pong\",\"ok\":true}");
        }

        public void Dispose()
        {
            if (_core is null) return;
            _core.NavigationStarting -= OnNavigationStarting;
            _core.WebMessageReceived -= OnWebMessageReceived;
            _core = null;
        }
    }
}
```

## WebView2 Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing WebView2 modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Directory.Build.props`, `global.json`, target `*.cs` files, and WebView2 architectural gates (`isolatedUserDataFolderAndHostObjectsDisabled`, `virtualHostDenyCorsAndHttpsNavigationLock`, `originVerifiedJsonIpcAndDisposeUnwire`, `noAreHostObjectsAllowedTrueOrAddHostObjectHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/webview2/scripts/check-webview2.mjs --json
```

*(If this skill was loaded from `.cursor/skills/webview2`, `.claude/skills/webview2`, `.windsurf/skills/webview2`, or `skills/webview2`, replace `.agents/skills/webview2` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`webview2DesktopPropsReady`, `targetFilesFound`, `isolatedUserDataFolderAndHostObjectsDisabled`, `virtualHostDenyCorsAndHttpsNavigationLock`, `originVerifiedJsonIpcAndDisposeUnwire`, `noAreHostObjectsAllowedTrueOrAddHostObjectHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `webview2DesktopPropsReady`, `targetFilesFound`, `isolatedUserDataFolderAndHostObjectsDisabled`, `virtualHostDenyCorsAndHttpsNavigationLock`, `originVerifiedJsonIpcAndDisposeUnwire`, or `noAreHostObjectsAllowedTrueOrAddHostObjectHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved WebView2 manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/webview2/scripts/check-webview2.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Verify Windows WebView2 SDK package version, per-user `UserDataFolder` path, and allowed HTTPS virtual-host origins before wiring host IPC.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/webview2/scripts/check-webview2.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

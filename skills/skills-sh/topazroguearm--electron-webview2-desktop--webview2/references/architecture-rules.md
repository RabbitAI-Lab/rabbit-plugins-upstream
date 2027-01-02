# WebView2 — Detailed Architecture Guide (C# / Microsoft.Web.WebView2, Virtual Host Mapping, Strict IPC & Isolated UserDataFolder)

## 1. Isolated UserDataFolder & Virtual-Host Origin Hardening

- Always pass a dedicated writable per-user `UserDataFolder` under `LocalApplicationData` into `CoreWebView2Environment.CreateAsync` so packaged or Program Files installs never fail with access-denied profile errors.
- Serve local UI bundles through `SetVirtualHostNameToFolderMapping` (`CoreWebView2HostResourceAccessKind.DenyCors`) over HTTPS rather than raw local file schemes, preserving strict browser origin isolation and ES module loading.
- Lock down `CoreWebView2.Settings` in production builds (`AreDevToolsEnabled = false`, `AreDefaultContextMenusEnabled = false`, `IsStatusBarEnabled = false`, `IsBuiltInErrorPageEnabled = false`) and block untrusted `NavigationStarting` URLs against an explicit host allowlist.
- Handle `CoreWebView2.ProcessFailed` explicitly so an Edge renderer crash recovers cleanly or logs diagnostics instead of stranding users on a frozen white window.
- Prefer the Evergreen WebView2 Runtime bootstrapper in desktop installers and check `CoreWebView2Environment.GetAvailableBrowserVersionString()` before creating views to display a clean recovery dialog if missing.

## 2. Origin-Verified JSON IPC & Zero Broad Host-Object Exposure

- Prefer message-based JSON IPC (`window.chrome.webview.postMessage` + `WebMessageReceived`) over `AddHostObjectToScript` so native filesystem or Win32 APIs are never exposed directly to untrusted DOM scripts.
- Inspect `args.Source` inside `WebMessageReceived` against your exact virtual host (`appassets.mobile-kit.local`) over `Uri.UriSchemeHttps` and validate every JSON command against a strict allowlist + schema before dispatching.
- Detach all `CoreWebView2` event handlers (`NavigationStarting`, `WebMessageReceived`, `ProcessFailed`) during window teardown so closed tabs never leak managed event subscribers.
- Use `PostWebMessageAsJson` with pre-serialized DTOs and explicit `requestId` correlation fields so async desktop operations resolve predictably in the web UI.
- Never forward arbitrary shell commands or raw filesystem paths from web messages into `Process.Start` or `File.ReadAllText`; map logical action keys to fixed native handlers.

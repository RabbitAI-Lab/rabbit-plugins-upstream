# WebView2 — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `CoreWebView2Environment.CreateAsync` isolates browser state inside a dedicated `LocalApplicationData` directory and sets `AreHostObjectsAllowed = false`.
- [ ] Local UI assets map through `SetVirtualHostNameToFolderMapping` (`DenyCors`), and `NavigationStarting` cancels non-allowlisted hosts or non-HTTPS schemes.
- [ ] `WebMessageReceived` verifies `args.Source` host equality and dispatches strictly allowlisted JSON actions, with `Dispose()` detaching all handlers.

## 2. Runtime & Reliability Verification

- [ ] Attempting navigation to an external HTTP URL from inside the embedded app is cancelled cleanly by `OnNavigationStarting`.
- [ ] Release builds disable DevTools (`F12`) and context menus while `ping` JSON IPC round-trips `{"action":"pong","ok":true}`.
- [ ] Launching the app from a read-only `Program Files` directory initializes WebView2 with zero profile write-permission failures.

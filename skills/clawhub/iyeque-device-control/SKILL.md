---
name: device-control
description: "Bounded local desktop controls for explicit requests: adjust volume or brightness, open an allowlisted application, list matching processes, or gracefully close one confirmed process by PID. Use only when the user clearly asks to control the device."
license: MIT-0
metadata:
  openclaw:
    emoji: "🎛️"
    requires:
      bins: ["node"]
    version: "1.3.2"
---

# Bounded device control

Run `ctl.js` only for an explicit user request. It supports volume, brightness, opening a small safe allowlist of common applications, listing matching processes, and gracefully closing one selected process by PID. It never accepts arbitrary shell commands, paths, shell metacharacters, or arbitrary application names. Closing requires a fresh process list, a specific PID, and explicit `--confirm yes`; it does not close every matching application instance or force-kill by default.

```bash
node ctl.js --action set_volume --value 50
node ctl.js --action change_volume --value -10
node ctl.js --action set_brightness --value 75
node ctl.js --action open_app --app firefox
node ctl.js --action list_app_processes --app firefox
node ctl.js --action close_app --app firefox --pid 12345 --confirm yes
```

Volume and brightness are 0–100; deltas are -100–100. Opening is limited to common applications such as Firefox, Chrome, Chromium, Edge, VS Code, VLC, Spotify, Calculator, Files, and Terminal. Unsupported platform utilities return an error without fallback execution. `list_app_processes` prints the current PID and executable name for the selected allowlisted app. `close_app` verifies that the PID still belongs to that app and sends graceful termination (`SIGTERM` on Linux/macOS or `taskkill /PID /T` on Windows/WSL). Unsaved work may still be lost; the skill does not provide a force-close option.

## Source and support

Source: https://github.com/iyeque/openclaw-skills/tree/main/skills/device-control

Report bugs and security concerns through the repository issue guidance.

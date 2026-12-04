# Changelog

## 1.1.1 (November 28, 2026)

After the 1.1.0 scan:
- `SAVE_RESULTS=true` is now the only switch that turns saving on. The storage function checks it itself, so no argument can force a write. Only the exact value `true` counts.
- The description lists everything the skill can do.
- Dependency overrides clear the remaining advisories.

## 1.1.0 (November 28, 2026)

Security and transparency update after ClawHub's audit.

- **Nothing is saved unless `SAVE_RESULTS=true`.** Results come back in memory. `SAVE_RESULTS=true` in `.env` is the only switch that turns saving on; the storage function checks it itself, and a call's `save: false` can only skip saving. Before, every call saved automatically.
- **Storage is locked to the results folder.** Only the listed categories are accepted, so names like `../x` or absolute paths are refused, and loading only reads `.json` files inside `results/`. Saved files are private: 0600 for files, 0700 for folders.
- **SKILL.md declares what the skill needs and does:** required binaries, every environment variable, which API it calls, what it sends, and least-privilege advice for credentials.
- **`scripts/setup.sh` is gone.** The one install command is in SKILL.md.
- **Dependencies are pinned exactly:** `dataforseo-client==1.0.48` and `python-dotenv==1.2.4`.
- **Known, not fixable here:** `dataforseo-client` (every release, 1.x and 2.x) requires `urllib3<2.2.3`, which has published advisories. Install in a virtual environment, and update when DataForSEO lifts the cap.

## 1.0.0

First release on ClawHub.

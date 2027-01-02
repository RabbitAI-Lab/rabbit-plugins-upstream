# Flutter — Detailed Architecture Guide (Dart / Flutter 3, Riverpod AsyncNotifier, Impeller Shaders & Sliver Virtualization)

## 1. Granular Riverpod Subscriptions & Const Widget Subtrees

- Scope `ref.watch` to the narrowest provider or `.select((s) => s.field)` slice inside leaf widgets so unrelated state mutations never rebuild entire `Scaffold` trees.
- Mark static styling, icons, paddings, and leaf tiles `const` and pass stable `ValueKey(item.id)` to dynamic list entries so Flutter's Element tree reuses render objects cleanly.
- Never trigger network calls, navigation, or `showDialog` inside `build()`; place side effects inside `ref.listen` or explicit user-event callbacks.
- Use `AsyncNotifierProvider.autoDispose` for screen-scoped queries so leaving a route disposes stale state and aborts pending work via `ref.onDispose`.
- Keep `BuildContext` usage guarded by `if (!context.mounted) return;` after every `await` boundary to eliminate deactivated-ancestor runtime crashes.

## 2. Sliver Virtualization, Image Memory Bounds & Impeller Pacing

- Compose scrolling dashboards with `CustomScrollView` and `SliverList.builder` / `SliverFixedExtentList` rather than nesting `shrinkWrap: true` lists inside `SingleChildScrollView`, which breaks viewport virtualization.
- Set explicit `cacheWidth` / `cacheHeight` on decoded `Image` widgets matching display logical pixels times `devicePixelRatio` so high-resolution photos do not OOM mobile GPUs.
- Avoid `Opacity` widgets wrapping large animated subtrees and minimize runtime `saveLayer` triggers (`BackdropFilter`, clipped shadows) inside scrolling list items.
- Profile frame rasterization and shader compilation jank using Flutter DevTools Performance Timeline in `--profile` mode on physical devices, never `--debug` mode.
- Offload heavy JSON parsing or image resizing from the UI isolate using `compute()` / `Isolate.run()` so 8.3ms ProMotion frame budgets remain intact.

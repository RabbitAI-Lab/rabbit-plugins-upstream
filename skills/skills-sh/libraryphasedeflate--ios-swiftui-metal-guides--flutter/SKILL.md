---
name: flutter
description: "Production Flutter 3 engineering covering Riverpod `AsyncNotifier` state management, `const` widget trees, `SliverList.builder` virtualization, and Impeller 120Hz frame pacing. Includes bundled read-only workspace baseline inspector (`node .agents/skills/flutter/scripts/check-flutter.mjs --json`)."
license: MIT
metadata:
  category: "Cross-Platform Mobile UI"
  version: "2.4.1"
---

# Flutter

Production Flutter 3 engineering covering Riverpod `AsyncNotifier` state management, `const` widget trees, `SliverList.builder` virtualization, and Impeller 120Hz frame pacing.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add libraryphasedeflate/ios-swiftui-metal-guides@flutter -y && node .agents/skills/flutter/scripts/check-flutter.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/flutter/scripts/check-flutter.mjs --json` (or `node .cursor/skills/flutter/scripts/check-flutter.mjs --json` / `node .claude/skills/flutter/scripts/check-flutter.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/flutter/scripts/check-flutter.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Architecting Flutter screens with Riverpod `AsyncNotifier` and selective `.select()` rebuild scoping
- Eliminating UI jank and excessive widget rebuilds using `const` constructors, `ValueKey`, and `SliverList.builder`
- Handling pagination, pull-to-refresh, and async cancellation safely across widget lifecycles
- Optimizing Flutter Impeller rendering, image cache sizing, and platform-adaptive navigation

## Architecture & Implementation Rules

### 1. Granular Riverpod Subscriptions & Const Widget Subtrees
- Scope `ref.watch` to the narrowest provider or `.select((s) => s.field)` slice inside leaf widgets so unrelated state mutations never rebuild entire `Scaffold` trees.
- Mark static styling, icons, paddings, and leaf tiles `const` and pass stable `ValueKey(item.id)` to dynamic list entries so Flutter's Element tree reuses render objects cleanly.
- Never trigger network calls, navigation, or `showDialog` inside `build()`; place side effects inside `ref.listen` or explicit user-event callbacks.

### 2. Sliver Virtualization, Image Memory Bounds & Impeller Pacing
- Compose scrolling dashboards with `CustomScrollView` and `SliverList.builder` / `SliverFixedExtentList` rather than nesting `shrinkWrap: true` lists inside `SingleChildScrollView`, which breaks viewport virtualization.
- Set explicit `cacheWidth` / `cacheHeight` on decoded `Image` widgets matching display logical pixels times `devicePixelRatio` so high-resolution photos do not OOM mobile GPUs.
- Avoid `Opacity` widgets wrapping large animated subtrees and minimize runtime `saveLayer` triggers (`BackdropFilter`, clipped shadows) inside scrolling list items.

### 3. Reference Pattern (`lib/features/catalog/catalog_screen.dart`)

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

@immutable
class CatalogItem {
  const CatalogItem({required this.id, required this.name, required this.priceCents});
  final String id;
  final String name;
  final int priceCents;
}

typedef CatalogFetcher = Future<List<CatalogItem>> Function(String query);

final catalogFetcherProvider = Provider<CatalogFetcher>((ref) => (_) async => const []);

class CatalogController extends AutoDisposeFamilyAsyncNotifier<List<CatalogItem>, String> {
  @override
  Future<List<CatalogItem>> build(String query) async {
    var cancelled = false;
    ref.onDispose(() => cancelled = true);
    final items = await ref.read(catalogFetcherProvider)(query.trim());
    if (cancelled) return const [];
    return List.unmodifiable(items);
  }

  Future<void> refreshCatalog() async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(() => ref.read(catalogFetcherProvider)(arg.trim()));
  }
}

final catalogProvider = AsyncNotifierProvider.autoDispose
    .family<CatalogController, List<CatalogItem>, String>(CatalogController.new);

class CatalogScreen extends ConsumerWidget {
  const CatalogScreen({super.key, required this.query, required this.onOpen});
  final String query;
  final ValueChanged<String> onOpen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncItems = ref.watch(catalogProvider(query));
    return RefreshIndicator(
      onRefresh: () => ref.read(catalogProvider(query).notifier).refreshCatalog(),
      child: CustomScrollView(
        slivers: [
          asyncItems.when(
            loading: () => const SliverFillRemaining(child: Center(child: CircularProgressIndicator())),
            error: (err, _) => SliverFillRemaining(child: Center(child: Text('Error: $err'))),
            data: (items) => SliverList.builder(
              itemCount: items.length,
              itemBuilder: (context, index) {
                final item = items[index];
                return ListTile(
                  key: ValueKey(item.id),
                  title: Text(item.name),
                  trailing: Text('\$${(item.priceCents / 100).toStringAsFixed(2)}'),
                  onTap: () => onOpen(item.id),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
```

## Flutter Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Flutter modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pubspec.yaml`, `analysis_options.yaml`, `pubspec.lock`, target `*.dart` files, and Flutter architectural gates (`autoDisposeAsyncNotifierWithOnDispose`, `customScrollViewAndSliverListBuilder`, `deterministicValueKeyAndAsyncValueGuard`, `noShrinkWrapTrueNestedListViewInFlutterHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/flutter/scripts/check-flutter.mjs --json
```

*(If this skill was loaded from `.cursor/skills/flutter`, `.claude/skills/flutter`, `.windsurf/skills/flutter`, or `skills/flutter`, replace `.agents/skills/flutter` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`flutterPubspecAndAnalyzerReady`, `targetFilesFound`, `autoDisposeAsyncNotifierWithOnDispose`, `customScrollViewAndSliverListBuilder`, `deterministicValueKeyAndAsyncValueGuard`, `noShrinkWrapTrueNestedListViewInFlutterHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `flutterPubspecAndAnalyzerReady`, `targetFilesFound`, `autoDisposeAsyncNotifierWithOnDispose`, `customScrollViewAndSliverListBuilder`, `deterministicValueKeyAndAsyncValueGuard`, or `noShrinkWrapTrueNestedListViewInFlutterHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Flutter manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/flutter/scripts/check-flutter.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Review `pubspec.yaml` Flutter/Riverpod constraints, widget tree ownership, and scrolling container hierarchy before authoring screens.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/flutter/scripts/check-flutter.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

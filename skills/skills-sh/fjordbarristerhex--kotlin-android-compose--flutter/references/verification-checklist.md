# Flutter — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Screen providers use `AutoDispose` with `ref.onDispose` cancellation flags and return immutable `List.unmodifiable` snapshots.
- [ ] Scrolling views use `CustomScrollView` + `SliverList.builder` with zero `shrinkWrap: true` nested lists.
- [ ] All list rows assign deterministic `ValueKey(item.id)` and `const` static widgets to minimize Element churn.

## 2. Runtime & Reliability Verification

- [ ] Running `flutter test` verifies loading, error, refresh, and populated list states with deterministic mock fetchers.
- [ ] Flutter DevTools Performance overlay in `--profile` mode confirms UI and raster threads stay under 8.3ms during rapid flings.
- [ ] Popping the route mid-request triggers `ref.onDispose` and produces zero `setState` after dispose exceptions.

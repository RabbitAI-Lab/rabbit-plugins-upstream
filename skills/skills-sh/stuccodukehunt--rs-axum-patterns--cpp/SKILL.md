---
name: cpp
description: "Production modern C++20 backend systems engineering covering RAII resource lifetime safety, `std::span` non-owning buffer views, cooperative `std::stop_token` cancellation, and bounded queues."
license: MIT
metadata:
  category: "High-Performance Systems Languages"
  version: "2.4.0"
---

# C++

Production modern C++20 backend systems engineering covering RAII resource lifetime safety, `std::span` non-owning buffer views, cooperative `std::stop_token` cancellation, and bounded queues.

## When to Use

Apply this skill when working on tasks involving:

- Writing memory-safe modern C++20 network services using `std::span<const std::byte>` instead of raw pointer/length pairs
- Implementing thread-safe bounded producer-consumer queues with `std::condition_variable_any` and `std::stop_token`
- Enforcing Rule of Zero/Five ownership semantics with deleted copies, `noexcept` moves, and RAII handles
- Eliminating undefined behavior, signed overflow, and buffer overruns under `-Wall -Wextra -Werror` and sanitizers
- Managing structured background worker threads cleanly with `std::jthread` cooperative stop requests
- Bounding per-frame and queue memory ceilings so hostile network bursts cannot trigger uncontrolled heap growth

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-cpp.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/cpp/scripts/check-cpp.mjs --json || node .claude/skills/cpp/scripts/check-cpp.mjs --json || node .cursor/skills/cpp/scripts/check-cpp.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/cpp/scripts/check-cpp.mjs`, `.claude/skills/cpp/scripts/check-cpp.mjs`, or `.cursor/skills/cpp/scripts/check-cpp.mjs`.)*

## Architecture & Implementation Rules

### 1. RAII Ownership, std::span Views & Zero Raw Owning Pointers
- Pass contiguous non-owning buffers exclusively as `std::span<const std::byte>` or `std::string_view` instead of raw `(const void*, size_t)` pointer-length pairs.
- Express exclusive ownership via `std::unique_ptr` or value RAII types, explicitly deleting copy constructors/assignments on mutex-bearing classes (`= delete`).
- Mark non-failing moves and accessors `noexcept` and annotate fallible return types with `[[nodiscard]]` so callers cannot ignore dropped frames or error codes.
- Validate every externally supplied frame length against an explicit `max_frame_bytes` ceiling before allocating or copying into internal buffers.

### 2. Cooperative Cancellation, Bounded Concurrency & Exception-Safe Teardown
- Use `std::jthread` paired with `std::stop_token` and `std::condition_variable_any::wait(lock, stop_token, pred)` so blocked consumers wake immediately on shutdown.
- Cap concurrent queues by both element count (`max_items`) and maximum element size (`max_frame_bytes`) so slow consumers apply deterministic backpressure.
- Release mutex locks before notifying condition variables or invoking caller callbacks to eliminate lock-order inversions and thundering-herd contention.
- Guarantee strict teardown ordering: request stop on producers, notify waiting consumers, join worker threads, and only then destroy shared queue state.

### 3. Reference Pattern (`include/net/bounded_frame_queue.hpp`)

```cpp
#pragma once

#include <condition_variable>
#include <cstddef>
#include <deque>
#include <mutex>
#include <optional>
#include <span>
#include <stop_token>
#include <vector>

namespace net {

class BoundedFrameQueue final {
 public:
  using Frame = std::vector<std::byte>;

  BoundedFrameQueue(std::size_t max_items, std::size_t max_frame_bytes) noexcept
      : max_items_(max_items), max_frame_bytes_(max_frame_bytes) {}

  BoundedFrameQueue(const BoundedFrameQueue&) = delete;
  BoundedFrameQueue& operator=(const BoundedFrameQueue&) = delete;

  [[nodiscard]] bool try_push(std::span<const std::byte> payload) {
    if (payload.empty() || payload.size() > max_frame_bytes_) {
      return false;
    }
    Frame copy(payload.begin(), payload.end());
    {
      std::scoped_lock lock(mu_);
      if (closed_ || queue_.size() >= max_items_) {
        return false;
      }
      queue_.push_back(std::move(copy));
    }
    cv_.notify_one();
    return true;
  }

  [[nodiscard]] std::optional<Frame> pop_wait(std::stop_token tokens) {
    std::unique_lock lock(mu_);
    cv_.wait(lock, tokens, [this] { return closed_ || !queue_.empty(); });
    if (queue_.empty()) {
      return std::nullopt;
    }
    Frame out = std::move(queue_.front());
    queue_.pop_front();
    return out;
  }

  void close() noexcept {
    {
      std::scoped_lock lock(mu_);
      closed_ = true;
    }
    cv_.notify_all();
  }

 private:
  const std::size_t max_items_;
  const std::size_t max_frame_bytes_;
  std::mutex mu_;
  std::condition_variable_any cv_;
  std::deque<Frame> queue_;
  bool closed_{false};
};

}  // namespace net
```

## C++ Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing C++ modules, use the bundled read-only workspace inspector to inspect `CMakeLists.txt`, `CMakePresets.json`, `.clang-tidy`, target `*.hpp, *.cpp, *.h` files, and C++ architectural gates (`deletedCopyAndNodiscardStdSpan`, `boundedFrameAndQueueCapacity`, `stopTokenConditionVariableAny`, `noRawMallocFreeOrOwningNewDeleteHygiene`) before modifying files:

```console
node .agents/skills/cpp/scripts/check-cpp.mjs --json
```

*(If loaded from `.cursor/skills/cpp` or `.claude/skills/cpp`, run the corresponding `scripts/check-cpp.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`cpp20CmakeConfigReady`, `targetFilesFound`, `deletedCopyAndNodiscardStdSpan`, `boundedFrameAndQueueCapacity`, `stopTokenConditionVariableAny`, `noRawMallocFreeOrOwningNewDeleteHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `cpp20CmakeConfigReady`, `targetFilesFound`, `deletedCopyAndNodiscardStdSpan`, `boundedFrameAndQueueCapacity`, `stopTokenConditionVariableAny`, or `noRawMallocFreeOrOwningNewDeleteHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved C++ manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect `CMakeLists.txt` C++ standard version, warning flags, sanitizer presets, and ownership boundaries before changing C++ headers or translation units. Run `node .agents/skills/cpp/scripts/check-cpp.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/cpp/scripts/check-cpp.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)

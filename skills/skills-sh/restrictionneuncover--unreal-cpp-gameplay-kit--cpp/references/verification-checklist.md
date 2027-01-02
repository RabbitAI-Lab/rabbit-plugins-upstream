# C++ — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `CMakeLists.txt` enforces C++20 (`CMAKE_CXX_EXTENSIONS OFF`) with `-Wall -Wextra -Wconversion -Werror` or `/W4 /permissive-` clean.
- [ ] Public binary interfaces accept `std::span<const std::byte>` instead of raw pointer-and-size pairs.
- [ ] Mutex-owning classes explicitly delete copy construction/assignment and annotate fallible methods with `[[nodiscard]]`.
- [ ] Queue ingestion validates both `max_frame_bytes` and `max_items` bounds before storing frames.
- [ ] Blocking consumer loops accept `std::stop_token` and wait via `std::condition_variable_any` for clean shutdown wakeup.

## 2. Runtime & Reliability Verification

- [ ] Unit and stress tests pass cleanly under both ASan+UBSan and TSan with zero leaks, data races, or undefined behavior.
- [ ] Triggering `stop_source.request_stop()` or `close()` wakes all blocked `pop_wait` threads immediately and returns `std::nullopt`.
- [ ] Submitting an empty span, an oversize frame (`> max_frame_bytes`), or pushing past `max_items` returns `false` without allocating unbounded memory.

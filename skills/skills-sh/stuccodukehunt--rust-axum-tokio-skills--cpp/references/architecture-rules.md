# C++ — Detailed Architecture Guide (C++20 / RAII Ownership, std::span Bounds Safety, std::stop_token & Bounded Queues)

## 1. RAII Ownership, std::span Views & Zero Raw Owning Pointers

- Pass contiguous non-owning buffers exclusively as `std::span<const std::byte>` or `std::string_view` instead of raw `(const void*, size_t)` pointer-length pairs.
- Express exclusive ownership via `std::unique_ptr` or value RAII types, explicitly deleting copy constructors/assignments on mutex-bearing classes (`= delete`).
- Mark non-failing moves and accessors `noexcept` and annotate fallible return types with `[[nodiscard]]` so callers cannot ignore dropped frames or error codes.
- Validate every externally supplied frame length against an explicit `max_frame_bytes` ceiling before allocating or copying into internal buffers.
- Compile CI and debug test suites with `-Wall -Wextra -Wpedantic -Wconversion -Werror` (or `/W4 /permissive-` on MSVC) to surface narrowing conversions immediately.
- Run AddressSanitizer (`-fsanitize=address,undefined`) and ThreadSanitizer (`-fsanitize=thread`) on separate CI legs before every release tag.
- Avoid `std::shared_ptr` reference-count atomic traffic on hot worker paths when single-owner transfer via `std::move` suffices.

## 2. Cooperative Cancellation, Bounded Concurrency & Exception-Safe Teardown

- Use `std::jthread` paired with `std::stop_token` and `std::condition_variable_any::wait(lock, stop_token, pred)` so blocked consumers wake immediately on shutdown.
- Cap concurrent queues by both element count (`max_items`) and maximum element size (`max_frame_bytes`) so slow consumers apply deterministic backpressure.
- Release mutex locks before notifying condition variables or invoking caller callbacks to eliminate lock-order inversions and thundering-herd contention.
- Guarantee strict teardown ordering: request stop on producers, notify waiting consumers, join worker threads, and only then destroy shared queue state.
- Prefer `std::optional<T>` or `std::expected<T, E>` (C++23) over sentinel integers or output-pointer parameters for fallible pop/parse operations.
- Check integer arithmetic before multiplying element counts by strides (`count > SIZE_MAX / sizeof(T)`) when parsing binary wire protocols.
- Pin C++ standard version explicitly in `CMakeLists.txt` (`target_compile_features(... PUBLIC cxx_std_20)`) with compiler extensions disabled (`CMAKE_CXX_EXTENSIONS OFF`).

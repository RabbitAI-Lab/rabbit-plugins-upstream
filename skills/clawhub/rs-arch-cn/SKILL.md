---
name: rs-arch-cn
description: 在 Rust / Axum 模块化单体的需求设计、编码实现或重构前使用。约束 Workspace 依赖方向、领域建模、无状态解耦、有界 I/O 与编译期/CI 门禁。
disable-model-invocation: true
metadata:
  language: zh-CN
  translation_of: rs-arch
  version: "0.1.2"
---

# Rust / Axum 模块化单体军规

- **Invert First**：动工前先从失败模式、不变量、并发冲突与契约倒推，再定结构。
- **Workspace 边界**：依赖单向 `server → adapters → core`，`pub(crate)` 优先，最小公开面；`core` 纯函数零 I/O。
- **Rust 六边形**：仅在 I/O 边界定义小粒度 Port，静态分发优先，事务边界显式入参；复杂写路径用 DDD，辅助域用 Transaction Script，只读直查 Read Model。
- **Type-Driven**：Parse, Don't Validate；Newtype / ADT / Typestate 消灭非法状态；SSOT；小聚合、所有权优先、Single Writer。
- **Distributed-Ready**：模块零实现耦合、Schema 独占、跨模块 `#[non_exhaustive]` 版本化 Event + Read Model；Stateless First；端到端幂等 + Transactional Outbox；有界 I/O、安全操作才重试、不持锁跨 `.await`、阻塞走 `spawn_blocking`。
- **Primitives & Pipeline**：先剥离技术复杂度；`primitives` 拆独立子 crate 且复用 > 1，适配层 Thin Glue；静态 `tower::Layer` / `Extractor` / `tracing`，`thiserror` → RFC 9457；Fail-Fast Config + `Secret`；复用成熟生态，不魔改框架。
- **Zero Broken Windows**：生产目标 `#![forbid(unsafe_code)]` + `clippy` 禁 panic/unwrap；CI 跑 `fmt / clippy / test / cargo-deny` + 依赖图门禁；Rust `Locality of Behavior` 内聚，控函数复杂度；纯逻辑单测 + 适配层真实依赖 Contract Testing。

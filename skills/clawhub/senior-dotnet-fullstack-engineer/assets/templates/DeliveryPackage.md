# 交付说明 — <项目名> v<版本>

> 归档到 `docs/delivery/delivery-package.md`。这是交付包的**总入口**：接收方先读本文，再按角色跳转到对应文档。

| 项 | 值 |
| --- | --- |
| 交付版本 / 交付日期 | |
| 目标环境 | .NET 10 LTS / <UI 框架> / <数据库> / <OS> |
| 交付范围 | <模块与功能清单> |
| 验收结论 | 通过 / 有条件通过（遗留项见 §8） |
| 上线窗口 / 责任人 | |
| 回滚方式 | <一句话>（详见 `deployment-guide.md`） |
| 交付物校验 | 制品 SHA256 清单见 `artifacts/SHA256SUMS.txt` |

## 1. 交付内容清单

| # | 交付物 | 路径 / 位置 | 版本 | 说明 |
| --- | --- | --- | --- | --- |
| 1 | 应用包 / 容器镜像 | `artifacts/` | | SHA256: `…` |
| 2 | 数据库迁移脚本 | `docs/delivery/database/` | | 含回滚脚本 |
| 3 | 架构图 | `docs/architecture/` | | as-is 与 to-be 分册 |
| 4 | 接口文档 | `docs/delivery/api-reference.md` | | OpenAPI 导出 |

## 2. 系统架构与运行形态

- 组件与部署拓扑：见 `docs/architecture/c4-container.md`
- 运行时依赖清单：

| 依赖 | 版本要求 | 用途 | 缺失影响 |
| --- | --- | --- | --- |
| .NET Runtime | 10.0.x | 运行时 | 应用无法启动 |
| PostgreSQL | 16+ | 主库 | 核心功能不可用 |
| Redis | 7+ | 读缓存 | 降级直连 DB（性能下降） |
| 消息队列 | RabbitMQ 3.13+ | 异步事件 | 异步链路积压 |

## 3. 环境与部署前置

| 前置项 | 要求 | 检查方式 |
| --- | --- | --- |
| 服务器规格 | 4C8G × N | — |
| 端口 | 8080(HTTP)、9090(内部)、… | `ss -lntp` |
| 证书 | <域名> TLS 证书链完整 | `openssl s_client` |
| 字体（桌面端） | 需中文字体（内嵌或系统安装） | `fc-list :lang=zh` |
| 原生库（Linux 桌面） | `libfontconfig1`、`libSkiaSharp.so` | `ldd` |

## 4. 部署与验证

```bash
# 1. 拉取制品并校验
sha256sum -c artifacts/SHA256SUMS.txt

# 2. 配置（密钥不落明文，见 §6）
export ConnectionStrings__Default="Host=<host>;Database=<db>;Username=<user>;Password=<from-secret-store>"

# 3. 启动并等待就绪
./app --environment=Production &
curl -fsS http://127.0.0.1:8080/health/ready

# 4. 冒烟验证
curl -fsS -H "Authorization: Bearer <token>" http://127.0.0.1:8080/api/orders?page=1
```

验证用例与预期结果见 `test-report.md` §4。

## 5. 数据迁移

| 脚本 | 说明 | 预估耗时 | 可回滚 | 备注 |
| --- | --- | --- | --- | --- |
| `V20260101_01_AddIndex.sql` | 新增索引（在线） | | 是 | 大表分批 |
| `V20260101_02_AddColumn.sql` | 新增字段（可空） | | 是 | 无默认值 |

- 执行顺序：按序号；执行前备份关键表。
- 验证 SQL：见脚本内注释。
- 回滚方式：`scripts/rollback/`，已验证。

## 6. 配置与密钥

| 键 | 说明 | 来源 | 是否敏感 |
| --- | --- | --- | --- |
| `ConnectionStrings__Default` | 主库连接串 | 密钥管理/环境变量 | 是 |
| `Jwt__SigningKey` | 签名密钥 | 密钥管理 | 是 |
| `FeatureFlags__*` | 特性开关 | 配置中心 | 否 |

**交付包内不含任何真实凭据**；示例值均为占位符。

## 7. 监控与告警

| 指标 | 阈值 | 告警级别 | 处置手册 |
| --- | --- | --- | --- |
| 5xx 比例 | > 1% (5min) | P1 | `operations-runbook.md` §2 |
| P99 延迟 | > 500ms | P2 | §3 |
| GC 暂停 | > 200ms | P3 | §4 |
| 消息积压 | > 10000 | P1 | §5 |

## 8. 测试与质量结论

| 项 | 结果 |
| --- | --- |
| 用例总数 / 通过 / 失败 | |
| 覆盖率（核心域 / 总体） | |
| 性能压测 | QPS <…>，P99 <…>，机器 <规格> |
| 安全扫描 | 高危 0 / 中危 <n>（已处置说明） |
| 客户端真机矩阵 | 通过 / 未覆盖项 |

**已知问题与限制**：

| 编号 | 现象 | 影响 | 规避方式 | 计划解决版本 |
| --- | --- | --- | --- | --- |
| K-01 | | | | |

必须包含：EOL 依赖及其风险、临时降级方案、未覆盖的平台/场景/数据量级。

## 9. 文档索引（按角色）

| 角色 | 建议阅读顺序 |
| --- | --- |
| 业务方 | `user-manual.md` → `release-notes.md` |
| 运维 | `deployment-guide.md` → `operations-runbook.md` → §7 监控告警 |
| 开发/接手人 | `architecture/` → `api-reference.md` → `database/` → `handover/` |
| 安全/合规 | `security-review.md` → `compliance.md` → `database/` |

## 10. 支持与联系

| 角色 | 责任 | 联系方式 | 响应时限 |
| --- | --- | --- | --- |
| 一线支持 | | | 30 分钟 |
| 二线/研发 | | | 2 小时 |
| 升级（负责人） | | | 4 小时 |

## 11. 签收

| 角色 | 姓名 | 结论 | 日期 |
| --- | --- | --- | --- |
| 交付方技术负责人 | | | |
| 接收方技术负责人 | | | |
| 业务方代表 | | | |

# 生产故障排查、发布与可观测性

来源：Microsoft Learn「.NET 中的诊断」「诊断工具概述」「调试内存泄漏/高 CPU/死锁/ThreadPool 饥饿」「dotnet-monitor」。

## 1. 诊断工具箱

| 工具 | 用途 | 典型命令 |
| --- | --- | --- |
| `dotnet-counters` | 实时查看 CPU、GC 堆、GC 暂停、异常率、ThreadPool 队列与线程数 | `dotnet-counters monitor -p <pid> --refresh-interval 1` |
| `dotnet-trace` | 基于 EventPipe 采集 CPU/GC/ASP.NET Core 跟踪 | `dotnet-trace collect -p <pid> --providers Microsoft-DotNETCore-SampleProfiler` |
| `dotnet-dump` | 采集并分析 Windows/Linux 转储（含 SOS） | `dotnet-dump collect -p <pid>` → `dotnet-dump analyze core_*` |
| `dotnet-gcdump` | 采集 GC 堆转储，分析对象存活与引用 | `dotnet-gcdump collect -p <pid>` |
| `dotnet-stack` | 打印所有线程托管堆栈 | `dotnet-stack report -p <pid>` |
| `dotnet-monitor` | 生产常驻采集代理，支持规则触发收集与远程导出 | 按官方配置部署 sidecar |
| Dev Proxy | 模拟瞬时错误/限流/延迟，验证韧性策略 | `devproxy --config-file devproxyrc.json` |

安全提示：转储与跟踪包含进程完整内存，可能含敏感数据；按最高密级管理、加密存储、限定访问权限并在分析后及时清理。

## 2. 故障处置 SOP

1. **确认影响面**：错误率、延迟 P99、失败请求数、受影响租户/接口；建立时间线与变更关联（最近发布、配置变更、流量突增、依赖故障）。
2. **先止损**：按优先级选择回滚版本 → 摘流/限流 → 降级非核心功能 → 扩容 → 重启（仅作为临时手段且先抓转储）。
3. **取证**：在重启/扩容前保存 `dotnet-counters` 快照、转储/跟踪、日志与指标截图；保留现场是根因定位前提。
4. **定位根因**：按下方症状决策树验证假设，禁止在未定位时盲目调大线程池、超时或连接数。
5. **恢复与复盘**：确认错误率与延迟回到基线 → 数据一致性核对与补偿 → 复盘（时间线、根因、改进项、责任人、防复发措施）。

## 3. 症状决策树

| 症状 | 首要检查 | 常见根因 |
| --- | --- | --- |
| 内存持续上涨 / OOMKilled | `dotnet-counters` 的 `gc.heap.size` + `dotnet-dump` 中 `dumpheap -stat`、`gcroot` | 静态集合/缓存无过期、事件未退订、大对象 LOH 碎片、HttpClient 未复用、容器内存限制与 GC 堆上限不匹配 |
| CPU 持续高 | `dotnet-counters` → `dotnet-trace` / `perf` 火焰图 | 正则回溯、频繁序列化/反射、热路径高频分配、死循环、GC 频繁触发 |
| GC 暂停长 / 吞吐骤降 | `dotnet.gc.pause.time`、Gen2/LOH 回收次数 | 大对象频繁分配、内存压力、未设置容器堆上限导致频繁 Full GC |
| ThreadPool 饥饿（请求排队但 CPU 低） | `dotnet.thread_pool.queue.length`、`dotnet-stack` | `.Result`/`.Wait()` 同步阻塞、锁竞争、同步 I/O |
| 死锁 | `dotnet-dump analyze` 的 `threads`、`syncblk` | 锁顺序不一致、同步上下文死锁、异步锁误用 |
| 响应慢但自身资源空闲 | OpenTelemetry Span 依赖耗时、DB 慢查询日志、下游错误率 | 下游慢、缺索引、连接池耗尽、无超时导致请求堆积 |
| 进程意外退出 | 事件日志、`dotnet-monitor` 崩溃转储 | `BackgroundService` 未捕获异常、StackOverflowException、原生依赖崩溃 |

## 4. 可观测性标准

- **三大支柱**：OpenTelemetry 统一 Metrics / Logs / Traces，导出至 Prometheus + Grafana / OTLP 后端；`ILogger<T>` 走结构化 JSON，`ActivitySource` 埋关键业务 Span。
- **四类黄金信号**：流量（QPS/消息速率）、错误（5xx/业务失败/超时/DLQ）、延迟（P50/P95/P99，按依赖拆分）、饱和度（CPU、内存、GC 暂停、ThreadPool 队列、连接池、磁盘）。
- **关联 ID**：统一 `traceId` 贯穿入口、日志、下游 HTTP 头（W3C `traceparent`）与消息头，禁止把全部上下文拼成不可查询字符串。
- **告警分级**：页面级告警仅针对 SLO  burn-rate 与核心链路不可用；慢查询、重试激增、熔断开启用工单/看板跟踪；告警必须附 runbook 链接。

## 5. 发布与变更 SOP

1. **发布前**：CI 全绿、迁移 SQL 审核与预发演练、配置差异核对、回滚包与回滚脚本就绪、依赖版本与 EOL 检查。
2. **发布策略**：优先滚动 + 金丝雀（1% → 10% → 50% → 100%），每阶段观察错误率、P99、GC 与业务指标；数据库变更遵循扩展-迁移-收缩（Expand/Migrate/Contract）。
3. **健康检查**：`/health`（存活）、`/health/ready`（就绪，含关键依赖检查）、`/health/live`；就绪探针失败自动摘流，避免发布期间流量打到未就绪实例。
4. **优雅停机**：响应 `SIGTERM`，停止接收新请求、等待在途请求完成、释放后台服务；Kubernetes `terminationGracePeriodSeconds` 大于应用最长请求超时。
5. **回滚触发条件**：5xx 超阈值、P99 明显劣化、数据异常、熔断频繁开启；回滚时同样评估 Schema 兼容性（只做向后兼容的降级）。

## 6. 容器与运行时配置要点

- 生产镜像与使用中的 TFM 保持一致：`net8.0` 用 `mcr.microsoft.com/dotnet/aspnet:8.0`，`net10.0` 用 `mcr.microsoft.com/dotnet/aspnet:10.0`；非 root 运行；明确 `DOTNET_GCHeapHardLimit` 与容器内存 limit 的关系。注意 .NET 8 已 EOL，使用 8.0 镜像时应强化镜像漏洞扫描与网络隔离，并规划升级至 10.0。
- 开启 `DOTNET_EnableDiagnostics=1` 以保证诊断工具可用（若安全策略要求关闭，须有替代采集方案）。
- 不要在容器中使用 `Server GC` 默认核数导致过度内存占用时，显式设置 `DOTNET_PROCESSOR_COUNT` 或调整容器 CPU 限额。

## 7. 客户端（WPF / MAUI / Avalonia）故障处置

### 7.1 现场采集

| 平台 | 崩溃转储 | 性能/卡顿 | 日志位置 |
| --- | --- | --- | --- |
| WPF（Windows） | WER LocalDumps（注册表 `HKLM\SOFTWARE\Microsoft\Windows\Windows Error Reporting\LocalDumps\<exe>`）、`procdump -ma -e 1 -o <pid>`、应用内 `Environment.FailFast` 前自采 | `dotnet-counters`/`dotnet-trace`/`dotnet-dump` 附加进程；ETW（`Microsoft-Windows-WPF`，PerfView）；VS 诊断工具 | `%LocalAppData%\<App>\logs`，ETW/事件日志中的 `.NET Runtime` 事件 |
| .NET MAUI Android | `adb logcat -b crash`、`adb shell dumpsys dropbox --print data_app_crash`、Google Play/Firebase Crashlytics 崩溃栈 | `adb shell dumpsys gfxinfo <pkg> framestats`、`dotnet-trace` 附加（debuggable 包）、Perfetto | Crashlytics/Sentry；`logcat` 过滤 `mono-rt`/`AndroidRuntime` |
| MAUI iOS/MacCatalyst | Xcode Organizer 崩溃报告、TestFlight 崩溃反馈、符号化 `.dSYM`；Sentry | Instruments（Time Profiler、Core Animation、Allocations）、MetricKit | 设备日志 / Sentry |
| Avalonia（桌面） | 应用内 `AppDomain.UnhandledException` + `Dispatcher.UIThread.UnhandledException` 写日志；Linux `coredumpctl`；Windows 同 WPF | `dotnet-counters`/`dotnet-dump`（Avalonia 进程即普通 .NET 进程）、Debug 构建 `AttachDevTools()`、Linux `perf` | XDG 目录 `~/.local/share/<App>/logs`、`%LocalAppData%\<App>\logs` |

### 7.2 症状决策树（客户端）

| 症状 | 首要检查 | 常见根因 |
| --- | --- | --- |
| 界面冻结但进程存活、CPU 低 | `dotnet-stack`/转储看 UI 线程堆栈；是否有同步等待 | UI 线程上 `.Result`/`.Wait()`/同步 IO/同步 `Dispatcher.Invoke` 互等死锁；长循环阻塞消息泵 |
| 界面卡顿、帧率低、CPU 高 | UI 线程 CPU 采样、布局/渲染耗时、虚拟化是否生效 | 大数据列表未虚拟化或容器未回收、项模板过重（多层 `StackPanel`）、每秒多次属性变更/集合重置、位图未降采样、阴影/模糊特效 |
| 内存持续增长 | `dotnet-counters` + `dotnet-gcdump` 基线对比、`dotnet-dump` `gcroot`；句柄数（`!handle`） | 事件订阅未解除（`PropertyChanged`、静态事件、`SystemEvents`）、页面/Handler 未释放、大图与流未释放、绑定到常驻单例、静态缓存无上限 |
| 句柄/GDI 对象增长 | 任务管理器/`!handle` 句柄数，GDI 对象计数 | `HwndSource`/WinForms/WebView2 未 `Dispose`、P/Invoke 句柄未封装 `SafeHandle`、`Icon`/`Bitmap` 未释放 |
| 随机崩溃（跨线程） | 崩溃栈是否在渲染/绑定/集合通知 | 后台线程修改 `ObservableCollection`/绑定属性、关闭 `CheckForIllegalCrossThreadCalls`、非 UI 线程创建控件 |
| 启动后立即退出 | `AppDomain.UnhandledException`、`TaskScheduler.UnobservedTaskException` 日志；启动期依赖/配置校验 | DI 解析失败、`IOptions` 校验失败、`SecureStorage` 异常未捕获、缺少原生依赖（Linux `libfontconfig`、`libSkiaSharp`）、单实例互斥冲突 |
| 仅 Release 崩溃 / 功能缺失 | 是否开启裁剪或 AOT；反射/序列化/DI 扫描 | `PublishTrimmed`/`PublishAot` 裁剪掉反射目标、`{Binding}` 未编译、`System.Text.Json` 未用源生成、第三方库不兼容 AOT |
| Linux/信创显示方块字或输入法异常 | 系统字体列表（`fc-list`）、`libfontconfig`、IME 进程 | 未内嵌 CJK 字体或未配置回退链、缺少 fontconfig/harfbuzz、fcitx/ibus 与 Avalonia X11 后端不兼容、Wayland 会话差异 |
| 更新失败 / 杀软拦截 | 安装包签名、更新包校验、权限 | 未签名或证书过期、自动更新写入无权限目录（应写 `%LocalAppData%`/用户目录）、更新包未验签、文件被占用未重启替换 |

### 7.3 客户端发布与回滚

1. **发布前**：Release 包（含裁剪/AOT）全路径冒烟；签名校验（`signtool verify`/`codesign -dv`）；版本号与更新清单一致；崩溃上报与日志开关可用；灰度渠道（内测/百分比）就绪。
2. **发布**：灰度 → 观察崩溃率、启动耗时、UI 卡顿率、更新成功率 → 全量；移动端分阶段发布（Google Play staged rollout / TestFlight）；桌面端保留上一版本安装包与数据迁移脚本。
3. **回滚**：停止推送新版本 → 更新清单指向上一版本（服务端强制降级或提示重装）→ 校验本地数据与配置向后兼容（降级可能不识别新版本数据格式，需前向兼容设计或备份恢复）→ 公告与支持。
4. **可观测**：崩溃率（按版本/OS/机型）、启动耗时 P50/P90、UI 卡顿/ANR 率、内存峰值、更新成功率、关键操作成功率；上报必须脱敏（不含令牌、卡号、身份证、完整路径中的用户名）。

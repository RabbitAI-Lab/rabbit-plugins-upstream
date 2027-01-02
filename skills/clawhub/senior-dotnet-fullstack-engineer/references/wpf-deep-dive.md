# WPF 深度参考（.NET 8 / .NET 10）

基线：`net8.0-windows`（C# 12）与 `net10.0-windows`（C# 14，LTS）；`<UseWPF>true</UseWPF>`，SDK 用 `Microsoft.NET.Sdk`。来源：Microsoft Learn「Windows Presentation Foundation (WPF)」「WPF 应用程序性能」「WPF 迁移指南」「Windows 桌面 .NET 新功能」。

## 1. 版本与项目结构

| 能力 | `net8.0-windows` | `net10.0-windows` |
| --- | --- | --- |
| 内置 WPF、XAML 编译、BAML | 可用 | 可用 |
| `ThemeMode` / Fluent 主题（`Window.ThemeMode`、`Application.ThemeMode`） | 不可用（.NET 9+） | 可用 |
| Fluent 样式下的控件性能与若干缺陷修复 | 无 | 随版本修复 |
| Windows SDK 投影（WinRT/WinUI API） | 需把 TFM 设为 `net8.0-windows10.0.19041.0` 等 | `net10.0-windows10.0.19041.0` |
| `LibraryImport` 源生成 P/Invoke | 可用（.NET 7+） | 可用 |
| `PublishAot` / `PublishTrimmed` | WPF 不支持（XAML/BAML 依赖反射与运行时生成） | 同左，勿开启 |

- 典型工程：`MyApp.Desktop`（`net8.0-windows` 或 `net10.0-windows`，`UseWPF=true`、`UseWindowsForms=true` 仅在需要 `WindowsFormsHost` 时）→ 引用 `MyApp.Core`（`net8.0`，ViewModel/应用服务/领域，无 WPF 依赖）→ 引用 `MyApp.Infrastructure`（API 客户端、本地库）。**ViewModel 与业务逻辑放在无 UI 依赖的 `net8.0` 类库**，才能用普通 xUnit 直接测试并跨 WPF/MAUI/Avalonia 复用。
- `Directory.Build.props`：`<Nullable>enable</Nullable>`、`<ImplicitUsings>enable</ImplicitUsings>`、`<ApplicationManifest>` 声明 PerMonitorV2 DPI、`<SatelliteResourceLanguages>` 裁剪本地化程序集。
- 应用清单必须声明 DPI 与 Windows 版本兼容：
  ```xml
  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness>
      <longPathAware xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">true</longPathAware>
    </windowsSettings>
  </application>
  ```
- 启动模型：`App.xaml` 去掉 `StartupUri`，在 `OnStartup` 构建 `IHost`（见 §9），`ShutdownMode` 明确为 `OnMainWindowClose` 或 `OnExplicitShutdown`，并处理 `DispatcherUnhandledException`、`AppDomain.UnhandledException`、`TaskScheduler.UnobservedTaskException` 三类兜底。

## 2. 依赖属性与属性系统

- 注册：`DependencyProperty.Register(nameof(Foo), typeof(string), typeof(MyControl), new FrameworkPropertyMetadata(defaultValue, FrameworkPropertyMetadataOptions.AffectsRender | BindsTwoWayByDefault, OnFooChanged, CoerceFoo))`。
- **默认值必须是不可变值或共享安全实例**：`FrameworkPropertyMetadata` 的默认值在依赖属性系统中按类型共享，集合/可变对象默认值要用 `null` + 在 `ChangeValue`/构造函数中赋值，否则多实例串数据。
- 只读依赖属性用 `RegisterReadOnly` + `DependencyPropertyKey`，`Key` 字段保持 `private`/`internal`，对外只暴露 `DependencyProperty`。
- 附加属性：`RegisterAttached`，访问器 `GetX/SetX` 为 `static`；行为（Behavior）常以附加属性 + `OnChanged` 订阅实现，注意在 `OnChanged` 中解绑旧对象事件，避免泄漏。
- 值优先级（高→低）：动画 → 本地值（`SetValue`/绑定）→ 模板属性（`TemplateBinding` 属本地值级别）→ 样式 Setter/Trigger → 主题样式 → 属性继承 → 元数据默认值。**在代码中覆盖绑定值时用 `SetCurrentValue`**，`SetValue` 会取代绑定导致"绑定失效"。
- `DependencyObject` 有线程亲和性（`DispatcherObject.VerifyAccess`）；依赖属性、`Freezable` 在非创建线程访问会抛 `InvalidOperationException`。后台构造的 `Brush`/`BitmapImage`/`Geometry` 需 `Freeze()` 后才能跨线程共享。

## 3. 绑定、模板与验证

- 绑定模式与更新时机：`TwoWay` + `UpdateSourceTrigger=PropertyChanged` 对输入框逐键同步，`LostFocus` 为默认；搜索框用 `Delay=250` 做防抖，避免每键触发查询；`Explicit` 配合 `BindingExpression.UpdateSource()` 做提交式编辑。
- 绑定诊断：`PresentationTraceSources.SetTraceLevel(binding, PresentationTraceLevel.High)` 定位单条绑定；全局在 `App.xaml.cs` 设 `PresentationTraceSources.DataBindingSource.Switch.Level = SourceLevels.Warning`，并在 `TraceListener` 中把 `System.Windows.Data Warning: 4`（找不到源属性）与 `Error: 40`（路径错误）视为缺陷——绑定错误是 WPF 最常见的静默功能失效来源。
- 集合绑定：`ObservableCollection<T>` 发 `PropertyChanged`/`CollectionChanged`；`ObservableCollection` 无批量通知，批量填充时应替换整个集合引用或使用支持 `AddRange`/`Reset` 的实现（`RangeObservableCollection<T>`），避免 N 次布局与 `CollectionView` 刷新。
- 跨线程：`ObservableCollection` 被后台线程修改会在绑定层抛 `NotSupportedException`；正确做法是回到 UI 线程修改，或对确实需要后台填充的长列表使用 `BindingOperations.EnableCollectionSynchronization(collection, lockObj)`（并保证锁粒度，仅用于确定需要时）。
- `ICollectionView`（`CollectionViewSource.GetDefaultView`）支持排序/筛选/分组/当前项；**同一 `CollectionView` 共享于所有绑定该集合的控件**，排序筛选会互相影响，需要隔离时用 `new ListCollectionView(list)`；`IEditableObject` + `CollectionViewSource` 提供事务式编辑（提交/取消）。
- 大集合筛选：优先在数据库/服务端过滤分页，或使用 `ICollectionView` 的 `Filter` + `DeferRefresh()` 包裹批量操作；`Refresh()` 是 O(n) 且触发重新生成容器，禁止在滚动或逐键输入中调用。
- 模板：`DataTemplate`（内容）、`ControlTemplate`（控件外观）、`DataTemplateSelector`（按类型/状态选模板）、`HierarchicalDataTemplate`（树）。`TemplateBinding` 只能单向，用于 `ControlTemplate` 内绑定控件自身属性；需要双向或经过转换器时用 `{Binding RelativeSource={RelativeSource TemplatedParent}}`。
- 样式：`Style` 的 `BasedOn` 继承、`Triggers`（`DataTrigger`、`MultiDataTrigger`、`EventTrigger`）、`DynamicResource`（主题切换、运行时换肤）与 `StaticResource`（性能更好、编译期解析）按需选择；`ResourceDictionary` 用 `MergedDictionaries` 组织，`pack://application:,,,/` URI 引用程序集资源，注意字典合并顺序（后者覆盖前者）与 `x:Key` 冲突。
- 验证：实现 `INotifyDataErrorInfo`（异步、多错误，优先）或 `IDataErrorInfo`（同步、兼容旧代码）；`ValidationRules` 用于纯视图层规则；`Validation.ErrorTemplate` 定义错误呈现（`Adorner`）；`Validation.HasError`、`Validation.Errors` 驱动提示；提交前 `Validation.GetHasError(element)` 或 ViewModel 统一校验状态，禁止只靠 `MessageBox` 阻断流程。

## 4. 路由事件、命令与自定义控件

- 路由事件：`Bubbling`、`Tunneling`（`Preview*`）、`Direct`；`e.Handled = true` 阻断冒泡；需要"已被处理仍观察"时用 `AddHandler(Event, handler, handledEventsToo: true)`；自定义事件用 `RegisterRoutedEvent`，命名 `PreviewXxx`/`Xxx` 成对。
- 命令：ViewModel 暴露 `ICommand`（`CommunityToolkit.Mvvm` 的 `[RelayCommand]` 生成 `AsyncRelayCommand`/`RelayCommand`，带 `CanExecute` 与异步并发禁用）；`RoutedCommand` 仅适合与 `CommandBinding` 绑定的 UI 级操作（剪切/复制）。`AsyncRelayCommand` 默认禁止并发执行，长任务要传 `CancellationToken` 并暴露 `IsRunning` 给界面。
- 自定义控件两法：
  - **Lookless 自定义控件**（推荐做通用控件）：继承 `Control`/`ItemsControl`/`ContentControl`，静态构造函数 `DefaultStyleKeyProperty.OverrideMetadata(typeof(MyControl), new FrameworkPropertyMetadata(typeof(MyControl)))`，`Themes/Generic.xaml` 放默认 `ControlTemplate`；用 `TemplatePart` 标注模板部件；用 `VisualStateManager` 与 `VisualStateGroups` 定义 `Normal/PointerOver/Disabled/Focused` 等状态，模板内用 `VisualStateManager.GoToState` 替代代码直接改属性；`OnApplyTemplate` 中 `GetTemplateChild` 并解绑旧部件。
  - **UserControl**：组合已有控件，适合页面级复用；仍须把可配置项做成依赖属性，禁止直接暴露内部子控件给外部。
- 容器回收：`ItemsControl` 虚拟化时容器会被复用，**不要用事件处理器或外部字典强引用容器**，状态应绑定到数据项；`ItemContainerGenerator` 的 `ContainerFromItem` 结果不可缓存。

## 5. 布局与渲染

- 布局两阶段：`Measure`（`DesiredSize`）→ `Arrange`（`RenderSize`）；`AffectsMeasure`/`AffectsArrange`/`AffectsRender` 决定失效范围；避免在 `MeasureOverride` 中做数据查询或分配大对象。
- 面板选择：`Grid`（有行列约束，性能可预测）> `DockPanel` > `StackPanel`（单向堆叠，无限宽时虚拟化失效）；避免深层嵌套 `StackPanel` 包 `ScrollViewer`；列表项模板用 `Grid` 而非多层 `StackPanel`。
- 虚拟化：`ListBox`/`ListView`/`DataGrid` 需 `ScrollViewer.CanContentScroll=True` 且 `VirtualizingPanel.IsVirtualizing=True`、`VirtualizationMode=Recycling`；分组时设 `VirtualizingPanel.IsVirtualizingWhenGrouping=True`；`ScrollUnit=Pixel` 支持像素滚动但回收行为不同；**用 `ScrollViewer` 包裹 `ItemsControl` 会破坏虚拟化**（`ItemsControl` 自身没有 `ScrollViewer`）。
- 渲染优化：`RenderOptions.BitmapScalingMode=LowQuality`（缩略图/动画）、`CacheMode=BitmapCache`（复杂静态视觉，注意缩放模糊与内存）、`SnapsToDevicePixels`/`UseLayoutRounding`（清晰边缘，避免亚像素抖动）、`TextOptions.TextFormattingMode=Display`（小字号文本清晰度，需实测）；高刷新率下避免 `Timeline.DesiredFrameRate` 过高的动画。
- 频繁刷新：图表/实时曲线用 `DrawingVisual`/`OnRender` 自绘或 `WriteableBitmap`/`DrawingContext`，而非频繁重建控件树；批量变更包在 `Dispatcher.DisableProcessing()`（谨慎，减少重入）或 `BeginInit`/`EndInit` 之间；优先 `DispatcherPriority.Background`/`Render` 合并刷新，一个渲染帧内合并多次更新。
- 视觉树遍历：`VisualTreeHelper.GetChildrenCount/GetChild`、`LogicalTreeHelper`（逻辑树）；不要依赖 `VisualTreeHelper` 做业务逻辑，查找模板元素用 `TemplatePart` 或 `FindName`。

## 6. Dispatcher 与线程模型

- UI 线程为 STA 线程；所有 `DependencyObject`/`Visual` 都在该线程创建与访问。
- 优先级（高→低）：`Send` > `Normal` > `DataBind` > `Render` > `Loaded` > `Background` > `ContextIdle` > `ApplicationIdle` > `SystemIdle`；后台续体用 `Background`，可延迟的懒加载用 `ContextIdle`/`ApplicationIdle`，避免占用 `Render` 导致掉帧。
- 异步回 UI：`await` 在 UI 线程发起的调用会经 `DispatcherSynchronizationContext` 回到 UI；在 `Task.Run` 中 `await` 同一任务后可以用 `Dispatcher.InvokeAsync` 回 UI；类库内部用 `ConfigureAwait(false)`，**回到 UI 的那一层必须显式调度**，不要假设 `SynchronizationContext` 存在。
- **禁止后台线程同步 `Dispatcher.Invoke`**：若 UI 线程此时在等待后台线程（如 `Task.Wait()` 或 `lock`），双向等待产生死锁；统一用 `InvokeAsync` + `await`（`DispatcherOperationTask`）。
- `DispatcherFrame`（`PushFrame`）会造成消息重入与状态不一致（模态等待里再次触发同一事件），除兼容旧代码外禁止；用 `async/await` 与 `TaskCompletionSource` 实现"等待用户确认"。
- 后台线程更新 UI 的正确形态：
  ```csharp
  await Task.Run(() => ComputeHeavy(input), ct);          // 后台
  Items.Clear();                                           // 回到 UI 线程（await 已捕获上下文）
  foreach (var item in results) Items.Add(item);
  ```
- `Dispatcher` 关闭阶段：`InvokeAsync` 可能永远不执行；关闭时取消所有 token，`Dispatcher.InvokeAsync` 前判断 `Dispatcher.HasShutdownStarted`。
- 冻结与共享：跨线程创建的 `Pen`/`Brush`/`Geometry`/`BitmapSource` 调用 `Freeze()`；`BitmapImage` 用 `BeginInit()/CacheOption=OnLoad/EndInit()` 或 `BitmapFrame.Create(stream, BitmapCreateOptions.None, BitmapCacheOption.OnLoad)` 一次性解码，避免持有文件流与 UI 线程回调。

## 7. 内存与资源泄漏（WPF 高发）

| 泄漏源 | 识别 | 处理 |
| --- | --- | --- |
| 事件订阅未解除（`PropertyChanged`、`CollectionChanged`、单例事件、`SystemEvents`、`CommandManager.RequerySuggested`） | `!gcroot` 指向事件的 publisher | 弱事件（`WeakEventManager`）、`WeakReferenceMessenger`、在 `Unloaded`/`Closed` 解除订阅 |
| 绑定到静态属性/静态事件、绑定到 `DataContext` 之外的常驻对象 | 绑定表保留对目标与源的引用 | `BindingOperations.ClearBinding/ClearAllBindings`；静态事件用弱事件 |
| 定时器（`DispatcherTimer`、`System.Timers.Timer`、`System.Threading.Timer`） | 定时器回调闭包持有窗口/VM | 停止并 `Dispose`，在 `Closed` 取消注册；闭包用 `WeakReference` 或服务作用域 |
| `HwndSource` / `WindowsFormsHost` / WebView2 未释放 | 原生窗口句柄累积、`User32` 句柄数增长（`!handle`） | 显式 `Dispose`，`Closed` 时移除 hook |
| `Image` 持有大位图、`BitmapImage` 流未关闭 | 内存随翻页增长 | `CacheOption=OnLoad`、按显示尺寸 `DecodePixelWidth`、释放旧源 |
| 非托管内存（P/Invoke 分配、GDI 对象） | `dotnet-counters` 私有字节与托管堆差异 | `SafeHandle`、`Marshal.FreeHGlobal`、GDI 对象 `DeleteObject` |
| 容器/控件强引用（`static Dictionary<Guid, Control>`、缓存 `ContainerFromItem`） | `!gcroot` 指向静态容器 | 改数据驱动、`WeakReference`、LRU 上限 |

- 诊断工具链（.NET 8/10 通用）：`dotnet-dump collect -p <pid>` + `dotnet-dump analyze`（`dumpheap -stat`、`gcroot`、`dumpheap -type System.Windows`）；`dotnet-gcdump collect -p <pid>` 对比基线（Visual Studio 打开 `.gcdump` 看增量）；`dotnet-counters monitor -p <pid> System.Runtime`（GC 堆、Gen2、Loh、线程池）；`dotnet-trace`（CPU 采样，`Microsoft-DotNetCore-SampleProfiler`）；`PerfView`（ETW、分配栈、`Microsoft-Windows-WPF` 事件）；`dotnet-monitor` 作为生产侧采集入口。
- 首要验证指标：`GC Heap Size`、`Gen 2 GC Count`、`Working Set`/`Private Bytes`、`Handle Count`、`UI Thread 响应时间`（自定义 `DispatcherTimer` 心跳测量 `Render` 延迟）；发布后持续观测 `% Time in GC`。
- 静态系统监视事件（`SystemEvents.DisplaySettingsChanged` 等）是 WPF 经典泄漏点；能不用则不用，必须用时在窗口 `Closed` 解绑。

## 8. 互操作（Win32 / COM / Web / WinRT）

- P/Invoke：`[LibraryImport]`（.NET 7+ 源生成，需 `AllowUnsafeBlocks` 或 `Partial` 方法）优先于 `[DllImport]`；`SetLastError=true` + `Marshal.GetLastWin32Error()` 立即取错误码（`throw new Win32Exception(Marshal.GetLastWin32Error())`）；`SafeHandle` 封装句柄；字符串统一 `CharSet.Unicode`；注意 x64/arm64 结构体对齐与 `IntPtr` 宽度。
- `HwndSource`：`HwndSource.FromVisual(this)` 或 `new HwndSource(new HwndSourceParameters(...))`；`AddHook` 处理 `WM_*` 消息必须判断是否已处理，避免吞掉系统消息；`RemoveHook` 于 `Dispose`。
- `HwndHost` 嵌入原生窗口（如 OBS 预览、视频渲染）；`WindowsFormsHost` 仅在有 WinForms 控件依赖时使用，注意 airspace（空域）问题——WPF 内容无法覆盖在其上，重叠弹层需用独立窗口。
- WebView2：`Microsoft.Web.WebView2.Wpf.WebView2`，`EnsureCoreWebView2Async`、`WebMessageReceived` 桥接、`CoreWebView2.SetVirtualHostNameToFolderMapping` 映射本地资源；禁止 `--disable-web-security` 等不安全开关；用户数据目录 `CoreWebView2Environment` 显式指定，升级后清理旧版本目录。
- WinRT API：把 TFM 设为 `net10.0-windows10.0.19041.0`（或更高）以投影 `Windows.*` 命名空间（如 `Windows.Graphics.Capture`、`Windows.Security.Credentials`）；注意 CsWinRT 版本与 `WindowsSdkPackageVersion`。
- 全局钩子/键盘钩子用 `SetWindowsHookEx` 需消息循环，注意 32/64 位隔离；剪贴板访问用 `Clipboard`（`Clipboard.SetDataObject(..., true)`），敏感数据不落剪贴板或使用自定义格式并设 `CopyItems`。
- 进程与权限：`Process.Start` 仅传参数数组，不拼接 `ProcessStartInfo.Arguments` 字符串（命令注入）；UAC `app.manifest` `requestedExecutionLevel=asInvoker` 为默认；需管理员权限的操作单独提权进程，不在主进程提权。

## 9. 应用架构、DI 与导航

```csharp
public partial class App : Application
{
    private readonly IHost _host;

    public App()
    {
        _host = Host.CreateDefaultBuilder()
            .ConfigureServices((ctx, services) =>
            {
                services.AddSingleton<INavigationService, NavigationService>();
                services.AddSingleton<IDialogService, DialogService>();
                services.AddSingleton<MainWindow>();
                services.AddSingleton<MainViewModel>();
                services.AddSingleton<IApiClient, ApiClient>();        // AddHttpClient 注入
                services.AddHttpClient<IApiClient, ApiClient>(c => c.BaseAddress = new Uri("https://api.example.com"))
                        .AddStandardResilienceHandler();
            })
            .Build();
    }

    protected override async void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);
        await _host.StartAsync().ConfigureAwait(true);             // 仅此处允许 async void（应用启动）
        var window = _host.Services.GetRequiredService<MainWindow>();
        MainWindow = window;
        window.Show();
    }

    protected override async void OnExit(ExitEventArgs e)
    {
        await _host.StopAsync(TimeSpan.FromSeconds(5)).ConfigureAwait(true);
        _host.Dispose();
        base.OnExit(e);
    }
}
```

- 导航：`INavigationService` 抽象（`ShowShell<TViewModel>()`、`ShowDialog<TViewModel, TResult>()`），内部用 `IServiceProvider` 解析窗口/ViewModel，**ViewModel 不接触 `Window`**；关闭请求通过 `IDialogService`/`IRegionAware` 或窗口服务事件回调。
- `DataContext = new MainViewModel()` 仅允许在 XAML 设计时（`d:DataContext`）。
- 单实例：`Mutex`（`Global\` 前缀需注意权限）+ 命名管道/`WM_COPYDATA` 把激活命令转发给已存在实例；`Application.Current.Activate()` 恢复主窗口。
- 配置：`IConfiguration` + `IOptions<T>` 校验（`ValidateOnStart`），用户级设置存 `%LocalAppData%`，凭据存 Windows 凭据管理器/DPAPI（`ProtectedData` 仅当前用户、`DataProtectionScope.CurrentUser`）。
- 日志：`ILogger<T>` + 结构化 sink（文件/Serilog/OpenTelemetry）；UI 线程未处理异常统一进 `DispatcherUnhandledException`，标记 `e.Handled=true` 仅限可恢复异常，不可恢复时先落盘再退出；崩溃上报含版本、OS、模块信息与脱敏后的堆栈。

## 10. 性能（启动 / 渲染 / 内存）

- 启动：分批加载——`Window` 先显示骨架，重型页面在 `Loaded` 后按 `DispatcherPriority.ContextIdle` 延迟初始化；避免启动期同步 IO、XML 反序列化、反射扫描程序集、`ResourceDictionary` 大字典一次性加载；`PublishReadyToRun=true`（部署到 .NET 运行时后减少 JIT）；`PublishSingleFile` 与 `SelfContained` 权衡体积与启动（单文件首次解压会变慢，可设 `EnableCompressionInSingleFile=false`）。
- 渲染帧预算 16.7 ms（60 Hz）/ 8.3 ms（120 Hz）；用 `CompositionTarget.Rendering` 测帧间隔，超时定位到布局或绘制；`UpdateLayout` 调用位置若在循环内即为高风险。
- 数据绑定性能：`x:DataType` 不适用于 WPF（那是 Avalonia/MAUI 概念），WPF 用 `Binding` 字符串路径的反射成本在大量行上显著，优先 `ObservableCollection` +  virtualization + 简单模板；不要在 `DataTemplate` 中放转换器做重计算（转换器每行每绑定调用一次），预处理到 ViewModel。
- 内存预算：位图按显示尺寸解码、翻页释放；长时间运行的应用做内存基线（空载/满载/切换页面 50 次后）并纳入 CI/手工回归。
- 发布：`dotnet publish -c Release -r win-x64 --self-contained true -p:PublishReadyToRun=true`（或 framework-dependent 以减少体积）；`PublishSingleFile` + WPF 需 `IncludeNativeLibrariesForSelfExtract=true`；MSIX 负责自动更新（`App Installer`），或 WiX Toolset v5/v6 MSI + Velopack/Squirrel 增量更新；安装包与可执行文件**必须签名**（EV/OV 证书或 Azure Trusted Signing），否则 SmartScreen 与杀软误报不可控。

## 11. 可访问性与本地化

- 控件必须提供 `AutomationProperties.Name`（`TextBlock`/`Image` 等非交互文本作为标签时用 `AutomationProperties.LabeledBy`），自定义控件重写 `OnCreateAutomationPeer` 返回 `AutomationPeer` 并实现 `IInvokeProvider`/`IValueProvider`；`AutomationProperties.LiveSetting` 提示读屏器动态内容。
- 键盘：全部功能可达、Tab 顺序符合视觉顺序、`AccessKey`（`_`）与 `InputBindings` 快捷键、焦点可视化（`FocusVisualStyle`）不得移除、`KeyboardNavigation.TabNavigation` 正确设置；模态对话框正确设置 `Owner` 与焦点。
- 高 DPI：`VisualTreeHelper.GetDpi`、`OnDpiChanged` 重新计算尺寸/图片解码尺寸；图标用矢量（`Path`/`Geometry`）或按 DPI 提供多套位图；避免硬编码像素尺寸。
- 本地化：`.resx` 资源 + `ResourceManager`，`x:Uid`/`{x:Static}` 绑定字符串（`LocExtension` 或 `Binding` 到资源）；`Language` 属性影响数字/日期格式；`FlowDirection` 支持 RTL；禁止字符串拼接句子，用完整格式串 + `CultureInfo`。

## 12. 测试

- ViewModel/领域：`net8.0` 类库 + xUnit，无 UI 依赖；异步用 `await`，不用 `Thread.Sleep`。
- 需要 STA 的测试（`Dispatcher`、`ObservableCollection` 绑定、`Window` 构造）：`Xunit.StaFact` 的 `[StaFact]`/`[StaTheory]`；`Dispatcher` 相关用 `Dispatcher.CurrentDispatcher` 的测试需在消息循环上下文，优先把可测逻辑抽到无 Dispatcher 的服务中。
- UI 自动化：FlaUI（UIA3）对关键路径冒烟，控件补 `AutomationId`；测试前用 `PresentationTraceSources` 断言无绑定错误输出。
- 发布前检查：绑定错误日志为零、`dotnet-counters` 空载/稳态内存基线、启动耗时（冷启动 < 目标值）、高 DPI（125%/150%/200%）与深色主题下目视检查。

## 13. .NET Framework 4.8 → .NET 8/10 迁移要点

- 步骤：先迁类库（`netstandard2.0`/`net8.0`）→ 再迁入口项目 → 逐项替换不兼容 API → 回归 WPF 视觉与打印/报表/第三方控件。
- 常见不兼容：`AppDomain`（隔离/卸载插件改 `AssemblyLoadContext`）、`Remoting`（改 gRPC/HTTP/命名管道）、`BinaryFormatter`（.NET 9 起彻底移除，.NET 8 默认禁用；改 `System.Text.Json`/`Protobuf`）、`Thread.Abort`（不支持，改 `CancellationToken`）、CAS/`SecurityPermission`（移除）、`System.Configuration`（用 `Microsoft.Extensions.Configuration` 或 `System.Configuration.ConfigurationManager` 包）、`System.Drawing`（`System.Drawing.Common` 仅 Windows）、WCF 客户端（`System.ServiceModel.Http` 或 CoreWCF）、`WindowsFormsHost` 需 `UseWindowsForms`、`ClickOnce` 支持受限（评估 MSIX）。
- 第三方控件（DevExpress/Telerik/Infragistics/ComponentOne）必须先确认版本支持 `net8.0-windows`/`net10.0-windows`；`XAML` 中引用了 `clr-namespace` 的旧程序集要更新 `pack://` 与 `XmlnsDefinition`。
- 迁移验收：同一组黄金用例的截图对比（像素差异）、自动化冒烟、第三方依赖清单与许可证复核、安装/升级/卸载路径验证。

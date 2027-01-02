# .NET MAUI 深度参考（.NET 10 主线 / .NET 8 存量）

基线：MAUI 10（随 .NET 10，支持至 2027-05-11）与 MAUI 11（STS，至 2028-05-09）；MAUI 8（2025-05-14 EOL）、MAUI 9（2026-05-12 EOL）仅作存量迁移。来源：Microsoft Learn「.NET Multi-platform App UI 文档」「MAUI 性能」「MAUI 支持策略」「MAUI 迁移指南」。

## 0. 先做决定：MAUI 还是别的

| 需求 | 优先选择 | 说明 |
| --- | --- | --- |
| 仅 Windows 桌面、重度表格/打印/硬件 | WPF 或 WinUI 3 | MAUI 在 Windows 桌面控件成熟度弱于 WPF |
| 需 Linux/信创桌面 | Avalonia | MAUI 不支持 Linux |
| 移动 + 共享业务、原生设备能力 | MAUI | 单项目多目标、原生控件与平台 API 最直接 |
| 已有 Web 前端团队、内容型 App | Blazor Hybrid（MAUI 内托管） | `BlazorWebView` + `HybridWebView` |
| 游戏/高频自绘 | 非 MAUI 强项 | 用 SkiaSharp/原生渲染或其它框架 |

不要为了"一套代码"牺牲平台体验：平台差异用 `#if`/Handler 定制/平台视图，而不是把移动交互硬搬到桌面。

## 1. 项目结构与版本

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFrameworks>net10.0-android;net10.0-ios;net10.0-maccatalyst</TargetFrameworks>
    <TargetFrameworks Condition="$([MSBuild]::IsOSPlatform('windows'))">$(TargetFrameworks);net10.0-windows10.0.19041.0</TargetFrameworks>
    <OutputType>Exe</OutputType>
    <UseMaui>true</UseMaui>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <ApplicationDisplayVersion>1.0.0</ApplicationDisplayVersion>
    <ApplicationVersion>1</ApplicationVersion>
  </PropertyGroup>
</Project>
```

- 目录：`MauiProgram.cs`、`App.xaml(.cs)`、`AppShell.xaml(.cs)`、`Pages/`、`ViewModels/`、`Views/`、`Controls/`、`Converters/`、`Resources/Styles/`、`Resources/Images`、`Resources/Fonts`、`Platforms/{Android,iOS,MacCatalyst,Windows,Tizen}/`。
- **逻辑与 ViewModel 放独立 `net8.0`/`net10.0` 类库**（`MyApp.Core`），MAUI 项目只做 View、平台适配与 DI 装配——这样 ViewModel 可用普通 `dotnet test` 跑，且能同时被 WPF/Avalonia 前端复用。
- 多目标条件编译：`#if ANDROID`、`#if IOS`、`#if WINDOWS`、`#if MACCATALYST`；共享代码优先用接口 + 平台实现（`partial class` + `Platforms/*/MyService.*.cs`），避免 `#if` 散落业务代码。
- 平台最低版本：Android `SupportedOSPlatformVersion`（按 Google Play 要求提升 `TargetSdkVersion`，2026 年需至少 35/36，以最新政策为准）；iOS 18+ 或 26 SDK（Xcode 版本决定）；Windows 10.0.17763+（WinUI 3 要求）。
- 升级纪律：MAUI 版本升级同步检查 `Microsoft.Maui.Controls`、`Microsoft.Maui.Essentials`（现已内置）、`CommunityToolkit.Maui`、`CommunityToolkit.Mvvm`、平台 SDK 与 `WindowsAppSDK`；`global.json` 锁 SDK；CI 需 macOS（iOS/MacCatalyst）与 Windows（Windows 目标）双跑。

## 2. XAML、编译绑定与源生成

- **编译绑定**：页面根节点声明 `x:DataType`（或 `x:Class` 对应的 ViewModel），`{Binding}` 在 `x:DataType` 作用域内编译为强类型访问器，属性路径拼写错误在编译期报 `XC0022`/`XC0023` 警告。MAUI 9+ 支持带 `Source` 的编译绑定（如 `Source={RelativeSource AncestorType=...}`），告警 `XC0025` 等提示无法编译的绑定——**把这类警告当错误处理**（`<MauiStrictXamlCompilation>true</MauiStrictXamlCompilation>` 或 `<WarningsAsErrors>XC0022;XC0023</WarningsAsErrors>`）。
- **XAML 源生成**：MAUI 9 起提供 `MauiXamlInflator` 选项（`SourceGen` 用源生成替代运行时 XAML 解析），MAUI 10 上新项目建议评估启用并验证启动与裁剪收益；启用后生成 C# 绑定代码，需消除反射式绑定与 `{Binding}` 动态路径，否则退化为运行时解析。按所用 SDK 版本核对属性名与默认值，不凭记忆写构建参数。
- `Binding` 用法要点：`Mode=TwoWay` 明确写；`StringFormat` 用 `{0:N2}` 且注意 `CultureInfo`；`Converter` 尽量无状态且轻量；`x:Reference` 用于同页元素引用；`RelativeSource Self/AncestorType` 用于模板内绑定。
- `BindableProperty`：`BindableProperty.Create(nameof(Foo), typeof(string), typeof(MyView), defaultValue: null, propertyChanged: OnFooChanged, coerceValue: ..., validateValue: ...)`；默认值必须为不可变或 `null`；`propertyChanged` 签名 `(BindableObject bindable, object oldValue, object newValue)`；只读用 `CreateReadOnly` + `BindablePropertyKey`；集合类型属性不要共享可变默认值。**自定义控件的 BindableProperty 命名必须以 `Property` 结尾**（`FooProperty`），否则 XAML 解析失败。
- 模板：`ControlTemplate` + `TemplateBinding`（单向）、`ContentPresenter`、`DataTemplate` + `DataTemplateSelector`、`Shell.TitleView`/`Shell.TabBarIsVisible` 附加属性；`OnPlatform`/`OnIdiom` 标记扩展用于平台/设备差异，避免大量重复 XAML。

## 3. Shell 与导航

- `Shell` 是首选导航壳：`FlyoutItem`/`TabBar`/`ShellContent`、`Routing.RegisterRoute("detail", typeof(DetailPage))` 注册非层级路由，`Shell.Current.GoToAsync("detail?id=42", parameters)` 或传对象 `GoToAsync("detail", new Dictionary<string, object> { ["Item"] = item })`（注意 `ShellNavigationQueryParameters` 用于一次性参数，避免重复导航缓存）；接收页实现 `IQueryAttributable.ApplyQueryAttributes` 或 ViewModel 实现 `IQueryAttributable`。
- **ViewModel 不引用 `Shell.Current`**：定义 `INavigationService`（`GoToAsync`、`GoBackAsync`、`ShowModalAsync`），实现类注入 `Shell.Current` 或 `App.Current.Windows[0].Page`；测试用替身断言路由与参数。
- 返回拦截：`Shell.OnNavigating`、页面 `OnBackButtonPressed`（Android 物理返回）、`BackButtonBehavior`；离开未保存页面时用 `Shell.Current.DisplayAlert` 需经 `IDialogService`。
- 页面生命周期：`OnAppearing`/`OnDisappearing`（每次可见性变化，含返回）、`OnNavigatedTo/From`（导航栈）、`Loaded/Unloaded`（视觉树挂载，.NET 9+ 更可靠）；**取消订阅与计时器清理放 `OnDisappearing`/`Unloaded`，不要放构造函数与 `OnAppearing` 反复叠加订阅**。
- 应用生命周期：`Window.Created/Activated/Deactivated/Stopped/Resumed/Destroying`（.NET 8+ `Application` 级事件迁移到 `Window`）；`Stopped` 时保存草稿与释放重资源，`Resumed` 时刷新；Android 配置变更（旋转）默认重建 Activity，需 `ConfigurationChanges` 或状态保存在 ViewModel/`Preferences`。
- 深链与通知跳转：`App.OnAppLinkRequestReceived` / 平台 Intent 解析 → 统一路由表 → `INavigationService`；冷启动带参数需等 Shell 就绪后再导航（`Dispatcher.Dispatch` 或 `Loaded` 后触发）。
- 多窗口（.NET 9+）：`Application.Current.OpenWindow(new Window(new MainPage()))`；`IWindowCreator`；桌面场景窗口尺寸/位置在 `Window` 上设置。

## 4. Handler 架构与平台定制

- 控件渲染链：`View` → `Handler`（`IViewHandler`）→ `PlatformView`（Android `Android.Views.View`、iOS `UIView`、Windows `FrameworkElement`）。`Handler.Mapper` 是属性到平台设置的字典。
- 定制方式（由轻到重）：
  1. **映射扩展**：`Microsoft.Maui.Handlers.EntryHandler.Mapper.AppendToMapping("MyFeature", (handler, view) => { ... })`，在 `MauiProgram` 中按平台 `#if` 注册；`ModifyMapping`/`PrependToMapping` 控制顺序。
  2. **自定义控件 + Handler**：继承 `View` 定义 `BindableProperty`，实现 `ViewHandler<TVirtual, TPlatform>`，重写 `CreatePlatformView`、`ConnectHandler`、`DisconnectHandler`。
  3. **完全自定义绘制**：`GraphicsView` + `IDrawable`（Microsoft.Maui.Graphics，跨平台 2D 绘制），或平台原生视图。
- 常见定制：去除 `Entry` 下划线（Android `EditText.Background = null`）、`SearchBar` 样式、`CollectionView` 的 `ItemsUpdatingScrollMode`/`ItemSizingStrategy`、`Label` 行高（`LineHeight`）、`Shell` 导航栏颜色（`Shell.BackgroundColor`、`Shell.TitleColor`）、状态栏（Android `Window.SetStatusBarColor`、iOS `UIViewController` 扩展）。
- **Handler 生命周期**：`DisconnectHandler` 必须解绑平台事件与释放资源，否则页面弹出后平台视图与订阅残留（MAUI 常见泄漏）；在页面 `HandlerChanging`/`Unloaded` 做清理；`Handler` 为空（`Handler == null`）时不要访问 `PlatformView`。
- `CollectionView` 平台差异（务必实测）：Android 用 `RecyclerView`、iOS 用 `UICollectionView`、Windows 用 `ListViewBase`（历史缺陷较多）。大数据列表在 Windows 上优先验证滚动/回收/分组；必要时用 `ListView`（`CachingStrategy=RecycleElement`）或平台定制；`ItemsLayout` 切换（`GridItemsLayout`/`LinearItemsLayout`）在部分平台会重建全部项，避免运行时频繁切换。**列表项内不要放 `StackLayout`**（测量成本高），用 `Grid`；`ItemTemplate` 必须写 `x:DataType`。
- 避免在 `CollectionView` 内嵌套可滚动控件（`ScrollView`/另一个 `CollectionView`），会造成测量与手势冲突。

## 5. 线程、异步与生命周期

- UI 线程：`MainThread.IsMainThread`、`MainThread.BeginInvokeOnMainThread`、`MainThread.InvokeOnMainThreadAsync`（有返回值/需等待时用后者）；或注入 `IDispatcher`（`Dispatcher.GetForCurrentThread()` / `Application.Current.Dispatcher`）用 `Dispatch`/`DispatchAsync`。
- `await` 在 UI 线程发起的调用默认回到 UI 线程（MAUI 安装 `SynchronizationContext`）；类库内部 `ConfigureAwait(false)`，回 UI 的边界显式 `MainThread.InvokeOnMainThreadAsync`。
- **禁止 `.Result`/`.Wait()`**：Android/iOS 单线程 UI 模型下必然卡死或 ANR；`async void` 仅限事件处理器且内部 try/catch。
- 绑定通知必须在 UI 线程：后台线程修改 `ObservableCollection` 会抛异常或导致平台视图崩溃（iOS `NSInternalInconsistencyException`）；批量填充先在后台计算 `List<T>`，再在 UI 线程一次性替换集合或 `AddRange`。
- 后台任务：短任务 `Task.Run`；长任务用平台后台机制（Android `ForegroundService`/`WorkManager`，iOS `BGTaskScheduler`，Windows `BackgroundTask`），不要依赖进程存活；推送与后台拉取遵循平台限制（iOS 后台执行时间严格受限）。
- 定时器：`IDispatcherTimer`（`Dispatcher.CreateTimer()`）在页面消失时 `Stop()` 并解除 `Tick`；`System.Timers.Timer` 回调在后台线程，更新 UI 必须调度。

## 6. 数据、本地存储与离线

- 存储能力：`Preferences`（键值，非敏感）、`SecureStorage`（Keychain/Keystore，敏感令牌）、`FileSystem.AppDataDirectory`/`CacheDirectory`（缓存可被系统清理）、SQLite（`sqlite-net-pcl` 或 `Microsoft.Data.Sqlite` + `SQLitePCLRaw`）、`IFilePicker`/`FileSaver`（.NET 9+ `FilePicker`/`FileSaver` 替代旧 `Essentials` API）。
- 本地库：SQLite 打开时启用 WAL（`PRAGMA journal_mode=WAL`）、设置 `busy_timeout`、索引与迁移版本表；`sqlite-net-pcl` 的 `SQLiteAsyncConnection` 内部串行化，注意不要与同步 API 混用；敏感字段加密（SQLCipher 或字段级 AES + 密钥存 `SecureStorage`）。
- 离线同步：定义同步协议——本地变更队列（op log）+ 版本号/时间戳 + 冲突策略（服务端优先/客户端优先/字段合并，按业务明确）、幂等键、重试退避、网络恢复触发（`Connectivity.ConnectivityChanged`）、分页拉取与增量游标；用户可见的同步状态（待同步/失败/冲突）必须显式展示，不能静默丢数据。
- 缓存：图片用 `Image` 的 `Caching`/`CacheValidity` 或 `FFImageLoading`/`Glide` 平台方案；HTTP 缓存用 `DelegatingHandler` + `HttpClientFactory`；所有网络调用带 `CancellationToken` 与超时，用 `Microsoft.Extensions.Http.Resilience` 的 `AddStandardResilienceHandler()`（MAUI 10 可用；`net8.0-*` 目标同样可引用 9.x/10.x 包，注意与 MAUI 8 的兼容性实测）。

## 7. 性能（启动、UI 流畅、包体）

- **启动**：`MauiProgram.CreateMauiApp` 中只注册依赖，不做 IO/网络/反射扫描；重资源延迟到页面 `Loaded`；Android 用 `dotnet-trace`/`StartupTimingMetric`（`adb shell am start -W`）、iOS 用 Instruments/`os_signpost`、Windows 用 ETW；开启 `AndroidEnableProfiledAot`、iOS AOT（Release 默认）；Windows 用 `PublishReadyToRun=true`。
- **UI 流畅**：单帧预算 16.7 ms；主线程不做同步 IO、大 JSON 反序列化、正则与大集合 LINQ（`System.Text.Json` 源生成）；`Layout` 触发点要少——`Grid` 固定行列（`Auto` 频繁重测）、避免运行时频繁修改 `WidthRequest/HeightRequest`、避免深层嵌套（每层布局都是测量成本）；`Label` 的 `FormattedString` 与多个 `Span` 成本高，富文本较多时拆分为少量 `Label`。
- **图片**：按显示尺寸解码（`Image` 不自动降采样，Android 大图可能 OOM），优先 `WidthRequest/HeightRequest` + 服务端裁剪/CDN 缩放，或用 `Resizetizer` 资源；`ImageSource` 复用，不要在模板中每次 `new StreamImageSource`。
- **渲染诊断**：Android `adb shell dumpsys gfxinfo <pkg> framestats`、`Layout Inspector`；iOS Instruments Core Animation；Windows `Visual Studio 诊断工具`/ETW；MAUI の `dotnet-counters` 观察 GC 与线程池，`dotnet-dump` 抓 Android/Windows 进程可配合 `maui-profiling`。
- **包体**：Android `AndroidLinkMode=SdkOnly`（Release 默认）或 `Full`（需验证反射/序列化）、R8 规则保全 `System.Text.Json`/EF/第三方 SDK 类型，`AndroidUseAssemblyStore`；iOS `PublishTrimmed=true`（默认）+ 保留 `TrimmerRoots.xml`；AOT 提升启动但增包体；多语言资源与字体按需裁剪（`SatelliteResourceLanguages`，只保留 `zh-Hans`/`en`）。**裁剪后必须做全路径冒烟**，反射/动态加载在裁剪后表现为 `MissingMethodException`/运行时找不到类型。

## 8. 平台能力与权限

| 能力 | API | 注意 |
| --- | --- | --- |
| 权限 | `Permissions.RequestAsync<Permissions.Camera>()`、`EnsureGrantedAsync` | Android 需 Manifest 声明 + 运行时请求 + `ShouldShowRationale` 说明；iOS `Info.plist` 用途描述必须写具体，否则审核拒 |
| 网络状态 | `Connectivity.Current.NetworkAccess/ConnectivityChanged` | 事件在 UI 线程订阅并解绑 |
| 设备信息 | `DeviceInfo.Model/Platform/Idiom`、`AppInfo.VersionString` | 不要用设备 ID 做用户标识（隐私合规） |
| 地理定位 | `Geolocation.GetLastKnownLocationAsync/GetLocationAsync` | 后台定位需平台声明与审核理由；权限被拒需降级 |
| 安全存储 | `SecureStorage.GetAsync/SetAsync` | Android Keystore 备份/换机失效需重新登录；模拟器上可能返回异常，捕获并降级 |
| 文件 | `FilePicker.PickAsync`、`FileSaver.SaveAsync`、`Share.RequestAsync` | Android 分区存储（Scoped Storage）与 `FileProvider`；iOS 文档选择器权限 |
| 通知 | 平台原生（Android 13+ 需 `POST_NOTIFICATIONS` 运行时权限；iOS 需用户授权） | 使用 `Plugin.Firebase`/`Shiny` 或原生绑定；通知点击跳转走统一路由 |
| 托盘/桌面 | Windows 无内置托盘，用 WinUI `TaskbarIcon`/第三方 `H.NotifyIcon`；`TitleBar` 控件（.NET 10 / MAUI 10） | 桌面窗口特性用 `Window` + 平台 Handler |
| 混合 Web | `HybridWebView`（MAUI 9+，.NET 9/10）：`HybridRoot`、`DefaultFile`、`SendRawMessage`、`InvokeJavaScriptAsync` | 仅暴露白名单方法，JS 端消息要校验来源与参数；CSP 限制；本地文件走 `HybridRoot` 映射 |

- Manifest/配置清单：Android `AndroidManifest.xml`（权限、`android:exported`、`targetSdk`、`usesCleartextTraffic=false`、`networkSecurityConfig`）；iOS `Info.plist`（`NSAppTransportSecurity`、用途描述、`LSApplicationQueriesSchemes`、`UIBackgroundModes`）；iOS 17+ 需 `PrivacyInfo.xcprivacy`（Required Reason API 声明）；Windows `Package.appxmanifest`（能力声明）或非打包模式 `WindowsPackageType=None`。
- 权限被拒的降级路径必须实现（引导设置页、功能降级、不崩溃）。

## 9. 样式、主题与可访问性

- 样式资源：`Resources/Styles/Colors.xaml` + `Styles.xaml`（MAUI 模板约定）；`AppThemeBinding` 响应 `Light/Dark`，`Application.Current.RequestedThemeChanged` 监听系统主题变化；`DynamicResource` 用于主题切换，`StaticResource` 用于不变资源；`VisualStateManager` 定义 `Normal/Disabled/Focused/Selected/PointerOver`。
- 主题色/品牌：`Color` 语义化命名（`Primary`、`PrimaryDark`、`Gray100`），避免散落硬编码色值；字体统一 `FontFamily`（内嵌字体 + `ConfigureFonts` 注册别名，`Resources/Fonts`）。
- 布局自适应：`OnIdiom`（Phone/Tablet/Desktop/TV）、`OnPlatform`、`VisualStateManager` 的 `AdaptiveTrigger`（`MinWindowWidth`）、`FlexLayout`/`Grid` 星号比例；横竖屏切换验证；安全区（刘海/圆角）用 `SafeAreaEdges`（.NET 10 / MAUI 10，按版本核对）或平台 `UseSafeArea`。
- 可访问性：`SemanticProperties.Description/Hint/HeadingLevel`、`AutomationProperties.Name/IsInAccessibleTree`、图片 `SemanticProperties.Description`；可点区域 ≥ 44×44（iOS HIG）/48dp（Android）；颜色对比度 ≥ 4.5:1；支持系统字体缩放（`FontAutoScalingEnabled`，默认 true，固定高度容器在放大后会裁切，需实测）。
- 本地化：`.resx` + `NeutralResourcesLanguage`，运行时切换文化需重建页面（`CultureInfo.CurrentUICulture`）；RTL 用 `FlowDirection`；日期/数字用 `CultureInfo`，不硬编码格式。

## 10. 测试

- **ViewModel/领域**：放在 `net8.0`/`net10.0` 类库，xUnit + NSubstitute/FluentAssertions 直接跑；导航/对话框/存储/网络全部经接口注入替身。
- **XAML 编译期验证**：CI 必须编译全部 TFM（`dotnet build -f net10.0-android -c Release` 等），把 `XC0022/XC0023` 编译绑定警告设为错误；`dotnet build` 能发现 XAML 资源键缺失的类型化引用（`StaticResource` 缺失多为运行时报错，需启动冒烟兜底）。
- **设备/模拟器测试**：`dotnet test` 设备运行器（`Microsoft.Maui.TestUtils` 体系）或 Appium + UiAutomator/XCUITest 做关键路径；云测试（App Center 已退役，改用 Firebase Test Lab / BrowserStack / Sauce Labs）。
- **人工矩阵**：低端 Android（内存 2–4 GB、Android 10–16）、iOS 最低支持版本与最新版、Windows 10/11、折叠屏/平板、深浅色、大字体、弱网/断网、权限拒绝、后台恢复。
- **发布前**：Release + 裁剪/AOT 包的全路径冒烟（裁剪问题只在 Release 暴露）、启动耗时与内存基线、崩溃率与 ANR 监控接入（App Center 替代：Firebase Crashlytics / Sentry / 自建 OTel）。

## 11. 打包与发布

- **Android**：`keystore` 放 CI 密钥库（`AndroidSigningKeyStore`/`AndroidSigningKeyAlias` 通过环境变量或安全存储注入，不进仓库）；输出 `.aab`（Google Play 要求）与 `.apk`（国内渠道/企业分发）；`AndroidPackageFormat=aab`；`VersionCode` 每次发布递增（`ApplicationVersion` 映射为 versionCode）；启用 Play App Signing；R8 规则与 `AndroidLinkMode` 验证；Google Play 目标 API 级别按当年政策执行（2026 年需核对最新要求，通常要求上一年度 API 级别）。
- **iOS / MacCatalyst**：`dotnet publish -f net10.0-ios -c Release -p:RuntimeIdentifier=ios-arm64`；`ProvisioningProfiles`、`CodesignKey`、`CodesignProvision` 在 CI 用证书与描述文件注入；`Info.plist` 用途描述、隐私清单、加密出口合规（`ITSAppUsesNonExemptEncryption`）；TestFlight 分发；MacCatalyst 需 `MacCatalyst` 签名与公证（notarization）。
- **Windows**：打包 MSIX（`WindowsPackageType=MSIX`，`Package.appxmanifest`、`WindowsAppSDKSelfContained=true` 以便免运行时安装）需代码签名；非打包（`WindowsPackageType=None`）适合内部工具，需自带 Windows App SDK 运行时或自包含发布。
- **版本与更新**：`ApplicationDisplayVersion` 语义化版本、`ApplicationVersion` 单调递增整数；强制升级策略由服务端下发（最低支持版本 + 下载地址），应用启动时检查；不应依赖应用商店自动更新作为唯一升级通道（企业内部分发需自建更新检查）。

## 12. 高频缺陷清单（MAUI）

- `CollectionView` 中放 `StackLayout`、未设 `x:DataType`、未启用回收 → 卡顿；Windows 平台 `CollectionView` 滚动异常需实测替换。
- 页面 `OnAppearing` 中订阅事件但没有在 `OnDisappearing` 解绑 → 页面实例与 Handler 泄漏，内存逐页增长。
- Handler `DisconnectHandler` 未实现 → 平台视图、事件、定位/传感器订阅残留。
- 后台线程修改 `ObservableCollection` 或 `BindableObject` → 崩溃或界面不刷新。
- `async void` 事件处理器未 try/catch → 未处理异常直接崩溃。
- `SecureStorage` 在模拟器/未配置 Keychain 权限时抛异常未捕获 → 启动失败。
- 大图未降采样 → Android OOM；`ImageSource` 每次新建 → 重复下载与内存增长。
- Release 裁剪后反射失效（JSON 序列化未用源生成、DI 按字符串解析类型）→ 仅在 Release 崩。
- Android 13+ 未请求 `POST_NOTIFICATIONS`、Android 12+ `PendingIntent` 未设 `FLAG_IMMUTABLE` → 通知失效/崩溃。
- iOS 权限用途描述缺失或 `NSAppTransportSecurity` 放宽明文 → 审核被拒。

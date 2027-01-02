# .NET 安全与合规基线

来源：Microsoft Learn「ASP.NET Core 安全性」「身份验证和授权」「数据保护」「安全最佳做法」；OWASP Top 10。

## 1. 认证与授权

- 认证成功 **不等于** 有权访问资源：除角色/策略（`[Authorize(Policy = "...")]`）外，必须在应用层做资源归属与租户边界校验（例如 `order.TenantId == currentTenant.Id`），否则存在 IDOR/水平越权。
- 租户隔离优先通过统一查询过滤器或仓储强制条件落地，不依赖每个开发者手动记得加 `Where`。
- 最小权限贯穿全链路：用户角色、应用运行账号、容器用户、数据库账号、Redis ACL、对象存储 Bucket、MQ Virtual Host、CI/CD 凭据、云 IAM。应用账号不应具备 DDL/删库/改基础设施权限。
- JWT/OAuth2：校验 `Issuer`、`Audience`、`Lifetime`、签名算法（禁止 `alg:none`）；密钥轮换可自动化；Refresh Token 存储与吊销策略明确；避免把敏感信息放入 Token Claims。
- 会话与 Cookie：`Secure`、`HttpOnly`、`SameSite`；防伪令牌（Antiforgery）用于 Cookie 认证的写请求。

## 2. 密钥与配置安全

- 绝不硬编码密钥、连接串密码、证书私钥；源码仓库启用密钥扫描（Secret Scanning / Gitleaks）。
- 开发环境用 `dotnet user-secrets`（Secret Manager）；生产环境用环境变量、Azure Key Vault / AWS Secrets Manager / Kubernetes Secret + 外部密钥管理；`appsettings.Production.json` 只放非敏感配置。
- `IConfiguration` 中敏感值不得写入日志或异常消息；连接串异常信息需脱敏。
- ASP.NET Core Data Protection 密钥环持久化到共享存储（多实例部署必须共享，否则 Cookie/Token 跨实例失效）并加密静态存储。

## 3. 输入校验与常见漏洞防护

| 风险 | 防护 |
| --- | --- |
| SQL 注入 | 参数化查询（EF Core / Dapper `@param`），禁止 `$` 拼接与 `${}` 模板 |
| XSS | 输出编码；不信任的 HTML 经白名单清洗；CSP 响应头 |
| CSRF | Cookie 认证写接口启用 Antiforgery；`SameSite=Lax/Strict` |
| SSRF | 目标域名/IP 白名单，拒绝私网/环回/云元数据地址（169.254.169.254），禁止跟随任意重定向，设超时与响应体上限 |
| 开放重定向 | 跳转目标白名单校验，禁止直接回显 `returnUrl` |
| 文件上传 | 限制大小、扩展名与 MIME，魔数校验，存储于非执行目录并重命名，必要时杀毒扫描 |
| 反序列化 | 禁用 `BinaryFormatter`/`NetDataContractSerializer`（不安全且已弃用）；`System.Text.Json` 只绑定 DTO，避免多态任意类型 |
| 路径遍历 | 用 `Path.GetFullPath` 校验在允许根目录内，禁止用户控制路径片段 |

- 所有公开入口 DTO 使用 DataAnnotations / FluentValidation 校验，并显式限制集合长度、字符串最大长度与数值范围；模型绑定失败映射 400 + 字段错误。
- 强制 HTTPS（HSTS）；安全响应头（`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、CSP）；CORS 显式列出可信来源，禁止 `AllowAnyOrigin()` 与 `AllowCredentials()` 组合。

## 4. 日志脱敏与审计

- 禁止记录：密码、Access/Refresh Token、Cookie、`Authorization` 头、完整银行卡号、身份证件原文、数据库连接密码。
- 用户标识、手机号、邮箱采用掩码（如 `138****1234`）或稳定哈希；异常日志注意 `HttpRequest` 序列化可能携带敏感 Header/Query。
- 审计日志独立记录：操作者身份、时间戳、资源标识、动作、结果、来源 IP/TraceId；防篡改（只追加存储）、满足合规留存周期。

## 5. 依赖与供应链

- 定期 `dotnet list package --vulnerable` 与 `dotnet list package --outdated`；CI 启用依赖漏洞扫描与 SBOM 生成。
- 锁定 NuGet 源与包版本（`Directory.Packages.props` 集中管理），私有源启用认证；禁止自动接受主要版本升级。
- 启用 `CheckSdkVulnerabilities` 检测 EOL SDK；容器镜像使用非 root 用户、只读文件系统、最小化基础镜像并定期重建。

## 6. 客户端（WPF / MAUI / Avalonia）安全基线

| 风险 | 要求 | 实现要点 |
| --- | --- | --- |
| 令牌/密钥落盘 | 存 OS 凭据库，禁止明文文件、`Preferences`、注册表明文 | Windows DPAPI（`ProtectedData`，CurrentUser 范围）或凭据管理器；MAUI `SecureStorage`；macOS/iOS Keychain；Android Keystore（`AndroidKeyStore` + 用户认证绑定）；Linux 无系统级密钥库时用 `libsecret`/`SecretService` 并通过 DBus 适配，不可用时降级为口令派生密钥（PBKDF2/Argon2）+ 加密文件并明确风险 |
| 传输安全 | 强制 TLS 1.2+，证书校验走系统信任链 | 禁止 `ServerCertificateCustomValidationCallback = (_,_,_,_) => true` 与 `DangerousAcceptAnyServerCertificateValidator`；自签证书仅限内网并通过受信任根证书安装；HTTP 明文仅限本机回环调试 |
| WebView 桥接 | 最小暴露面 | MAUI `HybridWebView`/`BlazorWebView`、WPF/Avalonia 嵌入 WebView2 时：仅暴露白名单方法、校验消息来源与参数、禁止 `--disable-web-security`/`--allow-file-access-from-files`，启用 CSP，外链走系统浏览器并校验 scheme（`http/https` 白名单） |
| 本地数据 | 敏感字段加密、最小化留存 | SQLite 敏感列字段级加密或 SQLCipher；缓存与日志不含证件号、卡号、完整手机号；退出登录清理本地缓存与令牌、撤销刷新令牌 |
| 反序列化与动态加载 | 禁止不安全反序列化与任意程序集加载 | 不使用 `BinaryFormatter`、`TypeNameHandling.All`；插件用 `AssemblyLoadContext` 且校验强名称/签名与白名单；禁止从可写目录加载 DLL |
| 自动更新 | 更新包必须验签与来源校验 | 签名（Authenticode/codesign）校验 + HTTPS + 版本清单签名（防降级/防篡改）；更新失败保留上一版本可执行目录；禁止从用户可写目录或 HTTP 下载执行 |
| 权限最小化 | 按需申请、拒绝可降级 | 桌面默认 `asInvoker`，需提权的操作独立进程；移动端权限按使用场景申请并给出用途说明，拒绝后功能降级不崩溃 |
| 剪贴板/截屏/日志 | 防泄露 | 敏感字段禁止复制或使用自定义格式并设置清除；调试日志不打印请求体与头部中的令牌；崩溃上报前脱敏（含用户名路径、设备标识） |
| 代码保护 | 按威胁模型取舍 | 混淆（Obfuscator/Dotfuscator）、防篡改、许可证校验属"提高成本"而非安全边界；核心资产与判定逻辑放服务端 |
| 供应链 | 依赖与第三方控件审计 | 锁定 NuGet 版本、`dotnet list package --vulnerable`、核对第三方 UI 控件与原生 SDK 的许可与漏洞公告；安装包与原生库签名 |

- 客户端"不可信"原则：服务端不得信任客户端传入的价格、权限、状态与时间；所有校验在服务端重做。客户端本地数据可被用户完全控制，任何"隐藏功能"或"授权判断"都不能只放在客户端。
- 合规：个人信息的采集需告知并最小化，移动端隐私清单（iOS `PrivacyInfo.xcprivacy`、Google Play Data Safety）、桌面端隐私政策与遥测开关（可关闭、可退出）；日志与崩溃上报的数据保留期与跨境传输须符合适用法规。

## 7. 自检清单

- [ ] 资源级授权与租户隔离校验已覆盖，非仅角色判断
- [ ] 密钥不进源码与明文配置；生产密钥来自安全存储且可轮换
- [ ] 输入校验、参数化 SQL、CORS 白名单、HTTPS 与安全响应头齐备
- [ ] 日志无敏感字段，审计日志独立且留存合规
- [ ] 依赖漏洞扫描与 EOL SDK 检查纳入 CI
- [ ] （客户端）令牌在 OS 安全存储、传输无放宽校验、更新包验签、WebView 桥接最小化、卸载/登出清理本地数据

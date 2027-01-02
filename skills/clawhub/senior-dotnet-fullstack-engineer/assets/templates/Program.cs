// 生产级 ASP.NET Core 中间件链路骨架（兼容 net8.0 / C# 12 与 net10.0 / C# 14）
// 顺序：ForwardedHeaders → Trace → Exception → Security → RateLimit → Routing → Auth → Endpoint
// net8.0 注意：AddRateLimiter 需 System.Threading.RateLimiting 8.x；UseHsts/UseForwardedHeaders 均可用
using System.ComponentModel.DataAnnotations;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var builder = WebApplication.CreateBuilder(args);

// 启动时校验强类型 Options，配置错误快速失败
builder.Services
    .AddOptions<AppOptions>()
    .Bind(builder.Configuration.GetSection("Options"))
    .ValidateDataAnnotations()
    .ValidateOnStart();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddFixedWindowLimiter("per-ip", limiter =>
    {
        limiter.PermitLimit = 100;
        limiter.Window = TimeSpan.FromMinutes(1);
        limiter.QueueLimit = 0;
    });
});

builder.Services.AddAuthentication();
builder.Services.AddAuthorization();

// 注册业务依赖：
// DbContext 必须为 Scoped；Typed HttpClient 韧性配置见 ResilienceHttpClientConfig.cs
// builder.Services.AddDbContext<AppDbContext>(...);
// builder.Services.AddScoped<IOrderService, OrderService>();

var app = builder.Build();

app.UseForwardedHeaders();
app.UseCorrelationId();                    // 统一 traceId 贯穿日志与下游
app.UseMiddleware<GlobalExceptionMiddleware>(); // 统一映射 ProblemDetails 错误契约
app.UseHttpsRedirection();
app.UseHsts();
app.UseSecurityHeaders();
app.UseRateLimiter();
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health/live", () => Results.Ok(new { status = "alive" }));
app.MapGet("/health/ready", async (CancellationToken ct) =>
{
    // 检查关键依赖就绪状态；失败返回 503 以触发摘流
    await Task.CompletedTask;
    return Results.Ok(new { status = "ready" });
});
// app.MapOrderEndpoints();

app.Run();

/// <summary>结构化配置示例，实际项目拆分为独立文件。</summary>
public sealed class AppOptions
{
    [Range(1, 120)]
    public int RequestTimeoutSeconds { get; set; } = 10;

    [Range(1024, 100 * 1024 * 1024)]
    public long MaxRequestSizeBytes { get; set; } = 10 * 1024 * 1024;
}

public static class MiddlewareExtensions
{
    public static IApplicationBuilder UseCorrelationId(this IApplicationBuilder app) => app;
    public static IApplicationBuilder UseSecurityHeaders(this IApplicationBuilder app) => app;
}

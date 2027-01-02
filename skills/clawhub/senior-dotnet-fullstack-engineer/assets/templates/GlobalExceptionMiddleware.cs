// 统一异常映射中间件（RFC 7807 ProblemDetails 扩展）
// 字段稳定：type / title / status / code / traceId / errors；客户端不得依赖可变文案
using System.Diagnostics;
using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

public sealed class ErrorResponse
{
    public string Type { get; init; } = "about:blank";
    public string Title { get; init; } = "请求处理失败";
    public int Status { get; init; }
    public string Code { get; init; } = "A-INTERNAL-001";
    public string? TraceId { get; init; }
    public IReadOnlyList<FieldError>? Errors { get; init; }
}

public sealed record FieldError(string Field, string Message);

public sealed class GlobalExceptionMiddleware
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;

    public GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // 客户端主动取消：静默结束，不记录 Error
            _logger.LogDebug("Request {TraceId} cancelled by client", Activity.Current?.Id);
        }
        catch (OperationCanceledException ex)
        {
            // 服务端超时（含 Polly TimeoutRejectedException 场景需按实际类型分支）
            _logger.LogWarning(ex, "Request {TraceId} timed out downstream", Activity.Current?.Id);
            await WriteAsync(context, HttpStatusCode.GatewayTimeout, "A-TIMEOUT-001",
                "下游服务响应超时", null);
        }
        catch (TimeoutException ex)
        {
            _logger.LogWarning(ex, "Request {TraceId} timed out", Activity.Current?.Id);
            await WriteAsync(context, HttpStatusCode.GatewayTimeout, "A-TIMEOUT-001",
                "请求处理超时", null);
        }
        catch (ArgumentException ex)
        {
            _logger.LogInformation(ex, "Invalid request {TraceId}", Activity.Current?.Id);
            await WriteAsync(context, HttpStatusCode.BadRequest, "B-VAL-001",
                "请求参数不合法", null);
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning(ex, "Access denied for {TraceId}", Activity.Current?.Id);
            await WriteAsync(context, HttpStatusCode.Forbidden, "B-AUTH-002",
                "无权访问该资源", null);
        }
        catch (Exception ex)
        {
            // 不泄露堆栈、SQL、连接串与内部主机名
            _logger.LogError(ex, "Unhandled exception for request {TraceId}", Activity.Current?.Id);
            await WriteAsync(context, HttpStatusCode.InternalServerError, "A-INTERNAL-001",
                "服务暂时不可用，请稍后重试", null);
        }
    }

    private static async Task WriteAsync(
        HttpContext context,
        HttpStatusCode status,
        string code,
        string title,
        IReadOnlyList<FieldError>? errors)
    {
        if (context.Response.HasStarted)
        {
            return; // 响应已开始写入，禁止修改状态码
        }

        context.Response.Clear();
        context.Response.StatusCode = (int)status;
        context.Response.ContentType = "application/problem+json; charset=utf-8";

        var body = new ErrorResponse
        {
            Status = (int)status,
            Code = code,
            Title = title,
            Type = $"https://api.example.com/errors/{code}",
            TraceId = Activity.Current?.Id,
            Errors = errors,
        };
        await context.Response.WriteAsync(JsonSerializer.Serialize(body, JsonOptions));
    }
}

// Typed HttpClient + 标准韧性策略（Microsoft.Extensions.Http.Resilience）
// 依赖包：net10.0 → 10.x；net8.0 → 9.x/10.x（均提供 AddStandardResilienceHandler）
// 注意：TimeoutRejectedException 不继承 HttpRequestException，须单独捕获；
//       非幂等 POST/PATCH 默认禁用自动重试，写操作须配合幂等键。
using System;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http.Resilience;
using Polly.Timeout;

public sealed class PaymentClient
{
    private readonly HttpClient _http;

    public PaymentClient(HttpClient http) => _http = http;

    public async Task<string?> GetPaymentStatusAsync(string paymentId, CancellationToken ct)
    {
        try
        {
            using var response = await _http.GetAsync($"payments/{paymentId}", ct);
            response.EnsureSuccessStatusCode();
            return await response.Content.ReadAsStringAsync(ct);
        }
        catch (TimeoutRejectedException ex)
        {
            // 标准韧性处理器总超时（含重试）；需按契约返回降级结果或抛出领域异常
            return null;
        }
        catch (TaskCanceledException ex) when (ex.InnerException is TimeoutException)
        {
            // HttpClient.Timeout 触发
            return null;
        }
        catch (HttpRequestException ex)
        {
            // 网络错误或重试耗尽后的错误状态码
            return null;
        }
    }
}

public static class ResilienceHttpClientExtensions
{
    public static IServiceCollection AddResilientDownstreams(
        this IServiceCollection services, IConfiguration configuration)
    {
        var section = configuration.GetSection("Downstreams:Payment");
        var baseUrl = section["BaseUrl"] ?? "https://payment.internal.example.com/";
        var attemptTimeout = TimeSpan.FromSeconds(Math.Clamp(section.GetValue("AttemptTimeoutSeconds", 2), 1, 30));
        var totalTimeout = TimeSpan.FromSeconds(Math.Clamp(section.GetValue("TotalTimeoutSeconds", 10), 1, 120));

        services.AddHttpClient<PaymentClient>(client =>
            {
                client.BaseAddress = new Uri(baseUrl);
                client.Timeout = totalTimeout.Add(TimeSpan.FromSeconds(1)); // 外层兜底，略大于韧性总超时
            })
            .AddStandardResilienceHandler(options =>
            {
                options.TotalRequestTimeout.Timeout = totalTimeout;
                options.AttemptTimeout.Timeout = attemptTimeout;
                options.Retry.MaxRetryAttempts = 2;
                options.Retry.DisableForUnsafeHttpMethods(); // 非幂等方法不自动重试
                options.CircuitBreaker.SamplingDuration = TimeSpan.FromSeconds(30);
                options.CircuitBreaker.FailureRatio = 0.1;
                options.CircuitBreaker.BreakDuration = TimeSpan.FromSeconds(15);
            });

        return services;
    }
}

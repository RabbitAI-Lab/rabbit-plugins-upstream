// 客户端 ViewModel 骨架（WPF / Avalonia / MAUI 共用；放在 net8.0 类库中可直接单测）
// 依赖包：CommunityToolkit.Mvvm
using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using Microsoft.Extensions.Logging;

namespace MyApp.Client.ViewModels;

public partial class MainViewModel : ObservableObject
{
    private readonly IOrderService _orders;
    private readonly IDialogService _dialogs;
    private readonly ILogger<MainViewModel> _logger;
    private CancellationTokenSource? _loadCts;

    public MainViewModel(IOrderService orders, IDialogService dialogs, ILogger<MainViewModel> logger)
    {
        _orders = orders ?? throw new ArgumentNullException(nameof(orders));
        _dialogs = dialogs ?? throw new ArgumentNullException(nameof(dialogs));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public ObservableCollection<OrderItemViewModel> Orders { get; } = new();

    [ObservableProperty]
    private bool _isLoading;

    [ObservableProperty]
    private string? _errorMessage;

    /// <summary>AsyncRelayCommand 在执行期间自动禁用，并支持 LoadCommand.Cancel()。</summary>
    [RelayCommand]
    private async Task LoadAsync(CancellationToken ct)
    {
        _loadCts?.Cancel();
        _loadCts?.Dispose();
        _loadCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        var token = _loadCts.Token;

        IsLoading = true;
        ErrorMessage = null;
        try
        {
            var items = await _orders.GetOrdersAsync(token).ConfigureAwait(true);
            Orders.Clear();                       // 已回到 UI 上下文（客户端 SynchronizationContext）
            foreach (var item in items)
            {
                Orders.Add(item);
            }
        }
        catch (OperationCanceledException) when (token.IsCancellationRequested)
        {
            // 用户取消或页面离开：静默结束，不提示错误
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "加载订单失败，用户={User}", Environment.UserName);
            ErrorMessage = "加载失败，请检查网络后重试。";
        }
        finally
        {
            IsLoading = false;
        }
    }

    [RelayCommand]
    private async Task DeleteAsync(OrderItemViewModel? item)
    {
        if (item is null)
        {
            return;
        }

        var confirmed = await _dialogs.ConfirmAsync("删除订单", $"确认删除订单 {item.OrderNo}？", CancellationToken.None)
            .ConfigureAwait(true);
        if (!confirmed)
        {
            return;
        }

        try
        {
            await _orders.DeleteAsync(item.Id, CancellationToken.None).ConfigureAwait(true);
            Orders.Remove(item);                 // 集合只在 UI 线程修改
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "删除订单失败 OrderId={OrderId}", item.Id);
            await _dialogs.AlertAsync("删除失败", "请稍后重试。", CancellationToken.None).ConfigureAwait(true);
        }
    }

    partial void OnIsLoadingChanged(bool value)
    {
        // 如需联动其他状态（例如禁用导航），在此处理；避免在 setter 内做耗时操作
    }
}

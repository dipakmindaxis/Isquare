using CompanyPlatform.CRM.DTO.PurchaseOrder;

namespace CompanyPlatform.CRM.Services.PurchaseOrder
{
    public interface IPurchaseOrderService
    {
        Task<IEnumerable<PurchaseOrderDto>> GetAllAsync();
        Task<PurchaseOrderDto?> GetByIdAsync(int id);
        Task<PurchaseOrderDto> CreateAsync(CreatePurchaseOrderDto dto, int? userId, string? userName);
        Task<PurchaseOrderDto> ReceiveAsync(int id, ReceivePurchaseOrderDto dto, int? userId, string? userName);
        Task<bool> CancelAsync(int id);
    }
}

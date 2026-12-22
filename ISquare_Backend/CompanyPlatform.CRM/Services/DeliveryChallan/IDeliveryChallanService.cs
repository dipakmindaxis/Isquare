using CompanyPlatform.CRM.DTO.DeliveryChallan;

namespace CompanyPlatform.CRM.Services.DeliveryChallan
{
    public interface IDeliveryChallanService
    {
        Task<IEnumerable<DeliveryChallanDto>> GetAllAsync();
        Task<DeliveryChallanDto?> GetByIdAsync(int id);
        Task<DeliveryChallanDto> CreateAndDispatchAsync(CreateDeliveryChallanDto dto, int? userId, string? userName);
        Task<bool> CancelAsync(int id, int? userId, string? userName);
    }
}

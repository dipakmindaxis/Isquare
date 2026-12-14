using CompanyPlatform.CRM.DTO.QuotationStatus;

namespace CompanyPlatform.CRM.Services.QuotationStatus
{
    public interface IQuotationStatusService
    {
        Task<IEnumerable<QuotationStatusResponseDto>> GetAllAsync();
        Task<IEnumerable<QuotationStatusResponseDto>> GetActiveForDropdownAsync();
        Task<QuotationStatusResponseDto?> GetByIdAsync(int id);
        Task<QuotationStatusResponseDto> CreateAsync(QuotationStatusCreateDto dto);
        Task<QuotationStatusResponseDto?> UpdateAsync(int id, QuotationStatusUpdateDto dto);
        Task<bool> DeleteAsync(int id);
    }
}

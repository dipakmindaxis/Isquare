using CompanyPlatform.CRM.DTO.Quotation;

namespace CompanyPlatform.CRM.Services.SalesOrder
{
    public interface ISalesOrderService
    {
        Task<IEnumerable<SalesOrderDto>> GetAllAsync();

        Task<SalesOrderDto?> GetByIdAsync(int id);

        Task<SalesOrderDto?> GetByQuotationIdAsync(int quotationId);

        Task<SalesOrderDto> CreateAsync(
            CreateSalesOrderDto dto,
            string? createdBy);

        Task<SalesOrderDto?> UpdateAsync(
            int id,
            CreateSalesOrderDto dto,
            string? updatedBy);

        Task<SalesOrderDto> ConfirmAsync(
            int id,
            int? userId,
            string? userName);

        Task<SalesOrderDto> CancelAsync(
            int id,
            int? userId,
            string? userName);

        Task<bool> DeleteAsync(int id);
    }
}
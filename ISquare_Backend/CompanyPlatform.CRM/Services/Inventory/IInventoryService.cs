using CompanyPlatform.CRM.DTO.Inventory;

namespace CompanyPlatform.CRM.Services.Inventory
{
    public interface IInventoryService
    {
        Task<IEnumerable<InventorySummaryDto>> GetSummaryAsync(
            string? statusFilter = null,
            int? sectorId = null,
            int? categoryId = null,
            string? brand = null,
            string? model = null,
            string? size = null,
            string? search = null);
        Task<IEnumerable<InventoryTransactionDto>> GetTransactionsAsync(int? productId = null);
        Task<IEnumerable<InventoryScrapDto>> GetScrapHistoryAsync(int? productId = null);
        Task<InventoryActionResultDto> AdjustStockAsync(InventoryAdjustRequestDto dto, int? userId, string? userName);
        Task<InventoryActionResultDto> ScrapStockAsync(InventoryScrapRequestDto dto, int? userId, string? userName);
        Task ApplyQuotationStockMovementAsync(
            int productId,
            int quantityDelta,
            int quotationId,
            string? quotationNumber,
            string transactionType,
            string remarks,
            bool throwIfInsufficient = true);

        Task<InventoryDashboardDto> GetDashboardAsync();
        Task<IEnumerable<InventoryReturnDto>> GetReturnsAsync(string? returnType = null);
        Task<InventoryReturnDto> CreateReturnAsync(CreateInventoryReturnDto dto, int? userId, string? userName);
        Task<IEnumerable<InventorySampleDto>> GetSamplesAsync();
        Task<InventorySampleDto> IssueSampleAsync(CreateInventorySampleDto dto, int? userId, string? userName);
        Task<InventorySampleDto> ReturnSampleAsync(int sampleId, ReturnInventorySampleDto dto, int? userId, string? userName);
        Task<bool> CloseSampleAsync(int sampleId, int? userId, string? userName);
        Task<IEnumerable<StockAuditDto>> GetAuditsAsync();
        Task<StockAuditDto?> GetAuditByIdAsync(int auditId);
        Task<StockAuditDto> CreateAuditAsync(CreateStockAuditDto dto, int? userId, string? userName);
        Task<IEnumerable<StockValuationItemDto>> GetValuationAsync();
        Task<IEnumerable<StockAgeingItemDto>> GetAgeingAsync();
        Task<BulkStockImportResultDto> BulkImportAdjustmentsAsync(List<BulkStockImportRowDto> rows, int? userId, string? userName);
    }
}

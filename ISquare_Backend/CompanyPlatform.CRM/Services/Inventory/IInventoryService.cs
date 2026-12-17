using CompanyPlatform.CRM.DTO.Inventory;

namespace CompanyPlatform.CRM.Services.Inventory
{
    public interface IInventoryService
    {
        Task<IEnumerable<InventorySummaryDto>> GetSummaryAsync(string? statusFilter = null);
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
    }
}

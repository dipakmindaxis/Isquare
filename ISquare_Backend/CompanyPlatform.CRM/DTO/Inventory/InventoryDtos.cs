using System.ComponentModel.DataAnnotations;

namespace CompanyPlatform.CRM.DTO.Inventory
{
    public class InventorySummaryDto
    {
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public int? ProductCategoryId { get; set; }
        public string? CategoryName { get; set; }
        public int? SectorId { get; set; }
        public string? SectorName { get; set; }
        public string? Brand { get; set; }
        public string? Model { get; set; }
        public string? Size { get; set; }
        public decimal StandardRate { get; set; }
        public decimal? PurchaseRate { get; set; }
        public int CurrentStock { get; set; }
        public int PhysicalStock { get; set; }
        public int ReservedStock { get; set; }
        public int AvailableStock { get; set; }
        public int IncomingStock { get; set; }
        public int? MinStock { get; set; }
        public bool TrackStock { get; set; }
        public string StockStatus { get; set; } = string.Empty;
        public bool IsActive { get; set; }
    }

    public class InventoryAdjustRequestDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "Valid ProductId is required.")]
        public int ProductId { get; set; }

        [Required]
        public string ActionType { get; set; } = string.Empty;

        [Range(1, int.MaxValue, ErrorMessage = "Adjustment quantity must be at least 1.")]
        public int Quantity { get; set; }

        [StringLength(100)]
        public string? ReferenceNo { get; set; }

        [StringLength(500)]
        public string? Remarks { get; set; }

        [StringLength(100)]
        public string? ClientRequestId { get; set; }
    }

    public class InventoryScrapRequestDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "Valid ProductId is required.")]
        public int ProductId { get; set; }

        [Range(1, int.MaxValue, ErrorMessage = "Scrap quantity must be at least 1.")]
        public int Quantity { get; set; }

        [Required]
        [StringLength(500, MinimumLength = 2)]
        public string Reason { get; set; } = string.Empty;

        [StringLength(100)]
        public string? ClientRequestId { get; set; }
    }

    public class InventoryTransactionDto
    {
        public int TransactionId { get; set; }
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public string TransactionType { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public int PreviousStock { get; set; }
        public int NewStock { get; set; }
        public string? ReferenceNo { get; set; }
        public string? ReferenceType { get; set; }
        public int? QuotationId { get; set; }
        public int? InvoiceId { get; set; }
        public string? Remarks { get; set; }
        public int? CreatedBy { get; set; }
        public string? CreatedByName { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class InventoryScrapDto
    {
        public int ScrapId { get; set; }
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public int PreviousStock { get; set; }
        public int NewStock { get; set; }
        public string Reason { get; set; } = string.Empty;
        public int? ScrappedBy { get; set; }
        public string? ScrappedByName { get; set; }
        public DateTime ScrappedAt { get; set; }
    }

    public class InventoryActionResultDto
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public int ProductId { get; set; }
        public int NewStock { get; set; }
    }

    public class SectorStockSummaryDto
    {
        public int? SectorId { get; set; }
        public string SectorName { get; set; } = "Unassigned Sector";
        public int CategoryCount { get; set; }
        public int ProductCount { get; set; }
        public int PhysicalStock { get; set; }
        public int ReservedStock { get; set; }
        public int AvailableStock { get; set; }
        public int IncomingStock { get; set; }
        public decimal StockValue { get; set; }
        public int LowStockCount { get; set; }
        public int OutOfStockCount { get; set; }
    }

    public class CategoryStockSummaryDto
    {
        public int? SectorId { get; set; }
        public string SectorName { get; set; } = "Unassigned Sector";
        public int? ProductCategoryId { get; set; }
        public string CategoryName { get; set; } = "Uncategorized";
        public int ProductCount { get; set; }
        public int PhysicalStock { get; set; }
        public int ReservedStock { get; set; }
        public int AvailableStock { get; set; }
        public int IncomingStock { get; set; }
        public decimal StockValue { get; set; }
        public int LowStockCount { get; set; }
        public int OutOfStockCount { get; set; }
    }

    public class InventoryDashboardDto
    {
        public int TotalProducts { get; set; }
        public int TotalPhysicalStock { get; set; }
        public int AvailableStock { get; set; }
        public int ReservedStock { get; set; }
        public int IncomingStock { get; set; }
        public decimal TotalStockValue { get; set; }
        public int LowStockProducts { get; set; }
        public int OutOfStockProducts { get; set; }
        public List<SectorStockSummaryDto> SectorSummary { get; set; } = new();
        public List<CategoryStockSummaryDto> CategorySummary { get; set; } = new();
    }

    public class InventoryReturnDto
    {
        public int ReturnId { get; set; }
        public string ReturnNumber { get; set; } = string.Empty;
        public string ReturnType { get; set; } = string.Empty;
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public int PreviousStock { get; set; }
        public int NewStock { get; set; }
        public string? PartyName { get; set; }
        public string? ReferenceNo { get; set; }
        public string Reason { get; set; } = string.Empty;
        public string? CreatedByName { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class CreateInventoryReturnDto
    {
        [Required]
        public string ReturnType { get; set; } = string.Empty; // PurchaseReturn | SalesReturn

        [Range(1, int.MaxValue)]
        public int ProductId { get; set; }

        [Range(1, int.MaxValue)]
        public int Quantity { get; set; }

        [StringLength(200)]
        public string? PartyName { get; set; }

        [StringLength(100)]
        public string? ReferenceNo { get; set; }

        [Required]
        [StringLength(500, MinimumLength = 2)]
        public string Reason { get; set; } = string.Empty;
    }

    public class InventorySampleDto
    {
        public int SampleId { get; set; }
        public string SampleNumber { get; set; } = string.Empty;
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public int? CustomerId { get; set; }
        public string CustomerName { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public int ReturnedQuantity { get; set; }
        public int PendingQuantity { get; set; }
        public DateTime IssueDate { get; set; }
        public DateTime? ExpectedReturnDate { get; set; }
        public DateTime? ReturnedDate { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? Remarks { get; set; }
        public string? CreatedByName { get; set; }
    }

    public class CreateInventorySampleDto
    {
        [Range(1, int.MaxValue)]
        public int ProductId { get; set; }

        public int? CustomerId { get; set; }

        [Required]
        [StringLength(200)]
        public string CustomerName { get; set; } = string.Empty;

        [Range(1, int.MaxValue)]
        public int Quantity { get; set; }

        public DateTime? ExpectedReturnDate { get; set; }

        [StringLength(500)]
        public string? Remarks { get; set; }
    }

    public class ReturnInventorySampleDto
    {
        [Range(1, int.MaxValue)]
        public int ReturnQuantity { get; set; }

        [StringLength(500)]
        public string? Remarks { get; set; }
    }

    public class StockAuditItemDto
    {
        public int StockAuditItemId { get; set; }
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public int SystemStock { get; set; }
        public int PhysicalCount { get; set; }
        public int Variance { get; set; }
        public string? Remarks { get; set; }
    }

    public class StockAuditDto
    {
        public int StockAuditId { get; set; }
        public string AuditNumber { get; set; } = string.Empty;
        public DateTime AuditDate { get; set; }
        public string Status { get; set; } = string.Empty;
        public bool AdjustStock { get; set; }
        public string? Notes { get; set; }
        public string? AuditedByName { get; set; }
        public int TotalItems { get; set; }
        public int DiscrepancyCount { get; set; }
        public List<StockAuditItemDto> Items { get; set; } = new();
    }

    public class CreateStockAuditItemDto
    {
        [Range(1, int.MaxValue)]
        public int ProductId { get; set; }

        [Range(0, int.MaxValue)]
        public int PhysicalCount { get; set; }

        [StringLength(300)]
        public string? Remarks { get; set; }
    }

    public class CreateStockAuditDto
    {
        public bool AdjustStock { get; set; } = true;

        [StringLength(500)]
        public string? Notes { get; set; }

        [Required]
        public List<CreateStockAuditItemDto> Items { get; set; } = new();
    }

    public class StockValuationItemDto
    {
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public string? CategoryName { get; set; }
        public string? Brand { get; set; }
        public int PhysicalStock { get; set; }
        public int ReservedStock { get; set; }
        public int AvailableStock { get; set; }
        public decimal? PurchaseRate { get; set; }
        public decimal StandardRate { get; set; }
        public decimal PurchaseValue { get; set; }
        public decimal SaleValue { get; set; }
    }

    public class StockAgeingItemDto
    {
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public string? CategoryName { get; set; }
        public string? Brand { get; set; }
        public int PhysicalStock { get; set; }
        public decimal StockValue { get; set; }
        public DateTime? LastMovementDate { get; set; }
        public int AgeDays { get; set; }
        public string AgeingBucket { get; set; } = string.Empty;
    }

    public class BulkStockImportRowDto
    {
        public string ItemCode { get; set; } = string.Empty;
        public string ActionType { get; set; } = "StockIn"; // Opening | StockIn | StockOut
        public int Quantity { get; set; }
        public string? ReferenceNo { get; set; }
        public string? Remarks { get; set; }
    }

    public class BulkStockImportResultDto
    {
        public int TotalRows { get; set; }
        public int Succeeded { get; set; }
        public int Failed { get; set; }
        public List<string> Errors { get; set; } = new();
    }
}

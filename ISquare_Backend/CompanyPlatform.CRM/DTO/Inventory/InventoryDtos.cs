using System.ComponentModel.DataAnnotations;

namespace CompanyPlatform.CRM.DTO.Inventory
{
    public class InventorySummaryDto
    {
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public string? Brand { get; set; }
        public decimal StandardRate { get; set; }
        public decimal? PurchaseRate { get; set; }
        public int CurrentStock { get; set; }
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
}

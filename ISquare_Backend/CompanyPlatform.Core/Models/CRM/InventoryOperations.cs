using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.CRM
{
    [Table("tbl_InventoryReturns")]
    public class InventoryReturn
    {
        [Key]
        public int ReturnId { get; set; }

        [Required]
        [StringLength(50)]
        public string ReturnNumber { get; set; } = string.Empty;

        [Required]
        [StringLength(30)]
        public string ReturnType { get; set; } = string.Empty; // PurchaseReturn | SalesReturn

        [Required]
        public int ProductId { get; set; }

        [Required]
        public int Quantity { get; set; }

        [Required]
        public int PreviousStock { get; set; }

        [Required]
        public int NewStock { get; set; }

        [StringLength(200)]
        public string? PartyName { get; set; }

        [StringLength(100)]
        public string? ReferenceNo { get; set; }

        [Required]
        [StringLength(500)]
        public string Reason { get; set; } = string.Empty;

        public int? CreatedBy { get; set; }

        [StringLength(150)]
        public string? CreatedByName { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public bool IsDeleted { get; set; } = false;

        [ForeignKey(nameof(ProductId))]
        public virtual Product? Product { get; set; }
    }

    [Table("tbl_InventorySamples")]
    public class InventorySample
    {
        [Key]
        public int SampleId { get; set; }

        [Required]
        [StringLength(50)]
        public string SampleNumber { get; set; } = string.Empty;

        [Required]
        public int ProductId { get; set; }

        public int? CustomerId { get; set; }

        [Required]
        [StringLength(200)]
        public string CustomerName { get; set; } = string.Empty;

        [Required]
        public int Quantity { get; set; }

        public int ReturnedQuantity { get; set; } = 0;

        public DateTime IssueDate { get; set; } = DateTime.UtcNow;

        public DateTime? ExpectedReturnDate { get; set; }

        public DateTime? ReturnedDate { get; set; }

        [Required]
        [StringLength(40)]
        public string Status { get; set; } = "Issued"; // Issued | Partially Returned | Returned | Closed

        [StringLength(500)]
        public string? Remarks { get; set; }

        public int? CreatedBy { get; set; }

        [StringLength(150)]
        public string? CreatedByName { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public bool IsDeleted { get; set; } = false;

        [ForeignKey(nameof(ProductId))]
        public virtual Product? Product { get; set; }
    }

    [Table("tbl_StockAudits")]
    public class StockAudit
    {
        [Key]
        public int StockAuditId { get; set; }

        [Required]
        [StringLength(50)]
        public string AuditNumber { get; set; } = string.Empty;

        public DateTime AuditDate { get; set; } = DateTime.UtcNow;

        [Required]
        [StringLength(30)]
        public string Status { get; set; } = "Completed";

        public bool AdjustStock { get; set; } = false;

        [StringLength(500)]
        public string? Notes { get; set; }

        public int? AuditedBy { get; set; }

        [StringLength(150)]
        public string? AuditedByName { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public bool IsDeleted { get; set; } = false;

        public virtual ICollection<StockAuditItem> Items { get; set; } = new List<StockAuditItem>();
    }

    [Table("tbl_StockAuditItems")]
    public class StockAuditItem
    {
        [Key]
        public int StockAuditItemId { get; set; }

        [Required]
        public int StockAuditId { get; set; }

        [Required]
        public int ProductId { get; set; }

        [Required]
        public int SystemStock { get; set; }

        [Required]
        public int PhysicalCount { get; set; }

        [Required]
        public int Variance { get; set; }

        [StringLength(300)]
        public string? Remarks { get; set; }

        [ForeignKey(nameof(StockAuditId))]
        public virtual StockAudit? StockAudit { get; set; }

        [ForeignKey(nameof(ProductId))]
        public virtual Product? Product { get; set; }
    }
}

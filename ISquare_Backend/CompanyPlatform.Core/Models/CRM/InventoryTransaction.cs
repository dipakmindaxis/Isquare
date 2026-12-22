using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.CRM
{
    [Table("tbl_InventoryTransactions")]
    public class InventoryTransaction
    {
        [Key]
        public int TransactionId { get; set; }

        [Required]
        public int ProductId { get; set; }

        [Required]
        [StringLength(50)]
        public string TransactionType { get; set; } = string.Empty;

        [Required]
        public int Quantity { get; set; }

        [Required]
        public int PreviousStock { get; set; }

        [Required]
        public int NewStock { get; set; }

        [StringLength(100)]
        public string? ReferenceNo { get; set; }

        [StringLength(40)]
        public string? ReferenceType { get; set; }

        public int? QuotationId { get; set; }

        public int? InvoiceId { get; set; }

        public int? SalesOrderId { get; set; }

        public int? PurchaseOrderId { get; set; }

        public int? DeliveryChallanId { get; set; }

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
}

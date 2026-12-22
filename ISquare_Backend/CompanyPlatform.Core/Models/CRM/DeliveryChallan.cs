using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.CRM
{
    [Table("tbl_DeliveryChallans")]
    public class DeliveryChallan
    {
        [Key]
        public int DeliveryChallanId { get; set; }

        [Required]
        [StringLength(50)]
        public string ChallanNumber { get; set; } = string.Empty;

        public int? SalesOrderId { get; set; }

        [Required]
        public int CustomerId { get; set; }

        public DateTime ChallanDate { get; set; } = DateTime.UtcNow;

        [Required]
        [StringLength(40)]
        public string Status { get; set; } = "Dispatched"; // Dispatched | Cancelled

        [StringLength(100)]
        public string? VehicleNumber { get; set; }

        [StringLength(150)]
        public string? TransporterName { get; set; }

        [StringLength(300)]
        public string? DeliveryAddress { get; set; }

        [StringLength(500)]
        public string? Remarks { get; set; }

        public int? CreatedBy { get; set; }

        [StringLength(150)]
        public string? CreatedByName { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedAt { get; set; }

        public bool IsDeleted { get; set; } = false;

        [ForeignKey(nameof(SalesOrderId))]
        public virtual SalesOrder? SalesOrder { get; set; }

        [ForeignKey(nameof(CustomerId))]
        public virtual Company? Customer { get; set; }

        public virtual ICollection<DeliveryChallanItem> Items { get; set; } = new List<DeliveryChallanItem>();
    }

    [Table("tbl_DeliveryChallanItems")]
    public class DeliveryChallanItem
    {
        [Key]
        public int DeliveryChallanItemId { get; set; }

        [Required]
        public int DeliveryChallanId { get; set; }

        public int? SalesOrderItemId { get; set; }

        [Required]
        public int ProductId { get; set; }

        [Required]
        [StringLength(50)]
        public string ItemCode { get; set; } = string.Empty;

        [Required]
        [StringLength(200)]
        public string ItemName { get; set; } = string.Empty;

        [Required]
        public int Quantity { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal UnitRate { get; set; }

        [ForeignKey(nameof(DeliveryChallanId))]
        public virtual DeliveryChallan? DeliveryChallan { get; set; }

        [ForeignKey(nameof(ProductId))]
        public virtual Product? Product { get; set; }
    }
}

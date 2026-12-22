using System.ComponentModel.DataAnnotations;

namespace CompanyPlatform.CRM.DTO.PurchaseOrder
{
    public class PurchaseOrderItemDto
    {
        public int PurchaseOrderItemId { get; set; }
        public int PurchaseOrderId { get; set; }
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ItemName { get; set; } = string.Empty;
        public int OrderedQty { get; set; }
        public int ReceivedQty { get; set; }
        public int PendingQty => Math.Max(0, OrderedQty - ReceivedQty);
        public decimal UnitRate { get; set; }
        public decimal GstRate { get; set; }
        public decimal LineTotal { get; set; }
    }

    public class PurchaseOrderDto
    {
        public int PurchaseOrderId { get; set; }
        public string PurchaseOrderNumber { get; set; } = string.Empty;
        public string SupplierName { get; set; } = string.Empty;
        public string? SupplierContact { get; set; }
        public string? SupplierEmail { get; set; }
        public DateTime OrderDate { get; set; }
        public DateTime? ExpectedDeliveryDate { get; set; }
        public string Status { get; set; } = string.Empty;
        public decimal Subtotal { get; set; }
        public decimal TaxAmount { get; set; }
        public decimal GrandTotal { get; set; }
        public string? Remarks { get; set; }
        public string? CreatedByName { get; set; }
        public DateTime CreatedAt { get; set; }
        public List<PurchaseOrderItemDto> Items { get; set; } = new();
    }

    public class CreatePurchaseOrderItemDto
    {
        [Range(1, int.MaxValue)]
        public int ProductId { get; set; }

        [Range(1, int.MaxValue)]
        public int OrderedQty { get; set; }

        [Range(typeof(decimal), "0", "999999999999")]
        public decimal UnitRate { get; set; }

        [Range(typeof(decimal), "0", "100")]
        public decimal GstRate { get; set; } = 18;
    }

    public class CreatePurchaseOrderDto
    {
        [Required]
        [StringLength(200)]
        public string SupplierName { get; set; } = string.Empty;

        [StringLength(50)]
        public string? SupplierContact { get; set; }

        [StringLength(150)]
        public string? SupplierEmail { get; set; }

        public DateTime? ExpectedDeliveryDate { get; set; }

        [StringLength(500)]
        public string? Remarks { get; set; }

        [Required]
        public List<CreatePurchaseOrderItemDto> Items { get; set; } = new();
    }

    public class ReceivePurchaseOrderItemDto
    {
        [Range(1, int.MaxValue)]
        public int PurchaseOrderItemId { get; set; }

        [Range(1, int.MaxValue)]
        public int ReceiveQty { get; set; }
    }

    public class ReceivePurchaseOrderDto
    {
        [StringLength(500)]
        public string? Remarks { get; set; }

        [Required]
        public List<ReceivePurchaseOrderItemDto> Items { get; set; } = new();
    }
}

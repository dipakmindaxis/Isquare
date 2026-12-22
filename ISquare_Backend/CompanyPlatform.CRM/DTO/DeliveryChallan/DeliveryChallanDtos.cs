using System.ComponentModel.DataAnnotations;

namespace CompanyPlatform.CRM.DTO.DeliveryChallan
{
    public class DeliveryChallanItemDto
    {
        public int DeliveryChallanItemId { get; set; }
        public int DeliveryChallanId { get; set; }
        public int? SalesOrderItemId { get; set; }
        public int ProductId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ItemName { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public decimal UnitRate { get; set; }
    }

    public class DeliveryChallanDto
    {
        public int DeliveryChallanId { get; set; }
        public string ChallanNumber { get; set; } = string.Empty;
        public int? SalesOrderId { get; set; }
        public string? SalesOrderNumber { get; set; }
        public int CustomerId { get; set; }
        public string? CustomerName { get; set; }
        public DateTime ChallanDate { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? VehicleNumber { get; set; }
        public string? TransporterName { get; set; }
        public string? DeliveryAddress { get; set; }
        public string? Remarks { get; set; }
        public string? CreatedByName { get; set; }
        public DateTime CreatedAt { get; set; }
        public List<DeliveryChallanItemDto> Items { get; set; } = new();
    }

    public class CreateDeliveryChallanItemDto
    {
        public int? SalesOrderItemId { get; set; }

        [Range(1, int.MaxValue)]
        public int ProductId { get; set; }

        [Range(1, int.MaxValue)]
        public int Quantity { get; set; }

        public decimal UnitRate { get; set; }
    }

    public class CreateDeliveryChallanDto
    {
        public int? SalesOrderId { get; set; }

        [Range(1, int.MaxValue)]
        public int CustomerId { get; set; }

        public DateTime? ChallanDate { get; set; }

        [StringLength(100)]
        public string? VehicleNumber { get; set; }

        [StringLength(150)]
        public string? TransporterName { get; set; }

        [StringLength(300)]
        public string? DeliveryAddress { get; set; }

        [StringLength(500)]
        public string? Remarks { get; set; }

        [Required]
        public List<CreateDeliveryChallanItemDto> Items { get; set; } = new();
    }
}

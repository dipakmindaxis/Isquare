using System.ComponentModel.DataAnnotations;

namespace CompanyPlatform.CRM.DTO.Product
{
    public class ProductDto
    {
        public int ProductId { get; set; }

        public string ItemCode { get; set; } = string.Empty;

        [Required]
        public string ProductName { get; set; } = string.Empty;

        public string? Brand { get; set; }

        public int? ProductCategoryId { get; set; }

        public string? CategoryName { get; set; }

        public string? Model { get; set; }

        public string? Size { get; set; }

        public string? Specification { get; set; }

        public int? UnitOfMeasurementId { get; set; }

        [Range(typeof(decimal), "0", "9999999999999999")]
        public decimal StandardRate { get; set; }

        [Range(typeof(decimal), "0", "100")]
        public decimal GSTRate { get; set; }

        public string? HsnCode { get; set; }

        public string? Hsn
        {
            get => HsnCode;
            set => HsnCode = value;
        }

        [Range(typeof(decimal), "0", "9999999999999999")]
        public decimal? PurchaseRate { get; set; }

        [Range(typeof(decimal), "-100", "9999999999999999")]
        public decimal? ProfitPercentage { get; set; }

        public decimal? Profit
        {
            get => ProfitPercentage;
            set => ProfitPercentage = value;
        }

        [Range(0, int.MaxValue)]
        public int? Stock { get; set; }

        [Range(0, int.MaxValue)]
        public int ReservedStock { get; set; } = 0;

        public int AvailableStock { get; set; }

        public bool TrackStock { get; set; } = true;

        [Range(0, int.MaxValue)]
        public int? MinStock { get; set; }

        public string? ProductImage { get; set; }

        public string? ProductImagePath
        {
            get => ProductImage;
            set => ProductImage = value;
        }

        public string? ProductImageUrl
        {
            get => ProductImage;
            set => ProductImage = value;
        }

        public string? ImageUrl
        {
            get => ProductImage;
            set => ProductImage = value;
        }

        public bool IsActive { get; set; }

        public bool IsDeleted { get; set; }
    }
}
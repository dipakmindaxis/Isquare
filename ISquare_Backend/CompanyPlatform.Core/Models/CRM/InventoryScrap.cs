using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.CRM
{
    [Table("tbl_InventoryScraps")]
    public class InventoryScrap
    {
        [Key]
        public int ScrapId { get; set; }

        [Required]
        public int ProductId { get; set; }

        [Required]
        public int Quantity { get; set; }

        [Required]
        public int PreviousStock { get; set; }

        [Required]
        public int NewStock { get; set; }

        [Required]
        [StringLength(500)]
        public string Reason { get; set; } = string.Empty;

        public int? ScrappedBy { get; set; }

        [StringLength(150)]
        public string? ScrappedByName { get; set; }

        public DateTime ScrappedAt { get; set; } = DateTime.UtcNow;

        public bool IsDeleted { get; set; } = false;

        [ForeignKey(nameof(ProductId))]
        public virtual Product? Product { get; set; }
    }
}

using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.CRM
{
    [Table("QuotationStatuses")]
    public class QuotationStatus
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int QuotationStatusId { get; set; }

        [Required]
        [MaxLength(30)]
        public string QuotationStatusCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(150)]
        public string QuotationStatusName { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? QuotationStatusDescription { get; set; }

        public int? QuotationStatusSortOrder { get; set; }

        [Required]
        public bool QuotationStatusIsActive { get; set; } = true;

        [Required]
        public bool QuotationStatusIsDeleted { get; set; } = false;

        [Required]
        [Column(TypeName = "datetime2")]
        public DateTime QuotationStatusCreatedAt { get; set; } = DateTime.UtcNow;

        [Column(TypeName = "datetime2")]
        public DateTime? QuotationStatusUpdatedAt { get; set; }
    }
}

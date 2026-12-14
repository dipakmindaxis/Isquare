using System.ComponentModel.DataAnnotations;

namespace CompanyPlatform.CRM.DTO.QuotationStatus
{
    public class QuotationStatusResponseDto
    {
        public int QuotationStatusId { get; set; }
        public string QuotationStatusCode { get; set; } = string.Empty;
        public string QuotationStatusName { get; set; } = string.Empty;
        public string? QuotationStatusDescription { get; set; }
        public int? QuotationStatusSortOrder { get; set; }
        public bool QuotationStatusIsActive { get; set; }
        public bool QuotationStatusIsDeleted { get; set; }
        public DateTime QuotationStatusCreatedAt { get; set; }
        public DateTime? QuotationStatusUpdatedAt { get; set; }
    }

    public class QuotationStatusCreateDto
    {
        [Required]
        [MaxLength(30)]
        public string QuotationStatusCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(150)]
        public string QuotationStatusName { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? QuotationStatusDescription { get; set; }

        public int? QuotationStatusSortOrder { get; set; }

        public bool QuotationStatusIsActive { get; set; } = true;
    }

    public class QuotationStatusUpdateDto
    {
        [Required]
        [MaxLength(150)]
        public string QuotationStatusName { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? QuotationStatusDescription { get; set; }

        public int? QuotationStatusSortOrder { get; set; }

        public bool QuotationStatusIsActive { get; set; } = true;
    }
}

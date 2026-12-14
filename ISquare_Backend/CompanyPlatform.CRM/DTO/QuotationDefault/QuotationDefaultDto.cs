using System.ComponentModel.DataAnnotations;

namespace CompanyPlatform.CRM.DTO.Quotation
{
    public class QuotationDefaultDto
    {
        public int QuotationDefaultId { get; set; }

        [Required]
        [StringLength(200)]
        public string DefaultDeliveryPeriod { get; set; } = string.Empty;

        public int? PaymentTermId { get; set; }

        [Required]
        [StringLength(500)]
        public string StandardWarranty { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        public string QuotationValidity { get; set; } = string.Empty;

        public string? StandardTermsAndConditions { get; set; }

        [StringLength(200)]
        public string? CompanyName { get; set; }

        [StringLength(30)]
        public string? GSTNumber { get; set; }

        [StringLength(500)]
        public string? CompanyAddress { get; set; }

        [StringLength(500)]
        public string? CompanyLogoPath { get; set; }

        [StringLength(30)]
        public string? ContactNumber1 { get; set; }

        [StringLength(30)]
        public string? ContactNumber2 { get; set; }

        [StringLength(150)]
        [EmailAddress(ErrorMessage = "Invalid email format.")]
        public string? Email { get; set; }

        [StringLength(20)]
        public string? PANNumber { get; set; }

        public bool IsActive { get; set; }

        public bool IsDeleted { get; set; }
    }
}
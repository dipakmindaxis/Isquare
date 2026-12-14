using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.CRM
{
    [Table("tbl_QuotationDefault")]
    public class QuotationDefault
    {
        [Key]
        public int QuotationDefaultId { get; set; }

        [Required]
        [StringLength(200)]
        public string DefaultDeliveryPeriod { get; set; }
            = "2-3 Weeks from PO confirmation";

        // Reference to the existing PaymentTerm master.
        public int? PaymentTermId { get; set; }

        [Required]
        [StringLength(500)]
        public string StandardWarranty { get; set; }
            = "12 Months from installation or 18 months from supply";

        [Required]
        [StringLength(100)]
        public string QuotationValidity { get; set; }
            = "30 Calendar Days";

        public string? StandardTermsAndConditions { get; set; }

        // Company details printed on quotations.
        [StringLength(200)]
        public string? CompanyName { get; set; } = "ISQUARE SAFETY EQUIPMENTS PRIVATE LIMITED";

        [StringLength(30)]
        public string? GSTNumber { get; set; } = "27AAFCI1067H1ZM";

        [StringLength(500)]
        public string? CompanyAddress { get; set; } =
            "Sr. No. 434/4A, Office B1/13, Goyal Residency B, Kasarwadi, Pune – 411034, Maharashtra, India.";

        [StringLength(500)]
        public string? CompanyLogoPath { get; set; }

        [StringLength(30)]
        public string? ContactNumber1 { get; set; } = "8484879312";

        [StringLength(30)]
        public string? ContactNumber2 { get; set; } = "8484879313";

        [StringLength(150)]
        public string? Email { get; set; } = "sales@isquaresafety.com";

        [StringLength(20)]
        public string? PANNumber { get; set; } = "AAFCI1067H";

        // Bank details printed on quotations (preserved for existing database compatibility).
        [StringLength(150)]
        public string? BankName { get; set; }

        [StringLength(50)]
        public string? AccountNumber { get; set; }

        [StringLength(20)]
        public string? IFSCCode { get; set; }

        [StringLength(150)]
        public string? AccountHolderName { get; set; }

        public bool IsActive { get; set; } = true;

        public bool IsDeleted { get; set; } = false;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedAt { get; set; }
    }
}
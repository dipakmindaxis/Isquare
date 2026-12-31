using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_PayrollRun")]
    public class PayrollRun
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int Month { get; set; }

        [Required]
        public int Year { get; set; }

        public bool IsVerified { get; set; }

        [MaxLength(200)]
        public string? VerifiedBy { get; set; }

        public DateTime? VerifiedAt { get; set; }

        [MaxLength(1000)]
        public string? VerificationRemarks { get; set; }

        public bool IsProcessed { get; set; }

        [MaxLength(200)]
        public string? ProcessedBy { get; set; }

        public DateTime? ProcessedAt { get; set; }

        public int TotalEmployees { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalGrossSalary { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalEarnings { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalDeductions { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalNetSalary { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedDate { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }

        public virtual ICollection<MonthlySalaryRecord> SalaryRecords { get; set; } = new List<MonthlySalaryRecord>();
    }
}

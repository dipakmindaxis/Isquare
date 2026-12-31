using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_MonthlySalaryRecord")]
    public class MonthlySalaryRecord
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int PayrollRunId { get; set; }

        [ForeignKey(nameof(PayrollRunId))]
        public virtual PayrollRun? PayrollRun { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee? Employee { get; set; }

        [Required]
        public int Month { get; set; }

        [Required]
        public int Year { get; set; }

        public int TotalDaysInMonth { get; set; }

        [Column(TypeName = "decimal(6,2)")]
        public decimal PayableDays { get; set; }

        [Column(TypeName = "decimal(6,2)")]
        public decimal PresentDays { get; set; }

        [Column(TypeName = "decimal(6,2)")]
        public decimal PaidLeaveDays { get; set; }

        [Column(TypeName = "decimal(6,2)")]
        public decimal HolidayWeekOffDays { get; set; }

        [Column(TypeName = "decimal(6,2)")]
        public decimal OutdoorDutyDays { get; set; }

        [Column(TypeName = "decimal(6,2)")]
        public decimal LopDays { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal GrossSalary { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalEarnings { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalDeductions { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal NetSalary { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal PfDeduction { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal PtDeduction { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal LwfDeduction { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal AdvanceDeduction { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal CanteenDeduction { get; set; }

        public string? ComponentsJson { get; set; }

        [Required]
        [MaxLength(40)]
        public string Status { get; set; } = "Processed";

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }
    }
}

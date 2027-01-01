using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_Payslip")]
    public class Payslip
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int MonthlySalaryRecordId { get; set; }

        [ForeignKey(nameof(MonthlySalaryRecordId))]
        public virtual MonthlySalaryRecord? MonthlySalaryRecord { get; set; }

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

        [Required]
        [MaxLength(60)]
        public string PayslipNumber { get; set; } = string.Empty;

        public DateTime GeneratedDate { get; set; } = DateTime.UtcNow;

        public int EmailSentCount { get; set; }

        public DateTime? LastEmailSentAt { get; set; }

        public int DownloadCount { get; set; }

        public DateTime? LastDownloadedAt { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }
    }
}

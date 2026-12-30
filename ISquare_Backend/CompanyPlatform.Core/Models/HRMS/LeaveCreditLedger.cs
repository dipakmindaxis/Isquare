using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_LeaveCreditLedger")]
    public class LeaveCreditLedger
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [Required]
        public int LeaveTypeID { get; set; }

        public int? LeaveRequestID { get; set; }

        public int? AttendanceID { get; set; }

        [Required]
        [MaxLength(20)]
        public string TransactionType { get; set; } = string.Empty; // CREDIT | DEBIT | REVERSAL

        [Required]
        [Column(TypeName = "decimal(5,2)")]
        public decimal Days { get; set; }

        [MaxLength(500)]
        public string Description { get; set; } = string.Empty;

        [Required]
        public DateTime TransactionDate { get; set; } = DateTime.UtcNow;

        public DateTime? ExpiryDate { get; set; }

        public int? CreatedBy { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee? Employee { get; set; }

        [ForeignKey(nameof(LeaveTypeID))]
        public virtual LeaveType? LeaveType { get; set; }

        [ForeignKey(nameof(LeaveRequestID))]
        public virtual LeaveRequest? LeaveRequest { get; set; }
    }
}

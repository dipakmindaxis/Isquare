using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_AttendanceRegularization")]
    public class AttendanceRegularization
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee? Employee { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime AttendanceDate { get; set; }

        [Required]
        [MaxLength(60)]
        public string RequestType { get; set; } = "Missed Punch";

        public DateTime? RequestedInTime { get; set; }

        public DateTime? RequestedOutTime { get; set; }

        [Required]
        [MaxLength(500)]
        public string Reason { get; set; } = string.Empty;

        [Required]
        [MaxLength(50)]
        public string Status { get; set; } = "Pending";

        [Required]
        public DateTime AppliedDate { get; set; } = DateTime.UtcNow;

        public int? ApproverID { get; set; }

        [ForeignKey(nameof(ApproverID))]
        public virtual Employee? Approver { get; set; }

        [MaxLength(450)]
        public string? ApproverUserId { get; set; }

        [MaxLength(200)]
        public string? ApproverName { get; set; }

        public DateTime? ApprovalDate { get; set; }

        [MaxLength(500)]
        public string? ManagerRemarks { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedDate { get; set; }
    }
}

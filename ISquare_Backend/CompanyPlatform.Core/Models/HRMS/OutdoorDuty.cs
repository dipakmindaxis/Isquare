using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_OutdoorDuty")]
    public class OutdoorDuty
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey("EmployeeID")]
        public virtual Employee? Employee { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime FromDate { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime ToDate { get; set; }

        [Required]
        public int TotalDays { get; set; }

        [Required]
        [MaxLength(500)]
        public string Description { get; set; } = string.Empty;

        [Required]
        public DateTime AppliedDate { get; set; } = DateTime.UtcNow;

        [Required]
        [MaxLength(50)]
        public string Status { get; set; } = "Pending";

        public int? ApproverID { get; set; }

        [ForeignKey("ApproverID")]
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

        [Timestamp]
        public byte[] RowVersion { get; set; } = Array.Empty<byte>();
    }
}


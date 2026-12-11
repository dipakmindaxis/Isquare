
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_AssignLeaveTypes")]
    public class AssignLeaveType
    {
        [Key]
        public int AssignLeaveTypeID { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [Required]
        public int LeaveTypeID { get; set; }

        [Required]
        [Column(TypeName = "decimal(5,2)")]
        public decimal AllocatedDays { get; set; }

        [Column(TypeName = "decimal(5,2)")]
        [DefaultValue(0)]
        public decimal AvailedDays { get; set; } = 0;

        [Required]
        public int FinancialYear { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee Employee { get; set; }

        [ForeignKey(nameof(LeaveTypeID))]
        public virtual LeaveType LeaveType { get; set; }
    }
}

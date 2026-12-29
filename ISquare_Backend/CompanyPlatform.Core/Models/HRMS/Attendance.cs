using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    public enum AttendanceStatus
    {
        Present = 0,
        Absent = 1,
        HalfDay = 2,
        OnLeave = 3,
        OutdoorDuty = 4
    }

    [Table("Tbl_Attendance")]
    public class Attendance
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee? Employee { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime Date { get; set; }

        public DateTime? InTime { get; set; }

        public DateTime? OutTime { get; set; }

        [MaxLength(100)]
        public string? InDeviceID { get; set; }

        [MaxLength(100)]
        public string? OutDeviceID { get; set; }

        [Required]
        public AttendanceStatus Status { get; set; } = AttendanceStatus.Present;

        public string? Notes { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }
    }
}

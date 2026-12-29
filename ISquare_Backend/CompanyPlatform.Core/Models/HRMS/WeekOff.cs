using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models;
using Employee = CompanyPlatform.Core.Models.CRM.Employee.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_WeekOff")]
    public class WeekOff
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(150)]
        public string WeekOffName { get; set; } = string.Empty;

        [Required]
        [MaxLength(30)]
        public string AssignmentType { get; set; } = string.Empty; // All Employees, Specific Plant, Specific Employees

        public int? WorkLocationId { get; set; }

        [ForeignKey(nameof(WorkLocationId))]
        public virtual WorkLocation? WorkLocation { get; set; }

        [DefaultValue(true)]
        public bool IsActive { get; set; } = true;

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }

        public int CreatedBy { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        public int? UpdatedBy { get; set; }

        public DateTime? UpdatedDate { get; set; }

        public virtual ICollection<WeekOffDay> WeekOffDays { get; set; } = new List<WeekOffDay>();

        public virtual ICollection<WeekOffEmployee> WeekOffEmployees { get; set; } = new List<WeekOffEmployee>();
    }

    [Table("tbl_WeekOffDay")]
    public class WeekOffDay
    {
        [Key]
        public int Id { get; set; }

        public int WeekOffId { get; set; }

        [ForeignKey(nameof(WeekOffId))]
        public virtual WeekOff? WeekOff { get; set; }

        // Canonical order: 1 = Monday ... 7 = Sunday
        public int DayNumber { get; set; }

        [Required]
        [MaxLength(15)]
        public string DayName { get; set; } = string.Empty;
    }

    [Table("tbl_WeekOffEmployee")]
    public class WeekOffEmployee
    {
        [Key]
        public int Id { get; set; }

        public int WeekOffId { get; set; }

        [ForeignKey(nameof(WeekOffId))]
        public virtual WeekOff? WeekOff { get; set; }

        public int EmployeeId { get; set; }

        [ForeignKey(nameof(EmployeeId))]
        public virtual Employee? Employee { get; set; }

        [DefaultValue(true)]
        public bool IsActive { get; set; } = true;

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;
    }
}

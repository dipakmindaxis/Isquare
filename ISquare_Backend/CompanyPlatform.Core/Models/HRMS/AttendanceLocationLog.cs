using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("Tbl_AttendanceLocationLog")]
    public class AttendanceLocationLog
    {
        [Key]
        public int Id { get; set; }

        public int AttendanceID { get; set; }

        public int EmployeeID { get; set; }

        [Required]
        [MaxLength(20)]
        public string PunchType { get; set; } = "CheckIn";

        [Column(TypeName = "decimal(10,7)")]
        public decimal Latitude { get; set; }

        [Column(TypeName = "decimal(10,7)")]
        public decimal Longitude { get; set; }

        [MaxLength(500)]
        public string? Address { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        public decimal? Accuracy { get; set; }

        public DateTime PunchDateTime { get; set; }

        [MaxLength(50)]
        public string? Source { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [DefaultValue(false)]
        public bool IsDelete { get; set; }
    }
}

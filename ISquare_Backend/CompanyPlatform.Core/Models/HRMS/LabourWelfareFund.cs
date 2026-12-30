using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_LabourWelfareFund")]
    public class LabourWelfareFund
    {
        [Key]
        public int Id { get; set; }

        public int? StateId { get; set; }

        [ForeignKey(nameof(StateId))]
        public virtual State? State { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal EmployeeContribution { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal EmployerContribution { get; set; }

        [Required]
        [MaxLength(30)]
        public string DeductionFrequency { get; set; } = "Half-Yearly";

        [MaxLength(100)]
        public string? DeductionMonth { get; set; }

        [DefaultValue(true)]
        public bool IsActive { get; set; } = true;

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedDate { get; set; }
    }
}

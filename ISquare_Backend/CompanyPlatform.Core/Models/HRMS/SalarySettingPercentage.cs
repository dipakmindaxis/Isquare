
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_SalarySettingPercentage")]
    public class SalarySettingPercentage
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int ComponentId { get; set; }

        [Required]
        [StringLength(50)]
        public string CalculationBase { get; set; }

        [Required]
        [Column(TypeName = "decimal(8,2)")]
        public decimal Percentage { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime EffectiveFrom { get; set; }

        [Column(TypeName = "date")]
        public DateTime? EffectiveTo { get; set; }

        public bool IsActive { get; set; } = true;

        [DefaultValue(false)]
        public bool IsDeleted { get; set; } = false;
    }
}

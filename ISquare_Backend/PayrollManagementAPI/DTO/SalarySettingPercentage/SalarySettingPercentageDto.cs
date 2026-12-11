using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.SalarySettingPercentage
{
    public class SalarySettingPercentageDto
    {
        public int Id { get; set; }

        [Required]
        public int ComponentId { get; set; }

        public string ComponentName { get; set; } = string.Empty;

        [Required]
        [Range(0, 100)]
        public decimal Percentage { get; set; }

        [Required]
        [StringLength(50)]
        public string CalculationBase { get; set; } = string.Empty;

        public bool IsActive { get; set; } = true;

        [Required]
        public DateTime EffectiveFrom { get; set; }

        public DateTime? EffectiveTo { get; set; }

        public bool IsDeleted { get; set; }
    }

    public class SalarySettingPercentageCreateUpdateDto
    {
        [Required]
        public int ComponentId { get; set; }

        [Required]
        [Range(0.01, 100)]
        public decimal Percentage { get; set; }

        [Required]
        [StringLength(50)]
        public string CalculationBase { get; set; } = string.Empty;

        [Required]
        public DateTime EffectiveFrom { get; set; }

        public DateTime? EffectiveTo { get; set; }

        public bool IsActive { get; set; } = true;
    }
}

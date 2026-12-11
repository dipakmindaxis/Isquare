using System;
using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.StatutorySetting
{
    public class UpdateStatutorySettingDto
    {
        [Required(ErrorMessage = "Setting name is required.")]
        [MaxLength(100, ErrorMessage = "Setting name cannot exceed 100 characters.")]
        public string? SettingName { get; set; }

        [Required(ErrorMessage = "Setting value is required.")]
        [MaxLength(100, ErrorMessage = "Setting value cannot exceed 100 characters.")]
        public string? SettingValue { get; set; }

        [Required(ErrorMessage = "Effective date is required.")]
        public DateOnly? EffectiveDate { get; set; }

        public string? RowVersion { get; set; }
    }
}


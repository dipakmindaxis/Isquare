using System;

namespace PayrollManagementAPI.DTO.StatutorySetting
{
    public class StatutorySettingDto
    {
        public int Id { get; set; }
        public string SettingName { get; set; } = string.Empty;
        public string SettingValue { get; set; } = string.Empty;
        public DateOnly EffectiveDate { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
        public string RowVersion { get; set; } = string.Empty;
    }
}


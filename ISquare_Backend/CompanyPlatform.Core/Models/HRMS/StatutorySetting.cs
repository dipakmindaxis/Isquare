using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_StatutorySetting")]
    public class StatutorySetting
    {
        [Key]
        public int ID { get; set; }

        [Required]
        [MaxLength(150)]
        public string SettingName { get; set; } = string.Empty;

        [Required]
        [MaxLength(150)]
        public string NormalizedSettingName { get; set; } = string.Empty;

        [Required]
        [MaxLength(250)]
        public string SettingValue { get; set; } = string.Empty;

        [Required]
        [Column(TypeName = "date")]
        public DateTime EffectiveDate { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedDate { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; } = false;

        [Timestamp]
        public byte[] RowVersion { get; set; } = Array.Empty<byte>();
    }
}

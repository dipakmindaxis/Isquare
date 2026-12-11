
using System.ComponentModel.DataAnnotations.Schema;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_OnboardingChecklistMaster")]
    public class OnboardingChecklistMaster
    {
        [Key]
        public int ID { get; set; }

        [Required]
        [MaxLength(150)]
        public string ChecklistName { get; set; } = string.Empty;

        [Required]
        [MaxLength(150)]
        public string Category { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }

        public bool IsMandatory { get; set; } = true;

        public bool RequiresDocument { get; set; } = false;

        public bool IsActive { get; set; } = true;

        public DateTime CreatedDate { get; set; } = DateTime.Now;

        public DateTime? UpdatedDate { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }
    }
}

using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_ExitChecklistMaster")]
    public class ExitChecklistMaster
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(200)]
        public string ChecklistName { get; set; } = string.Empty;

        public string? Description { get; set; }

        public bool IsMandatory { get; set; } = false;

        public bool IsActive { get; set; } = true;

        public bool IsDeleted { get; set; } = false;

        public DateTime CreatedDate { get; set; } = DateTime.Now;

        public DateTime? UpdatedDate { get; set; }
    }
}
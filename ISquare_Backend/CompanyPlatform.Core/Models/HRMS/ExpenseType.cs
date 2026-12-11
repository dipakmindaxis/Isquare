using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_ExpenseTypes")]
    public class ExpenseType
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [StringLength(150)]
        public string ExpenseTypeName { get; set; } = string.Empty;

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedDate { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; } = false;
    }
}

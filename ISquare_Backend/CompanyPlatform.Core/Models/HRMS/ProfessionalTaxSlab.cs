using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_ProfessionalTaxSlab")]
    public class ProfessionalTaxSlab
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int StateId { get; set; }

        [Required]
        [StringLength(20)]
        public string Gender { get; set; } = string.Empty;

        [Column(TypeName = "decimal(18,2)")]
        public decimal MinGrossSalary { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal? MaxGrossSalary { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal MonthlyTaxAmount { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; } = false;

        [ForeignKey(nameof(StateId))]
        public virtual State? State { get; set; }
    }
}

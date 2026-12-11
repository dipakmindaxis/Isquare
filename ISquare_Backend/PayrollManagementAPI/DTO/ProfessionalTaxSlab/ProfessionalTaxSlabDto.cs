
using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.ProfessionalTaxSlab
{
    public class ProfessionalTaxSlabDto
    {
        public int Id { get; set; }

        [Required(ErrorMessage = "Please select a state.")]
        public int StateId { get; set; }

        // State name for display
        public string State { get; set; } = string.Empty;

        [Required]
        [StringLength(20)]
        public string Gender { get; set; } = string.Empty;

        [Range(0, double.MaxValue)]
        public decimal MinGrossSalary { get; set; }

        public decimal? MaxGrossSalary { get; set; }

        [Range(0, double.MaxValue)]
        public decimal MonthlyTaxAmount { get; set; }
    }
}

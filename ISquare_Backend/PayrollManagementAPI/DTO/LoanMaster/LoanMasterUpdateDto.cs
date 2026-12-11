using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.LoanMaster
{
    public class LoanMasterUpdateDto
    {
        [Required(ErrorMessage = "Loan Type Name is required.")]
        [StringLength(150, MinimumLength = 2, ErrorMessage = "Loan Type Name must be between 2 and 150 characters.")]
        public string LoanTypeName { get; set; } = string.Empty;

        [Required(ErrorMessage = "Description is required.")]
        [StringLength(500, MinimumLength = 2, ErrorMessage = "Description must be between 2 and 500 characters.")]
        public string Description { get; set; } = string.Empty;

        public bool IsDeleted { get; set; }
    }
}

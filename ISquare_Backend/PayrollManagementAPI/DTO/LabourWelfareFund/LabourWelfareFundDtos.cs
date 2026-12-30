using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.LabourWelfareFund
{
    public class LabourWelfareFundDto
    {
        public int Id { get; set; }
        public int? StateId { get; set; }
        public string StateName { get; set; } = string.Empty;
        public decimal EmployeeContribution { get; set; }
        public decimal EmployerContribution { get; set; }
        public string DeductionFrequency { get; set; } = "Half-Yearly";
        public string? DeductionMonth { get; set; }
        public bool IsActive { get; set; }
    }

    public class CreateUpdateLabourWelfareFundDto
    {
        public int? StateId { get; set; }

        [Range(0, 999999)]
        public decimal EmployeeContribution { get; set; }

        [Range(0, 999999)]
        public decimal EmployerContribution { get; set; }

        [Required]
        [MaxLength(30)]
        public string DeductionFrequency { get; set; } = "Half-Yearly";

        [MaxLength(100)]
        public string? DeductionMonth { get; set; }

        public bool IsActive { get; set; } = true;
    }
}

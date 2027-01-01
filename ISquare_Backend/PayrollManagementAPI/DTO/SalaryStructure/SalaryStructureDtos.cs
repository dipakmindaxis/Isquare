using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.SalaryStructure
{
    public class SalaryStructureDashboardStatsDto
    {
        public int TotalStructures { get; set; }
        public int ActiveStructures { get; set; }
        public int InactiveStructures { get; set; }
        public decimal TotalGrossPayroll { get; set; }
    }

    public class SalaryStructureComponentDto
    {
        public int SalaryComponentID { get; set; }
        public string ComponentName { get; set; } = string.Empty;
        public string ComponentType { get; set; } = "Earning";
        public decimal Amount { get; set; }
        public string CalculationBase { get; set; } = "Manual";
        public decimal Percentage { get; set; }
        public bool IsManual { get; set; }
    }

    public class SalaryStructureSummaryDto
    {
        public int EmployeeID { get; set; }
        public string EmployeeName { get; set; } = string.Empty;
        public string EmployeeCode { get; set; } = string.Empty;
        public string DepartmentName { get; set; } = string.Empty;
        public DateTime EffectiveDate { get; set; }
        public decimal GrossSalary { get; set; }
        public decimal TotalSalary { get; set; }
        public string Status { get; set; } = "Active";
        public int ComponentCount { get; set; }
    }

    public class SalaryStructureRevisionDto
    {
        public DateTime EffectiveDate { get; set; }
        public decimal GrossSalary { get; set; }
        public decimal TotalSalary { get; set; }
        public string Status { get; set; } = "Active";
    }

    public class SalaryStructureDetailDto : SalaryStructureSummaryDto
    {
        public List<SalaryStructureComponentDto> Components { get; set; } = new();
        public List<SalaryStructureRevisionDto> Revisions { get; set; } = new();
    }

    public class SaveSalaryStructureComponentDto
    {
        [Required]
        public int SalaryComponentID { get; set; }

        [Range(0, 99999999)]
        public decimal Amount { get; set; }
    }

    public class SaveSalaryStructureDto
    {
        [Required]
        public int EmployeeID { get; set; }

        [Required]
        public DateTime EffectiveDate { get; set; }

        [Range(0, 99999999)]
        public decimal GrossSalary { get; set; }

        [Required]
        [MaxLength(50)]
        public string Status { get; set; } = "Active";

        [Required]
        public List<SaveSalaryStructureComponentDto> Components { get; set; } = new();
    }
}

using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.WeekOff
{
    public class SaveWeekOffDto
    {
        [Required(ErrorMessage = "Week Off Name is required.")]
        [MaxLength(150)]
        public string WeekOffName { get; set; } = string.Empty;

        [Required(ErrorMessage = "Assignment Type is required.")]
        [MaxLength(30)]
        public string AssignmentType { get; set; } = string.Empty;

        public int? WorkLocationId { get; set; }

        public List<int> EmployeeIds { get; set; } = new();

        [Required(ErrorMessage = "At least one week day must be selected.")]
        public List<string> WeekDays { get; set; } = new();

        public bool IsActive { get; set; } = true;
    }

    public class WeekOffAssignedEmployeeDto
    {
        public int EmployeeId { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string? PlantName { get; set; }
    }

    public class WeekOffDto
    {
        public int Id { get; set; }
        public string WeekOffName { get; set; } = string.Empty;
        public string AssignmentType { get; set; } = string.Empty;
        public int? WorkLocationId { get; set; }
        public string? PlantName { get; set; }
        public int EmployeeCount { get; set; }
        public List<string> WeekDays { get; set; } = new();
        public List<int> EmployeeIds { get; set; } = new();
        public List<WeekOffAssignedEmployeeDto> Employees { get; set; } = new();
        public bool IsActive { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class WeekOffSummaryDto
    {
        public int TotalConfigurations { get; set; }
        public int ActiveConfigurations { get; set; }
        public int InactiveConfigurations { get; set; }
        public int TotalAssignedEmployees { get; set; }
    }

    public class EffectiveEmployeeWeekOffDto
    {
        public int EmployeeId { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public int? WorkLocationId { get; set; }
        public string? PlantName { get; set; }
        public int? WeekOffId { get; set; }
        public string? WeekOffName { get; set; }
        public string? AssignmentType { get; set; }
        public string? PrecedenceSource { get; set; }
        public List<string> WeekDays { get; set; } = new();
    }
}

using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.Calendar
{
    public class CalendarEventRequestDto : IValidatableObject
    {
        [Required, StringLength(200, MinimumLength = 2)]
        public string EventTitle { get; set; } = string.Empty;

        [Required, StringLength(50)]
        public string EventType { get; set; } = "Company Event";

        public DateTime StartDateTime { get; set; }
        public DateTime EndDateTime { get; set; }
        public bool IsAllDay { get; set; }

        [StringLength(500)]
        public string? LocationOrLink { get; set; }

        [StringLength(2000)]
        public string? Description { get; set; }

        [StringLength(20)]
        public string EventColor { get; set; } = "#2563EB";

        // All, Departments or Employees
        [Required]
        public string AudienceType { get; set; } = "All";

        public List<int> DepartmentIds { get; set; } = new();
        public List<int> EmployeeIds { get; set; } = new();

        //public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        //{
        //    if (EndDateTime < StartDateTime)
        //        yield return new ValidationResult("EndDateTime must be after StartDateTime.", new[] { nameof(EndDateTime) });

        //    //if (!new[] { "All", "Departments", "Employees" }.Contains(AudienceType, StringComparer.OrdinalIgnoreCase))
        //    if (string.IsNullOrWhiteSpace(AudienceType) ||
        //             !new[] { "All", "Departments", "Employees" }
        //           .Contains(AudienceType, StringComparer.OrdinalIgnoreCase))
        //    {
        //        yield return new ValidationResult(
        //            "AudienceType must be All, Departments or Employees.",
        //            new[] { nameof(AudienceType) });

        //        yield break;
        //    }
        //    yield return new ValidationResult("AudienceType must be All, Departments or Employees.", new[] { nameof(AudienceType) });

        //    if (AudienceType.Equals("Departments", StringComparison.OrdinalIgnoreCase) && DepartmentIds.Count == 0)
        //        yield return new ValidationResult("Select at least one department.", new[] { nameof(DepartmentIds) });

        //    if (AudienceType.Equals("Employees", StringComparison.OrdinalIgnoreCase) && EmployeeIds.Count == 0)
        //        yield return new ValidationResult("Select at least one employee.", new[] { nameof(EmployeeIds) });

        //    if (AudienceType.Equals("All", StringComparison.OrdinalIgnoreCase) && (DepartmentIds.Count > 0 || EmployeeIds.Count > 0))
        //        yield return new ValidationResult("DepartmentIds and EmployeeIds must be empty when AudienceType is All.");
        //}

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (EndDateTime < StartDateTime)
            {
                yield return new ValidationResult(
                    "EndDateTime must be on or after StartDateTime.",
                    new[] { nameof(EndDateTime) });
            }

            if (string.IsNullOrWhiteSpace(AudienceType) ||
                !new[] { "All", "Departments", "Employees" }
                    .Contains(AudienceType, StringComparer.OrdinalIgnoreCase))
            {
                yield return new ValidationResult(
                    "AudienceType must be All, Departments or Employees.",
                    new[] { nameof(AudienceType) });

                yield break;
            }

            if (AudienceType.Equals("Departments", StringComparison.OrdinalIgnoreCase)
                && DepartmentIds.Count == 0)
            {
                yield return new ValidationResult(
                    "Select at least one department.",
                    new[] { nameof(DepartmentIds) });
            }

            if (AudienceType.Equals("Employees", StringComparison.OrdinalIgnoreCase)
                && EmployeeIds.Count == 0)
            {
                yield return new ValidationResult(
                    "Select at least one employee.",
                    new[] { nameof(EmployeeIds) });
            }

            if (AudienceType.Equals("All", StringComparison.OrdinalIgnoreCase)
                && (DepartmentIds.Count > 0 || EmployeeIds.Count > 0))
            {
                yield return new ValidationResult(
                    "DepartmentIds and EmployeeIds must be empty when AudienceType is All.");
            }
        }
    }
}
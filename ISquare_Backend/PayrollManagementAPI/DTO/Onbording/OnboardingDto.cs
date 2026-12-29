
using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.Onboarding
{
    public class EmployeeOnboardingChecklistItemDto
    {
        public int ID { get; set; }
        public int OnboardingID { get; set; }
        public int ChecklistMasterID { get; set; }
        public string ChecklistName { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string? Description { get; set; }
        public bool IsMandatory { get; set; }
        public bool RequiresDocument { get; set; }
        public bool HasUploadedDocument { get; set; }
        public bool IsCompleted { get; set; }
        public DateTime? CompletedDate { get; set; }
        public string? Remarks { get; set; }
    }

    public class OnboardingSummaryDto
    {
        public int ID { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string? EmailAddress { get; set; }
        public string? MobileNumber { get; set; }
        public string? DepartmentName { get; set; }
        public string? DesignationName { get; set; }
        public string? WorkLocationName { get; set; }
        public DateTime JoiningDate { get; set; }
        public DateTime? OfferAcceptedDate { get; set; }
        public DateTime? ProbationEndDate { get; set; }
        public string Status { get; set; } = "Pending";
        public int Progress { get; set; }
        public string? Remarks { get; set; }
        public int TotalChecklistItems { get; set; }
        public int CompletedChecklistItems { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class OnboardingDetailDto : OnboardingSummaryDto
    {
        public string? ReportingToName { get; set; }
        public List<EmployeeOnboardingChecklistItemDto> ChecklistItems { get; set; } = new();
    }

    public class InitiateOnboardingDto
    {
        [Required(ErrorMessage = "Employee is required.")]
        [Range(1, int.MaxValue, ErrorMessage = "Please select a valid employee.")]
        public int EmployeeID { get; set; }

        [Required(ErrorMessage = "Joining Date is required.")]
        public DateTime JoiningDate { get; set; }

        public DateTime? OfferAcceptedDate { get; set; }

        public DateTime? ProbationEndDate { get; set; }

        [StringLength(2000, ErrorMessage = "Remarks cannot exceed 2000 characters.")]
        public string? Remarks { get; set; }

        public List<int>? ChecklistMasterIds { get; set; }
    }

    public class UpdateOnboardingDto
    {
        [Required(ErrorMessage = "Joining Date is required.")]
        public DateTime JoiningDate { get; set; }

        public DateTime? OfferAcceptedDate { get; set; }

        public DateTime? ProbationEndDate { get; set; }

        [StringLength(50)]
        public string? Status { get; set; }

        [StringLength(2000, ErrorMessage = "Remarks cannot exceed 2000 characters.")]
        public string? Remarks { get; set; }
    }

    public class UpdateChecklistItemStatusDto
    {
        public bool IsCompleted { get; set; }

        [StringLength(500, ErrorMessage = "Remarks cannot exceed 500 characters.")]
        public string? Remarks { get; set; }
    }

    public class OnboardingEmailHistoryFilterDto
    {
        public string? Search { get; set; }
        public string? Status { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 10;
    }

    public class OnboardingEmailHistoryItemDto
    {
        public int ID { get; set; }
        public int OnboardingID { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string RecipientEmail { get; set; } = string.Empty;
        public string EmailSubject { get; set; } = string.Empty;
        public string EmailStatus { get; set; } = "Pending";
        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
        public DateTime? SentDate { get; set; }
        public int? SentBy { get; set; }
        public string? SentByName { get; set; }
        public string? ErrorMessage { get; set; }
    }

    public class OnboardingEmailHistoryDetailDto : OnboardingEmailHistoryItemDto
    {
        public string EmailBody { get; set; } = string.Empty;
    }

    public class PagedOnboardingEmailHistoryResponseDto
    {
        public List<OnboardingEmailHistoryItemDto> Items { get; set; } = new();
        public int PendingCount { get; set; }
        public int SentCount { get; set; }
        public int FailedCount { get; set; }
        public int TotalCount { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }
        public int TotalPages { get; set; }
    }

    public class UpdateOnboardingEmailQueueDto
    {
        [Required(ErrorMessage = "Recipient email is required.")]
        [EmailAddress(ErrorMessage = "Please enter a valid recipient email address.")]
        [StringLength(200, ErrorMessage = "Recipient email cannot exceed 200 characters.")]
        public string RecipientEmail { get; set; } = string.Empty;

        [Required(ErrorMessage = "Email subject is required.")]
        [StringLength(300, ErrorMessage = "Email subject cannot exceed 300 characters.")]
        public string EmailSubject { get; set; } = string.Empty;

        [Required(ErrorMessage = "Email body is required.")]
        public string EmailBody { get; set; } = string.Empty;
    }

    public class SendOnboardingEmailResultDto
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public OnboardingEmailHistoryDetailDto? Record { get; set; }
    }
}

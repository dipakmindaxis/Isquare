using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.AttendanceRegularization
{
    public class CreateAttendanceRegularizationDto
    {
        [Required(ErrorMessage = "Attendance date is required.")]
        public DateTime? AttendanceDate { get; set; }

        [Required(ErrorMessage = "Request type is required.")]
        [MaxLength(60)]
        public string RequestType { get; set; } = "Missed Punch";

        public DateTime? RequestedInTime { get; set; }

        public DateTime? RequestedOutTime { get; set; }

        [Required(ErrorMessage = "Reason is required.")]
        [MaxLength(500, ErrorMessage = "Reason cannot exceed 500 characters.")]
        public string Reason { get; set; } = string.Empty;
    }

    public class UpdateAttendanceRegularizationStatusDto
    {
        [Required(ErrorMessage = "Status is required.")]
        [MaxLength(30)]
        public string Status { get; set; } = string.Empty;

        [MaxLength(500, ErrorMessage = "Manager remarks cannot exceed 500 characters.")]
        public string? ManagerRemarks { get; set; }
    }

    public class AttendanceRegularizationViewDto
    {
        public int Id { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeName { get; set; } = string.Empty;
        public string EmployeeCode { get; set; } = string.Empty;
        public string DepartmentName { get; set; } = string.Empty;
        public DateTime AttendanceDate { get; set; }
        public string RequestType { get; set; } = string.Empty;
        public DateTime? RequestedInTime { get; set; }
        public DateTime? RequestedOutTime { get; set; }
        public string? ExistingInTime { get; set; }
        public string? ExistingOutTime { get; set; }
        public string? ExistingStatus { get; set; }
        public string Reason { get; set; } = string.Empty;
        public DateTime AppliedDate { get; set; }
        public string Status { get; set; } = "Pending";
        public int? ApproverID { get; set; }
        public string? ApproverName { get; set; }
        public DateTime? ApprovalDate { get; set; }
        public string? ManagerRemarks { get; set; }
    }
}

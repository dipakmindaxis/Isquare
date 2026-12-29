using CompanyPlatform.Core.Models.HRMS;
using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.Attendance
{
    public class InTimeDetailsDto
    {
        public string? Time { get; set; }
        public string? LateInfo { get; set; }
    }

    public class AttendanceRecordDto
    {
        public int? AttendanceId { get; set; }
        public int EmployeeDbId { get; set; }
        public string EmployeeId { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string Department { get; set; } = string.Empty;
        public string Plant { get; set; } = string.Empty;
        public InTimeDetailsDto InTime { get; set; } = new();
        public string? OutTime { get; set; }
        public string? TotalHours { get; set; }
        public string Overtime { get; set; } = "00:00";
        public string Status { get; set; } = "Pending";
        public bool HasExistingRecord { get; set; }
        public bool HasApprovedLeave { get; set; }
        public string? ApprovedLeaveType { get; set; }
        public bool IsHalfDayLeave { get; set; }
        public bool IsHoliday { get; set; }
        public string? HolidayDescription { get; set; }
        public bool IsWeekOff { get; set; }
        public bool IsCOffEligible { get; set; }
        public string? Notes { get; set; }
    }

    public class CreateAttendanceDto
    {
        [Required]
        public int EmployeeId { get; set; }

        [Required]
        public DateTime Date { get; set; }

        public DateTime? InTime { get; set; }

        public DateTime? OutTime { get; set; }

        [MaxLength(100)]
        public string? InDeviceID { get; set; }

        [MaxLength(100)]
        public string? OutDeviceID { get; set; }

        public AttendanceStatus Status { get; set; } = AttendanceStatus.Present;

        public string? Notes { get; set; }

        public bool AllowOverwrite { get; set; } = false;
    }

    public class BulkAttendanceDto
    {
        [Required]
        public int EmployeeId { get; set; }

        [Required]
        public DateTime FromDate { get; set; }

        [Required]
        public DateTime ToDate { get; set; }

        public DateTime? InTime { get; set; }

        public DateTime? OutTime { get; set; }

        public string? Notes { get; set; }
    }

    public class EmployeeAttendanceEntryDto
    {
        [Required]
        public int EmployeeId { get; set; }

        [Required]
        public DateTime StartDate { get; set; }

        [Required]
        public DateTime EndDate { get; set; }

        [Required]
        public DateTime InTime { get; set; }

        [Required]
        public DateTime OutTime { get; set; }

        public string? Notes { get; set; }
    }

    public class BiometricPunchDto
    {
        [Required]
        public string EmployeeCode { get; set; } = string.Empty;

        [Required]
        public DateTime PunchTime { get; set; }

        public string? DeviceId { get; set; }
    }

    public class AttendanceLocationPunchDto
    {
        [Required]
        public int EmployeeID { get; set; }

        [Required]
        [MaxLength(20)]
        public string PunchType { get; set; } = "CheckIn";

        public decimal Latitude { get; set; }

        public decimal Longitude { get; set; }

        [MaxLength(500)]
        public string? Address { get; set; }

        public decimal? Accuracy { get; set; }

        public DateTime PunchDateTime { get; set; } = DateTime.Now;

        [MaxLength(50)]
        public string? Source { get; set; } = "Web";
    }

    public class CreateAttendanceLocationLogDto
    {
        public int AttendanceID { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [Required]
        [MaxLength(20)]
        public string PunchType { get; set; } = "CheckIn";

        public decimal Latitude { get; set; }

        public decimal Longitude { get; set; }

        [MaxLength(500)]
        public string? Address { get; set; }

        public decimal? Accuracy { get; set; }

        public DateTime PunchDateTime { get; set; } = DateTime.Now;

        [MaxLength(50)]
        public string? Source { get; set; } = "Web";
    }

    public class AttendanceLocationLogDto
    {
        public int Id { get; set; }
        public int AttendanceID { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string PunchType { get; set; } = string.Empty;
        public decimal Latitude { get; set; }
        public decimal Longitude { get; set; }
        public string? Address { get; set; }
        public decimal? Accuracy { get; set; }
        public DateTime PunchDateTime { get; set; }
        public string? Source { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}

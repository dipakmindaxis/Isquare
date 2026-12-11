
using System;

namespace PayrollManagementAPI.DTO.LeaveDetails
{
    public class LeaveRequestViewDto
    {
        public int Id { get; set; }

        public int EmployeeId { get; set; }

        public string EmployeeName { get; set; } = string.Empty;

        public string LeaveTypeName { get; set; } = string.Empty;

        public string FromDate { get; set; } = string.Empty;

        public string ToDate { get; set; } = string.Empty;

        public decimal Days { get; set; }

        public bool IsHalfDay { get; set; }

        public string? HalfDayPeriod { get; set; }

        public string Reason { get; set; } = string.Empty;

        public string Status { get; set; } = string.Empty;

        public DateTime AppliedDate { get; set; }

        public string? ApprovedBy { get; set; }
    }
}

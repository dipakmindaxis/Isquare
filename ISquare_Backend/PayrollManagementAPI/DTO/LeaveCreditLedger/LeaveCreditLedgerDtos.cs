using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.LeaveCreditLedger
{
    public class LeaveCreditLedgerViewDto
    {
        public int Id { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeName { get; set; } = string.Empty;
        public int LeaveTypeID { get; set; }
        public string LeaveTypeName { get; set; } = string.Empty;
        public int? LeaveRequestID { get; set; }
        public int? AttendanceID { get; set; }
        public string TransactionType { get; set; } = string.Empty;
        public decimal Days { get; set; }
        public string Description { get; set; } = string.Empty;
        public DateTime TransactionDate { get; set; }
        public DateTime? ExpiryDate { get; set; }
        public int? CreatedBy { get; set; }
    }

    public class LeaveCreditCreateDto
    {
        [Required]
        public int EmployeeID { get; set; }

        [Required]
        public int LeaveTypeID { get; set; }

        public int? AttendanceID { get; set; }

        [Required]
        [Range(0.5, 365, ErrorMessage = "Days must be between 0.5 and 365.")]
        public decimal Days { get; set; }

        [Required]
        public DateTime WorkingDate { get; set; }

        public DateTime? ExpiryDate { get; set; }

        [MaxLength(500)]
        public string? Description { get; set; }
    }
}

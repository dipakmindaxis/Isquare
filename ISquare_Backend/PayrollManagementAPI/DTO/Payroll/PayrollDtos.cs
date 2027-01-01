namespace PayrollManagementAPI.DTO.Payroll
{
    public class PayrollComponentLineDto
    {
        public string Name { get; set; } = string.Empty;
        public string Type { get; set; } = "Earning"; // Earning | Deduction
        public string Source { get; set; } = "SalaryStructure"; // SalaryStructure | Statutory | Advance | Canteen
        public decimal Amount { get; set; }
        public decimal? FullAmount { get; set; }
    }

    public class EmployeePayrollRowDto
    {
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string DepartmentName { get; set; } = "-";
        public string DesignationName { get; set; } = "-";
        public int TotalDaysInMonth { get; set; }
        public decimal PayableDays { get; set; }
        public decimal PresentDays { get; set; }
        public decimal PaidLeaveDays { get; set; }
        public decimal HolidayWeekOffDays { get; set; }
        public decimal OutdoorDutyDays { get; set; }
        public decimal LopDays { get; set; }
        public decimal GrossSalary { get; set; }
        public decimal TotalEarnings { get; set; }
        public decimal TotalDeductions { get; set; }
        public decimal NetSalary { get; set; }
        public decimal PfDeduction { get; set; }
        public decimal PtDeduction { get; set; }
        public decimal LwfDeduction { get; set; }
        public decimal AdvanceDeduction { get; set; }
        public decimal CanteenDeduction { get; set; }
        public string Status { get; set; } = "Pending"; // Processed | Pending | Not Assigned
        public List<PayrollComponentLineDto> Components { get; set; } = new();
    }

    public class PayrollOverviewDto
    {
        public int Month { get; set; }
        public int Year { get; set; }
        public int TotalEmployees { get; set; }
        public int ProcessedCount { get; set; }
        public int PendingCount { get; set; }
        public decimal TotalGrossSalary { get; set; }
        public decimal TotalEarnings { get; set; }
        public decimal TotalDeductions { get; set; }
        public decimal TotalNetSalary { get; set; }
        public bool IsVerified { get; set; }
        public string? VerifiedBy { get; set; }
        public DateTime? VerifiedAt { get; set; }
        public bool IsProcessed { get; set; }
        public string? ProcessedBy { get; set; }
        public DateTime? ProcessedAt { get; set; }
        public List<EmployeePayrollRowDto> Employees { get; set; } = new();
    }

    public class RunPayrollRequestDto
    {
        public int Month { get; set; }
        public int Year { get; set; }
    }

    public class PayrollVerificationApprovalDto
    {
        public int Month { get; set; }
        public int Year { get; set; }
        public string? Remarks { get; set; }
    }

    public class AttendanceIssueItemDto
    {
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string Issue { get; set; } = string.Empty;
    }

    public class PendingLeaveReviewItemDto
    {
        public int LeaveRequestId { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string LeaveTypeName { get; set; } = string.Empty;
        public DateTime FromDate { get; set; }
        public DateTime ToDate { get; set; }
        public decimal Days { get; set; }
        public string Reason { get; set; } = string.Empty;
    }

    public class PayrollVerificationSummaryDto
    {
        public int Month { get; set; }
        public int Year { get; set; }
        public bool IsVerified { get; set; }
        public string? VerifiedBy { get; set; }
        public DateTime? VerifiedAt { get; set; }
        public string? Remarks { get; set; }
        public int AttendanceIssuesCount { get; set; }
        public bool AttendanceReady { get; set; }
        public int PendingLeaveCount { get; set; }
        public bool LeaveReady { get; set; }
        public int PendingOutdoorDutyCount { get; set; }
        public List<AttendanceIssueItemDto> AttendanceIssues { get; set; } = new();
        public List<PendingLeaveReviewItemDto> PendingLeaves { get; set; } = new();
        public List<string> LwfWarnings { get; set; } = new();
        public List<string> Blockers { get; set; } = new();
    }

    public class PayrollRunHistoryDto
    {
        public int Id { get; set; }
        public int Month { get; set; }
        public int Year { get; set; }
        public bool IsVerified { get; set; }
        public bool IsProcessed { get; set; }
        public int TotalEmployees { get; set; }
        public decimal TotalGrossSalary { get; set; }
        public decimal TotalNetSalary { get; set; }
        public string? ProcessedBy { get; set; }
        public DateTime? ProcessedAt { get; set; }
    }

    // Payslip DTOs
    public class PayslipSummaryDto
    {
        public int Month { get; set; }
        public int Year { get; set; }
        public bool IsPayrollProcessed { get; set; }
        public int TotalProcessedEmployees { get; set; }
        public int PayslipsGenerated { get; set; }
        public int EmailsSent { get; set; }
        public int Downloads { get; set; }
    }

    public class PayslipListItemDto
    {
        public int PayslipId { get; set; }
        public int MonthlySalaryRecordId { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string DepartmentName { get; set; } = "-";
        public string DesignationName { get; set; } = "-";
        public int Month { get; set; }
        public int Year { get; set; }
        public string PayslipNumber { get; set; } = string.Empty;
        public decimal GrossSalary { get; set; }
        public decimal TotalEarnings { get; set; }
        public decimal TotalDeductions { get; set; }
        public decimal NetSalary { get; set; }
        public decimal PayableDays { get; set; }
        public decimal LopDays { get; set; }
        public DateTime GeneratedDate { get; set; }
        public int EmailSentCount { get; set; }
        public DateTime? LastEmailSentAt { get; set; }
        public int DownloadCount { get; set; }
        public DateTime? LastDownloadedAt { get; set; }
    }

    public class PayslipDetailDto : PayslipListItemDto
    {
        public string CompanyName { get; set; } = "iSQUARE Safety Equipments Pvt. Ltd.";
        public string CompanyAddress { get; set; } = string.Empty;
        public string CompanyPan { get; set; } = string.Empty;
        public string CompanyTan { get; set; } = string.Empty;
        public string? PanNumber { get; set; }
        public string? UanNumber { get; set; }
        public string? PfNumber { get; set; }
        public string? EsiNumber { get; set; }
        public string? BankAccountNumber { get; set; }
        public string? BankName { get; set; }
        public string WorkLocationName { get; set; } = "-";
        public DateTime? DateOfJoining { get; set; }
        public int TotalDaysInMonth { get; set; }
        public decimal PresentDays { get; set; }
        public decimal AbsentDays { get; set; }
        public decimal HalfDays { get; set; }
        public decimal PaidLeaveDays { get; set; }
        public decimal HolidayWeekOffDays { get; set; }
        public decimal OutdoorDutyDays { get; set; }
        public string OtHours { get; set; } = "0 Mins";
        public string TotalFineHours { get; set; } = "00:00 Hrs";
        public decimal PfDeduction { get; set; }
        public decimal PtDeduction { get; set; }
        public decimal LwfDeduction { get; set; }
        public decimal AdvanceDeduction { get; set; }
        public decimal CanteenDeduction { get; set; }
        public string NetPayInWords { get; set; } = string.Empty;
        public List<PayrollComponentLineDto> Earnings { get; set; } = new();
        public List<PayrollComponentLineDto> Deductions { get; set; } = new();
    }

    public class GenerateAllPayslipsRequestDto
    {
        public int Month { get; set; }
        public int Year { get; set; }
    }

    public class SendPayslipEmailRequestDto
    {
        public int PayslipId { get; set; }
        public string? RecipientEmail { get; set; }
        public string? Subject { get; set; }
        public string? PdfBase64 { get; set; }
    }
}

using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.Advance
{
    public class PagedResultDto<T>
    {
        public List<T> Items { get; set; } = new();
        public int TotalCount { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }
        public int TotalPages => PageSize > 0 ? (int)Math.Ceiling(TotalCount / (double)PageSize) : 1;
    }

    public class AdvanceFilterDto
    {
        public string? Search { get; set; }
        public string? Status { get; set; }
        public int? DepartmentId { get; set; }
        public int? EmployeeId { get; set; }
        public DateTime? FromDate { get; set; }
        public DateTime? ToDate { get; set; }
        public int? Month { get; set; }
        public int? Year { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 10;
    }

    public class CreateAdvanceRequestDto
    {
        [Range(0.01, 100000000)]
        public decimal RequestedAmount { get; set; }

        [Required]
        [MaxLength(1000)]
        public string Reason { get; set; } = string.Empty;

        [MaxLength(1000)]
        public string? EmployeeRemarks { get; set; }

        [Required]
        public string RequestedRepaymentType { get; set; } = "MonthlyInstallments";

        [Range(1, 120)]
        public int RequestedInstallments { get; set; } = 1;

        [Required]
        public string PreferredRepaymentMethod { get; set; } = "SalaryDeduction";
    }

    public class UpdateAdvanceRequestDto : CreateAdvanceRequestDto
    {
        public string? RowVersionBase64 { get; set; }
    }

    public class CancelAdvanceDto
    {
        [MaxLength(1000)]
        public string? Remarks { get; set; }
    }

    public class ApproveAdvanceDto
    {
        [Range(0.01, 100000000)]
        public decimal ApprovedAmount { get; set; }

        [Required]
        public string ApprovedRepaymentType { get; set; } = "MonthlyInstallments";

        [Range(1, 120)]
        public int ApprovedInstallments { get; set; } = 1;

        [Required]
        public string ApprovedRepaymentMethod { get; set; } = "SalaryDeduction";

        public DateTime? FirstDueDate { get; set; }

        [MaxLength(1000)]
        public string? HRRemarks { get; set; }

        public string? RowVersionBase64 { get; set; }
    }

    public class RejectAdvanceDto
    {
        [MaxLength(1000)]
        public string? HRRemarks { get; set; }

        public string? RowVersionBase64 { get; set; }
    }

    public class EmployeeTermsDecisionDto
    {
        [MaxLength(1000)]
        public string? Remarks { get; set; }

        public string? RowVersionBase64 { get; set; }
    }

    public class RecordDisbursementDto
    {
        [Range(0.01, 100000000)]
        public decimal Amount { get; set; }

        public DateTime PaymentDate { get; set; } = DateTime.UtcNow;

        [Required]
        public string PaymentMode { get; set; } = "BankTransfer";

        [MaxLength(150)]
        public string? TransactionReference { get; set; }

        [MaxLength(1000)]
        public string? Remarks { get; set; }

        [MaxLength(500)]
        public string? PaymentProofPath { get; set; }

        [MaxLength(100)]
        public string? IdempotencyKey { get; set; }
    }

    public class RecordRepaymentDto
    {
        [Range(0.01, 100000000)]
        public decimal Amount { get; set; }

        public DateTime RepaymentDate { get; set; } = DateTime.UtcNow;

        [Required]
        public string PaymentMode { get; set; } = "BankTransfer";

        [MaxLength(150)]
        public string? TransactionReference { get; set; }

        [MaxLength(1000)]
        public string? Remarks { get; set; }

        [MaxLength(500)]
        public string? PaymentProofPath { get; set; }

        [MaxLength(100)]
        public string? IdempotencyKey { get; set; }
    }

    public class ReversalRequestDto
    {
        [Required]
        [MaxLength(500)]
        public string Reason { get; set; } = string.Empty;
    }

    public class AdjustInstallmentItemDto
    {
        public int ID { get; set; }
        public DateTime DueDate { get; set; }
        [Range(0.01, 100000000)]
        public decimal ScheduledAmount { get; set; }
    }

    public class AdjustInstallmentsDto
    {
        public List<AdjustInstallmentItemDto> Installments { get; set; } = new();
        [MaxLength(1000)]
        public string? Remarks { get; set; }
    }

    public class AdvanceListItemDto
    {
        public int ID { get; set; }
        public string AdvanceCode { get; set; } = string.Empty;
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string DepartmentName { get; set; } = string.Empty;
        public DateTime RequestDate { get; set; }
        public decimal RequestedAmount { get; set; }
        public decimal? ApprovedAmount { get; set; }
        public decimal DisbursedAmount { get; set; }
        public decimal RepaidAmount { get; set; }
        public decimal OutstandingAmount { get; set; }
        public string RequestedRepaymentType { get; set; } = string.Empty;
        public int RequestedInstallments { get; set; }
        public string PreferredRepaymentMethod { get; set; } = string.Empty;
        public string? ApprovedRepaymentType { get; set; }
        public int? ApprovedInstallments { get; set; }
        public string? ApprovedRepaymentMethod { get; set; }
        public string Reason { get; set; } = string.Empty;
        public string? EmployeeRemarks { get; set; }
        public string? HRRemarks { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? ReviewedByName { get; set; }
        public DateTime? ReviewedDate { get; set; }
        public DateTime? EmployeeAcceptedDate { get; set; }
        public string? EmployeeAcceptanceRemarks { get; set; }
        public DateTime? ClosedDate { get; set; }
        public string? RowVersionBase64 { get; set; }
    }

    public class AdvanceDetailDto : AdvanceListItemDto
    {
        public List<AdvanceInstallmentDto> Installments { get; set; } = new();
        public List<AdvanceDisbursementDto> Disbursements { get; set; } = new();
        public List<AdvanceRepaymentDto> Repayments { get; set; } = new();
        public List<AdvanceAuditHistoryDto> AuditHistories { get; set; } = new();
    }

    public class AdvanceInstallmentDto
    {
        public int ID { get; set; }
        public int AdvanceID { get; set; }
        public int InstallmentNumber { get; set; }
        public int DueMonth { get; set; }
        public int DueYear { get; set; }
        public DateTime DueDate { get; set; }
        public decimal ScheduledAmount { get; set; }
        public decimal PaidAmount { get; set; }
        public decimal ReservedPayrollAmount { get; set; }
        public bool IsActive { get; set; }
        public string Status { get; set; } = string.Empty;
    }

    public class AdvanceDisbursementDto
    {
        public int ID { get; set; }
        public int AdvanceID { get; set; }
        public decimal Amount { get; set; }
        public DateTime PaymentDate { get; set; }
        public string PaymentMode { get; set; } = string.Empty;
        public string? TransactionReference { get; set; }
        public string? Remarks { get; set; }
        public string? PaymentProofPath { get; set; }
        public string? PaidByName { get; set; }
        public DateTime RecordedDate { get; set; }
        public bool IsReversal { get; set; }
        public int? ReversedDisbursementID { get; set; }
        public bool IsReversed { get; set; }
        public string? ReversalReason { get; set; }
    }

    public class AdvanceRepaymentDto
    {
        public int ID { get; set; }
        public int AdvanceID { get; set; }
        public string AdvanceCode { get; set; } = string.Empty;
        public int EmployeeID { get; set; }
        public string EmployeeName { get; set; } = string.Empty;
        public decimal Amount { get; set; }
        public DateTime RepaymentDate { get; set; }
        public string RepaymentSource { get; set; } = string.Empty;
        public string? PaymentMode { get; set; }
        public string? TransactionReference { get; set; }
        public string? Remarks { get; set; }
        public string? PaymentProofPath { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? ReceivedByName { get; set; }
        public DateTime CreatedDate { get; set; }
        public bool IsReversal { get; set; }
        public int? ReversedRepaymentID { get; set; }
        public bool IsReversed { get; set; }
        public string? ReversalReason { get; set; }
    }

    public class AdvanceAuditHistoryDto
    {
        public int ID { get; set; }
        public int AdvanceID { get; set; }
        public string Action { get; set; } = string.Empty;
        public string? PreviousStatus { get; set; }
        public string? NewStatus { get; set; }
        public decimal? PreviousOutstanding { get; set; }
        public decimal? NewOutstanding { get; set; }
        public string? Remarks { get; set; }
        public int? RelatedTransactionID { get; set; }
        public string? RelatedTransactionType { get; set; }
        public string? PerformedByName { get; set; }
        public DateTime PerformedDate { get; set; }
    }

    public class EmployeeAdvanceSummaryDto
    {
        public int EmployeeID { get; set; }
        public int ActiveCount { get; set; }
        public int PendingCount { get; set; }
        public int ClosedCount { get; set; }
        public decimal TotalDisbursed { get; set; }
        public decimal TotalRepaid { get; set; }
        public decimal TotalOutstanding { get; set; }
    }

    public class AdvanceDashboardStatsDto
    {
        public int TotalRequests { get; set; }
        public int PendingRequests { get; set; }
        public int AwaitingAcceptanceCount { get; set; }
        public int ApprovedPendingDisbursement { get; set; }
        public int ActiveAdvances { get; set; }
        public int ClosedAdvances { get; set; }
        public decimal TotalDisbursedAmount { get; set; }
        public decimal TotalRepaidAmount { get; set; }
        public decimal TotalOutstandingAmount { get; set; }
    }
}


using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace MindAxis.DTO.ExpenseClaim
{
    // Document Response DTO
    public class ExpenseClaimDocumentDto
    {
        public int ID { get; set; }
        public int ExpenseClaimDetailID { get; set; }
        public string OriginalFileName { get; set; } = string.Empty;
        public string ContentType { get; set; } = string.Empty;
        public long FileSizeBytes { get; set; }
        public DateTime UploadedDate { get; set; }
    }

    // Expense Detail Response DTO
    public class ExpenseClaimDetailDto
    {
        public int ID { get; set; }
        public int ExpenseClaimID { get; set; }
        public int ExpenseTypeID { get; set; }
        public string ExpenseTypeName { get; set; } = string.Empty;
        public decimal Amount { get; set; }
        public string? Remarks { get; set; }

        public List<ExpenseClaimDocumentDto> Documents { get; set; } = new();
    }

    // Main Expense Claim Response DTO
    public class ExpenseClaimDto
    {
        public int ID { get; set; }
        public string ClaimCode { get; set; } = string.Empty;

        public int EmployeeID { get; set; }
        public string EmployeeName { get; set; } = string.Empty;
        public string EmployeeCode { get; set; } = string.Empty;
        public string? DepartmentName { get; set; }

        public string ClaimTitle { get; set; } = string.Empty;
        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }
        public string? Purpose { get; set; }

        public decimal TotalAmount { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime SubmittedDate { get; set; }

        public int? ApprovedByEmployeeID { get; set; }
        public string? ApprovedByName { get; set; }
        public string? ApprovedByRole { get; set; }
        public DateTime? ApprovedDate { get; set; }
        public string? ApprovalRemarks { get; set; }

        public int? RejectedByEmployeeID { get; set; }
        public string? RejectedByName { get; set; }
        public string? RejectedByRole { get; set; }
        public DateTime? RejectedDate { get; set; }
        public string? RejectionReason { get; set; }

        public int? PaidByEmployeeID { get; set; }
        public string? PaidByName { get; set; }
        public DateTime? PaidDate { get; set; }
        public string? PaidByRole { get; set; }

        public string? PaymentReference { get; set; }
        public string? PaymentRemarks { get; set; }

        public string RowVersionBase64 { get; set; } = string.Empty;

        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
        public bool IsDeleted { get; set; }

        public List<ExpenseClaimDetailDto> Details { get; set; } = new();
    }

    // Create / Update Expense Detail DTO
    public class CreateExpenseClaimDetailDto
    {
        public int? ID { get; set; }

        [Required(ErrorMessage = "Expense type is required.")]
        [Range(1, int.MaxValue,
            ErrorMessage = "Please select a valid expense type.")]
        public int ExpenseTypeID { get; set; }

        [Required(ErrorMessage = "Expense amount is required.")]
        [Range(typeof(decimal), "0.01",
            "79228162514264337593543950335",
            ErrorMessage = "Expense amount must be greater than zero.")]
        public decimal Amount { get; set; }

        [MaxLength(500,
            ErrorMessage = "Remarks cannot exceed 500 characters.")]
        public string? Remarks { get; set; }

        public List<int>? KeepDocumentIds { get; set; }

        public List<IFormFile>? Files { get; set; }
    }

    // Create / Update Expense Claim DTO
    public class CreateExpenseClaimDto
    {
        [Required(ErrorMessage = "Claim title is required.")]
        [MaxLength(150,
            ErrorMessage = "Claim title cannot exceed 150 characters.")]
        public string ClaimTitle { get; set; } = string.Empty;

        [Required(ErrorMessage = "Start date is required.")]
        public DateTime StartDate { get; set; }

        [Required(ErrorMessage = "End date is required.")]
        public DateTime EndDate { get; set; }

        [MaxLength(500,
            ErrorMessage = "Purpose cannot exceed 500 characters.")]
        public string? Purpose { get; set; }

        public string? RowVersionBase64 { get; set; }

        [Required(ErrorMessage = "At least one expense item is required.")]
        [MinLength(1,
            ErrorMessage = "At least one expense item is required.")]
        public List<CreateExpenseClaimDetailDto> Details { get; set; } = new();
    }

    // Approve / Reject DTO
    public class ExpenseClaimDecisionDto
    {
        [MaxLength(500,
            ErrorMessage = "Remarks cannot exceed 500 characters.")]
        public string? Remarks { get; set; }

        [Required(ErrorMessage = "Concurrency token is required.")]
        public string RowVersionBase64 { get; set; } = string.Empty;
    }

    // Payment DTO
    public class PayExpenseClaimDto
    {
        [Required(ErrorMessage = "Payment date is required.")]
        public DateTime PaymentDate { get; set; }

        [MaxLength(150,
            ErrorMessage = "Payment reference cannot exceed 150 characters.")]
        public string? PaymentReference { get; set; }

        [MaxLength(500,
            ErrorMessage = "Payment remarks cannot exceed 500 characters.")]
        public string? PaymentRemarks { get; set; }

        [MaxLength(100)]
        public string? IdempotencyKey { get; set; }

        [Required(ErrorMessage = "Concurrency token is required.")]
        public string RowVersionBase64 { get; set; } = string.Empty;
    }

    // Dashboard Summary DTO
    public class ExpenseClaimSummaryDto
    {
        public int TotalClaims { get; set; }
        public decimal TotalAmount { get; set; }

        public int PendingClaims { get; set; }
        public decimal PendingAmount { get; set; }

        public int ApprovedUnpaidClaims { get; set; }
        public decimal ApprovedUnpaidAmount { get; set; }

        public int PaidClaims { get; set; }
        public decimal PaidAmount { get; set; }
    }

    // Pagination DTO
    public class ExpenseClaimPagedResultDto<T>
    {
        public List<T> Items { get; set; } = new();
        public int TotalCount { get; set; }
        public int PageNumber { get; set; }
        public int PageSize { get; set; }
    }

    // Bulk Action DTO
    public class BulkActionDto
    {
        [Required]
        [MinLength(1, ErrorMessage = "Select at least one claim.")]
        public List<int> ClaimIds { get; set; } = new();
    }

    // Report Filter DTO
    public class GenerateReportDto
    {
        [Required]
        public DateTime StartDate { get; set; }

        [Required]
        public DateTime EndDate { get; set; }
    }
}

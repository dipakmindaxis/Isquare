using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_Advance")]
    public class Advance
    {
        [Key]
        public int ID { get; set; }

        [Required]
        [MaxLength(50)]
        public string AdvanceCode { get; set; } = string.Empty;

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee? Employee { get; set; }

        public DateTime RequestDate { get; set; } = DateTime.UtcNow;

        [Column(TypeName = "decimal(18,2)")]
        public decimal RequestedAmount { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal? ApprovedAmount { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal DisbursedAmount { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal RepaidAmount { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal OutstandingAmount { get; set; }

        [Required]
        [MaxLength(1000)]
        public string Reason { get; set; } = string.Empty;

        [MaxLength(1000)]
        public string? EmployeeRemarks { get; set; }

        [Required]
        [MaxLength(40)]
        public string RequestedRepaymentType { get; set; } = AdvanceConstants.RepaymentTypes.MonthlyInstallments;

        public int RequestedInstallments { get; set; } = 1;

        [Required]
        [MaxLength(40)]
        public string PreferredRepaymentMethod { get; set; } = AdvanceConstants.RepaymentMethods.SalaryDeduction;

        [MaxLength(40)]
        public string? ApprovedRepaymentType { get; set; }

        public int? ApprovedInstallments { get; set; }

        [MaxLength(40)]
        public string? ApprovedRepaymentMethod { get; set; }

        [Required]
        [MaxLength(40)]
        public string Status { get; set; } = AdvanceConstants.Statuses.Pending;

        public int? ReviewedByEmployeeID { get; set; }

        [MaxLength(450)]
        public string? ReviewedByUserID { get; set; }

        public DateTime? ReviewedDate { get; set; }

        [MaxLength(1000)]
        public string? HRRemarks { get; set; }

        public DateTime? EmployeeAcceptedDate { get; set; }

        [MaxLength(1000)]
        public string? EmployeeAcceptanceRemarks { get; set; }

        public DateTime? ClosedDate { get; set; }

        [MaxLength(450)]
        public string? CreatedBy { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        [MaxLength(450)]
        public string? UpdatedBy { get; set; }

        public DateTime? UpdatedDate { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }

        [Timestamp]
        public byte[] RowVersion { get; set; } = Array.Empty<byte>();

        public virtual ICollection<AdvanceInstallment> Installments { get; set; } = new List<AdvanceInstallment>();
        public virtual ICollection<AdvanceDisbursement> Disbursements { get; set; } = new List<AdvanceDisbursement>();
        public virtual ICollection<AdvanceRepayment> Repayments { get; set; } = new List<AdvanceRepayment>();
        public virtual ICollection<AdvanceAuditHistory> AuditHistories { get; set; } = new List<AdvanceAuditHistory>();
    }

    [Table("tbl_AdvanceInstallment")]
    public class AdvanceInstallment
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int AdvanceID { get; set; }

        [ForeignKey(nameof(AdvanceID))]
        public virtual Advance? Advance { get; set; }

        public int InstallmentNumber { get; set; }

        public int DueMonth { get; set; }

        public int DueYear { get; set; }

        [Column(TypeName = "date")]
        public DateTime DueDate { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal ScheduledAmount { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal PaidAmount { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal ReservedPayrollAmount { get; set; }

        public bool IsActive { get; set; }

        [Required]
        [MaxLength(30)]
        public string Status { get; set; } = AdvanceConstants.InstallmentStatuses.Scheduled;

        public DateTime? LastReminder3DaySentAt { get; set; }

        public DateTime? LastReminderDueDateSentAt { get; set; }

        [Timestamp]
        public byte[] RowVersion { get; set; } = Array.Empty<byte>();
    }

    [Table("tbl_AdvanceDisbursement")]
    public class AdvanceDisbursement
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int AdvanceID { get; set; }

        [ForeignKey(nameof(AdvanceID))]
        public virtual Advance? Advance { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal Amount { get; set; }

        public DateTime PaymentDate { get; set; }

        [Required]
        [MaxLength(30)]
        public string PaymentMode { get; set; } = AdvanceConstants.PaymentModes.BankTransfer;

        [MaxLength(150)]
        public string? TransactionReference { get; set; }

        [MaxLength(1000)]
        public string? Remarks { get; set; }

        [MaxLength(500)]
        public string? PaymentProofPath { get; set; }

        public int? PaidByEmployeeID { get; set; }

        [MaxLength(450)]
        public string? PaidByUserID { get; set; }

        public DateTime RecordedDate { get; set; } = DateTime.UtcNow;

        public bool IsReversal { get; set; }

        public int? ReversedDisbursementID { get; set; }

        public bool IsReversed { get; set; }

        [MaxLength(500)]
        public string? ReversalReason { get; set; }

        [MaxLength(100)]
        public string? IdempotencyKey { get; set; }
    }

    [Table("tbl_AdvanceRepayment")]
    public class AdvanceRepayment
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int AdvanceID { get; set; }

        [ForeignKey(nameof(AdvanceID))]
        public virtual Advance? Advance { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee? Employee { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal Amount { get; set; }

        public DateTime RepaymentDate { get; set; }

        [Required]
        [MaxLength(30)]
        public string RepaymentSource { get; set; } = AdvanceConstants.RepaymentSources.ManualPayment;

        [MaxLength(30)]
        public string? PaymentMode { get; set; }

        [MaxLength(150)]
        public string? TransactionReference { get; set; }

        [MaxLength(1000)]
        public string? Remarks { get; set; }

        [MaxLength(500)]
        public string? PaymentProofPath { get; set; }

        public int? PayrollRunID { get; set; }

        public int? MonthlySalaryRecordID { get; set; }

        [Required]
        [MaxLength(30)]
        public string Status { get; set; } = AdvanceConstants.TransactionStatuses.Confirmed;

        public int? ReceivedByEmployeeID { get; set; }

        [MaxLength(450)]
        public string? ReceivedByUserID { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        public bool IsReversal { get; set; }

        public int? ReversedRepaymentID { get; set; }

        public bool IsReversed { get; set; }

        [MaxLength(500)]
        public string? ReversalReason { get; set; }

        [MaxLength(100)]
        public string? IdempotencyKey { get; set; }

        public virtual ICollection<AdvanceRepaymentAllocation> Allocations { get; set; } = new List<AdvanceRepaymentAllocation>();
    }

    [Table("tbl_AdvanceRepaymentAllocation")]
    public class AdvanceRepaymentAllocation
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int AdvanceRepaymentID { get; set; }

        [ForeignKey(nameof(AdvanceRepaymentID))]
        public virtual AdvanceRepayment? AdvanceRepayment { get; set; }

        [Required]
        public int AdvanceInstallmentID { get; set; }

        [ForeignKey(nameof(AdvanceInstallmentID))]
        public virtual AdvanceInstallment? AdvanceInstallment { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal AllocatedAmount { get; set; }

        public bool IsReversal { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;
    }

    [Table("tbl_AdvanceSettings")]
    public class AdvanceSettings
    {
        [Key]
        public int ID { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal? MaximumAdvanceAmount { get; set; }

        public bool AllowMultipleAdvances { get; set; } = true;

        public int MaximumInstallments { get; set; } = 24;

        [Column(TypeName = "decimal(5,2)")]
        public decimal InterestRate { get; set; }

        public bool AllowManualRepayment { get; set; } = true;

        public bool AllowSalaryDeduction { get; set; } = true;

        public bool AllowPartialRepayment { get; set; } = true;

        public bool AllowEarlySettlement { get; set; } = true;

        public bool RequireApprovalRemark { get; set; }

        public bool RequireRejectionRemark { get; set; } = true;

        public bool RequireEmployeeAcceptanceForPartialApproval { get; set; } = true;

        [Column(TypeName = "decimal(5,2)")]
        public decimal? SalaryDeductionPercentage { get; set; }

        public int ReminderDaysBeforeDue { get; set; } = 3;

        public bool EnableDueDateReminder { get; set; } = true;

        public bool EnableInAppNotifications { get; set; } = true;

        public bool EnableEmailNotifications { get; set; }

        [MaxLength(450)]
        public string? UpdatedBy { get; set; }

        public DateTime? UpdatedDate { get; set; }

        [Timestamp]
        public byte[] RowVersion { get; set; } = Array.Empty<byte>();
    }

    [Table("tbl_AdvanceAuditHistory")]
    public class AdvanceAuditHistory
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int AdvanceID { get; set; }

        [ForeignKey(nameof(AdvanceID))]
        public virtual Advance? Advance { get; set; }

        [Required]
        [MaxLength(60)]
        public string Action { get; set; } = string.Empty;

        [MaxLength(40)]
        public string? PreviousStatus { get; set; }

        [MaxLength(40)]
        public string? NewStatus { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal? PreviousOutstanding { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal? NewOutstanding { get; set; }

        [MaxLength(1000)]
        public string? Remarks { get; set; }

        public int? RelatedTransactionID { get; set; }

        [MaxLength(50)]
        public string? RelatedTransactionType { get; set; }

        public int? PerformedByEmployeeID { get; set; }

        [MaxLength(450)]
        public string? PerformedByUserID { get; set; }

        public DateTime PerformedDate { get; set; } = DateTime.UtcNow;
    }

    [Table("tbl_EmployeeExitAdvanceReview")]
    public class EmployeeExitAdvanceReview
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee? Employee { get; set; }

        public int? ReviewedByEmployeeID { get; set; }

        [MaxLength(450)]
        public string? ReviewedByUserID { get; set; }

        public DateTime ReviewDate { get; set; } = DateTime.UtcNow;

        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalOutstandingAtExit { get; set; }

        [Required]
        [MaxLength(100)]
        public string Decision { get; set; } = string.Empty;

        [MaxLength(1000)]
        public string? Remarks { get; set; }
    }
}

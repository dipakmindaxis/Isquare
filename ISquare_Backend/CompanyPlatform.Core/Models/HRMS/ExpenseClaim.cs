
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using CompanyPlatform.Core.Models.CRM.Employee;

namespace CompanyPlatform.Core.Models.HRMS
{
    public static class ExpenseClaimStatuses
    {
        public const string Pending = "Pending";
        public const string Approved = "Approved";
        public const string Rejected = "Rejected";
        public const string Paid = "Paid";
    }

    [Table("tbl_ExpenseClaim")]
    public class ExpenseClaim
    {
        [Key]
        public int ID { get; set; }

        [Required]
        [MaxLength(30)]
        public string ClaimCode { get; set; } = string.Empty;

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee Employee { get; set; } = null!;

        [Required]
        [MaxLength(150)]
        public string ClaimTitle { get; set; } = string.Empty;

        [Column(TypeName = "date")]
        public DateTime StartDate { get; set; }

        [Column(TypeName = "date")]
        public DateTime EndDate { get; set; }

        [MaxLength(500)]
        public string? Purpose { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalAmount { get; set; }

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = ExpenseClaimStatuses.Pending;

        public DateTime SubmittedDate { get; set; } = DateTime.UtcNow;

        public int? ApprovedByEmployeeID { get; set; }

        [ForeignKey(nameof(ApprovedByEmployeeID))]
        public virtual Employee? ApprovedByEmployee { get; set; }

        [MaxLength(50)]
        public string? ApprovedByRole { get; set; }

        [MaxLength(450)]
        public string? ApprovedByUserID { get; set; }

        public DateTime? ApprovedDate { get; set; }

        [MaxLength(500)]
        public string? ApprovalRemarks { get; set; }

        public int? RejectedByEmployeeID { get; set; }

        [ForeignKey(nameof(RejectedByEmployeeID))]
        public virtual Employee? RejectedByEmployee { get; set; }

        [MaxLength(450)]
        public string? RejectedByUserID { get; set; }

        public DateTime? RejectedDate { get; set; }

        [MaxLength(500)]
        public string? RejectionReason { get; set; }

        public int? PaidByEmployeeID { get; set; }

        [ForeignKey(nameof(PaidByEmployeeID))]
        public virtual Employee? PaidByEmployee { get; set; }

        [MaxLength(450)]
        public string? PaidByUserID { get; set; }
        [MaxLength(50)]
        public string? PaidByRole { get; set; }

        [Column(TypeName = "date")]
        public DateTime? PaidDate { get; set; }

        public string? RejectedByRole { get; set; }

        [MaxLength(150)]
        public string? PaymentReference { get; set; }

        [MaxLength(500)]
        public string? PaymentRemarks { get; set; }

        [MaxLength(100)]
        public string? PaymentIdempotencyKey { get; set; }

        public int? CreatedBy { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        public int? UpdatedBy { get; set; }

        public DateTime? UpdatedDate { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; } = false;

        [Timestamp]
        public byte[] RowVersion { get; set; } = Array.Empty<byte>();

        public virtual ICollection<ExpenseClaimDetail> Details
        { get; set; } = new List<ExpenseClaimDetail>();
    }

    [Table("tbl_ExpenseClaimDetail")]
    public class ExpenseClaimDetail
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int ExpenseClaimID { get; set; }

        [ForeignKey(nameof(ExpenseClaimID))]
        public virtual ExpenseClaim ExpenseClaim { get; set; } = null!;

        [Required]
        public int ExpenseTypeID { get; set; }

        [ForeignKey(nameof(ExpenseTypeID))]
        public virtual ExpenseType ExpenseType { get; set; } = null!;

        [Required]
        [MaxLength(150)]
        public string ExpenseTypeNameSnapshot { get; set; } = string.Empty;

        [Column(TypeName = "decimal(18,2)")]
        public decimal Amount { get; set; }

        [MaxLength(500)]
        public string? Remarks { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; } = false;

        public virtual ICollection<ExpenseClaimDocument> Documents
        { get; set; } = new List<ExpenseClaimDocument>();
    }

    [Table("tbl_ExpenseClaimDocument")]
    public class ExpenseClaimDocument
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int ExpenseClaimDetailID { get; set; }

        [ForeignKey(nameof(ExpenseClaimDetailID))]
        public virtual ExpenseClaimDetail ExpenseClaimDetail { get; set; }
            = null!;

        [Required]
        [MaxLength(255)]
        public string OriginalFileName { get; set; } = string.Empty;

        [Required]
        [MaxLength(500)]
        public string StoredRelativePath { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string ContentType { get; set; } = string.Empty;

        [Required]
        public long FileSizeBytes { get; set; }

        public DateTime UploadedDate { get; set; } = DateTime.UtcNow;

        [DefaultValue(false)]
        public bool IsDeleted { get; set; } = false;

   
        
    }
}

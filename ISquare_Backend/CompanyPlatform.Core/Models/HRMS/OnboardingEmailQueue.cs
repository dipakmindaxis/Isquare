using CompanyPlatform.Core.Models.CRM.Employee;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_OnboardingEmailQueue")]
    public class OnboardingEmailQueue
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int OnboardingID { get; set; }

        [ForeignKey(nameof(OnboardingID))]
        public virtual Onboarding? Onboarding { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee? Employee { get; set; }

        [Required]
        [MaxLength(200)]
        public string RecipientEmail { get; set; } = string.Empty;

        [Required]
        [MaxLength(300)]
        public string EmailSubject { get; set; } = string.Empty;

        [Required]
        [Column(TypeName = "nvarchar(max)")]
        public string EmailBody { get; set; } = string.Empty;

        [Required]
        [MaxLength(30)]
        public string EmailStatus { get; set; } = "Pending";

        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedDate { get; set; }

        public DateTime? SentDate { get; set; }

        public int? SentBy { get; set; }

        [ForeignKey(nameof(SentBy))]
        public virtual Employee? SentByEmployee { get; set; }

        [MaxLength(1000)]
        public string? ErrorMessage { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }
    }
}

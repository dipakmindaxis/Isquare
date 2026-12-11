
using CompanyPlatform.Core.Models.CRM.Employee;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_Onboarding")]
    public class Onboarding
    {
        [Key]
        public int ID { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee Employee { get; set; }

        [Required]
        public DateTime JoiningDate { get; set; }

        public DateTime? OfferAcceptedDate { get; set; }

        public DateTime? ProbationEndDate { get; set; }

        [Required]
        public string Status { get; set; } = "Pending";
        /*
            Pending
            In Progress
            Completed
            Cancelled
        */

        // Progress Percentage
        public int Progress { get; set; } = 0;

        // HR Remarks
        [Column(TypeName = "nvarchar(max)")]
        public string? Remarks { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.Now;

        public DateTime? UpdatedDate { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }

        public virtual ICollection<EmployeeOnboardingChecklist> ChecklistItems { get; set; } = new List<EmployeeOnboardingChecklist>();
    }
}

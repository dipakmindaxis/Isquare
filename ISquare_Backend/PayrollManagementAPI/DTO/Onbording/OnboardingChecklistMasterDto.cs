
using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.Onboarding
{
    public class OnboardingChecklistMasterDto
    {
        public int ID { get; set; }
        public string ChecklistName { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string? Description { get; set; }
        public bool IsMandatory { get; set; }
        public bool RequiresDocument { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class CreateUpdateOnboardingChecklistMasterDto
    {
        [Required(ErrorMessage = "Checklist Name is required.")]
        [StringLength(150, MinimumLength = 2, ErrorMessage = "Checklist Name must be between 2 and 150 characters.")]
        public string ChecklistName { get; set; } = string.Empty;

        [Required(ErrorMessage = "Category / Section is required.")]
        [StringLength(150, MinimumLength = 2, ErrorMessage = "Category / Section must be between 2 and 150 characters.")]
        public string Category { get; set; } = string.Empty;

        [StringLength(500, ErrorMessage = "Description cannot exceed 500 characters.")]
        public string? Description { get; set; }

        public bool IsMandatory { get; set; } = true;

        public bool RequiresDocument { get; set; } = false;

        public bool IsActive { get; set; } = true;
    }
}

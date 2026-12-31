using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.ExitChecklistMaster
{
    // Get / List / Response DTO
    public class ExitChecklistMasterDto
    {
        public int Id { get; set; }

        [Required]
        [MaxLength(200)]
        public string ChecklistName { get; set; } = string.Empty;

        public string? Description { get; set; }

        public bool IsMandatory { get; set; } = false;

        public bool IsActive { get; set; } = true;
    }

    // Create DTO
    public class CreateExitChecklistMasterDto
    {
        [Required]
        [MaxLength(200)]
        public string ChecklistName { get; set; } = string.Empty;

        public string? Description { get; set; }

        public bool IsMandatory { get; set; } = false;

        public bool IsActive { get; set; } = true;
    }
}
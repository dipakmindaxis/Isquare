using System.ComponentModel.DataAnnotations;

namespace CompanyPlatform.CRM.DTO
{
    public class SectorResponseDto
    {
        public int SectorId { get; set; }
        public string SectorName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int? SortOrder { get; set; }
        public bool IsActive { get; set; }
        public bool IsDeleted { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public int CategoryCount { get; set; }
    }

    public class SectorCreateDto
    {
        [Required(ErrorMessage = "Sector Name is required.")]
        [StringLength(150, ErrorMessage = "Sector Name cannot exceed 150 characters.")]
        public string SectorName { get; set; } = string.Empty;

        [StringLength(500, ErrorMessage = "Description cannot exceed 500 characters.")]
        public string? Description { get; set; }

        public int? SortOrder { get; set; }

        public bool IsActive { get; set; } = true;
    }

    public class SectorUpdateDto
    {
        [Required(ErrorMessage = "Sector Name is required.")]
        [StringLength(150, ErrorMessage = "Sector Name cannot exceed 150 characters.")]
        public string SectorName { get; set; } = string.Empty;

        [StringLength(500, ErrorMessage = "Description cannot exceed 500 characters.")]
        public string? Description { get; set; }

        public int? SortOrder { get; set; }

        public bool IsActive { get; set; }
    }
}

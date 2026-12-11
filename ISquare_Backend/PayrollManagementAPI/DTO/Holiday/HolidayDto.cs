using System.ComponentModel.DataAnnotations;
using System.ComponentModel;

namespace PayrollManagementAPI.DTO.Holiday
{
    public class HolidayDto
    {
        [Key]
        public int Id { get; set; }

        [Required(ErrorMessage = "Holiday date is required.")]
        public DateTime Date { get; set; }

        [Required(ErrorMessage = "Holiday description is required.")]
        [StringLength(100, MinimumLength = 2, ErrorMessage = "Description must be between 2 and 100 characters.")]
        public string Description { get; set; } = string.Empty;

        public int Year { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }
    }
}
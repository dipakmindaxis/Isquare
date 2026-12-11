using System.ComponentModel.DataAnnotations;

namespace MindAxis.DTO.ExpenseClaim
{
    public class GenerateReportDto
    {
        [Required]
        public DateTime StartDate { get; set; }

        [Required]
        public DateTime EndDate { get; set; }
    }
}

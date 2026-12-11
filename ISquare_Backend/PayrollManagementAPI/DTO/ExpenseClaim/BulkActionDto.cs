using System.ComponentModel.DataAnnotations;

namespace MindAxis.DTO.ExpenseClaim
{
    public class BulkActionDto
    {
        [Required]
        public List<int> ClaimIds { get; set; }
    }
}

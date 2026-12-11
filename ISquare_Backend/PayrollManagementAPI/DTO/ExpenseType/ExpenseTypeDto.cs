using System.ComponentModel;
using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.ExpenseType
{
    public class ExpenseTypeDto
    {
        [Key]
        public int Id { get; set; }

        [Required(ErrorMessage = "Expense Type Name is required.")]
        [StringLength(150, MinimumLength = 2, ErrorMessage = "Expense Type Name must be between 2 and 150 characters.")]
        public string ExpenseTypeName { get; set; } = string.Empty;


        [DefaultValue(false)]
        public bool IsDeleted { get; set; }


    }
}

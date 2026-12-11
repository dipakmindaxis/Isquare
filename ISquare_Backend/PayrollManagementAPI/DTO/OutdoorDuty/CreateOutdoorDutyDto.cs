using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.OutdoorDuty
{
    public class CreateOutdoorDutyDto
    {
        [Required(ErrorMessage = "From Date is required.")]
        public DateTime? FromDate { get; set; }

        [Required(ErrorMessage = "To Date is required.")]
        public DateTime? ToDate { get; set; }

        [Required]
        [StringLength(500)]
        public string Description { get; set; }
    }
}

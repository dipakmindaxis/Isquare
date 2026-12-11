using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.IncomeTaxSlab
{
    public class UpdateIncomeTaxSlabDto
    {
        [Required(ErrorMessage = "From Amount is required.")]
        public decimal? FromAmount { get; set; }

        public decimal? ToAmount { get; set; }

        [Required(ErrorMessage = "Rate is required.")]
        public decimal? Rate { get; set; }

        public string? RowVersion { get; set; }
    }
}


using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.AssetMaster
{
    public class UpdateAssetStatusDto
    {
        [Required(ErrorMessage = "Asset status is required.")]
        [MaxLength(30, ErrorMessage = "Status cannot exceed 30 characters.")]
        public string Status { get; set; } = string.Empty;

        [Required(ErrorMessage = "Remarks or reason is required for status changes.")]
        [MaxLength(1000, ErrorMessage = "Remarks cannot exceed 1000 characters.")]
        public string Remarks { get; set; } = string.Empty;
    }
}


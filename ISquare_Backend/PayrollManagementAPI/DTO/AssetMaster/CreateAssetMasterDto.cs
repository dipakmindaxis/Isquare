using System;
using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.AssetMaster
{
    public class CreateAssetMasterDto
    {
        [Required(ErrorMessage = "Asset name is required.")]
        [MaxLength(200, ErrorMessage = "Asset name cannot exceed 200 characters.")]
        public string AssetName { get; set; } = string.Empty;

        [Required(ErrorMessage = "Category is required.")]
        [MaxLength(100, ErrorMessage = "Category cannot exceed 100 characters.")]
        public string Category { get; set; } = string.Empty;

        [MaxLength(100, ErrorMessage = "Brand cannot exceed 100 characters.")]
        public string? Brand { get; set; }

        [MaxLength(100, ErrorMessage = "Model cannot exceed 100 characters.")]
        public string? Model { get; set; }

        [MaxLength(100, ErrorMessage = "Serial number cannot exceed 100 characters.")]
        public string? SerialNumber { get; set; }

        public DateTime? PurchaseDate { get; set; }

        public DateTime? WarrantyExpiryDate { get; set; }

        [MaxLength(2000, ErrorMessage = "Remarks cannot exceed 2000 characters.")]
        public string? Remarks { get; set; }
    }
}


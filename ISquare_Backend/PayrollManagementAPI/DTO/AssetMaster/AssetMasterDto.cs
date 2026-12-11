using System;

namespace PayrollManagementAPI.DTO.AssetMaster
{
    public class CurrentAssetAllocationDto
    {
        public int EmployeeAssetID { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public DateTime AllocationDate { get; set; }
        public DateTime? ExpectedReturnDate { get; set; }
        public string AllocationStatus { get; set; } = string.Empty;
    }

    public class AssetMasterDto
    {
        public int AssetID { get; set; }
        public string AssetCode { get; set; } = string.Empty;
        public string AssetName { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string? Brand { get; set; }
        public string? Model { get; set; }
        public string? SerialNumber { get; set; }
        public DateTime? PurchaseDate { get; set; }
        public DateTime? WarrantyExpiryDate { get; set; }
        public string AssetStatus { get; set; } = string.Empty;
        public string? Remarks { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
        public CurrentAssetAllocationDto? CurrentAllocation { get; set; }
    }
}


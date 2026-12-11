using System;
using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.EmployeeAsset
{
    public class CreateEmployeeAssetDto
    {
        [Required(ErrorMessage = "Employee ID is required.")]
        [Range(1, int.MaxValue, ErrorMessage = "Valid Employee ID is required.")]
        public int EmployeeID { get; set; }

        [Required(ErrorMessage = "Asset ID is required.")]
        [Range(1, int.MaxValue, ErrorMessage = "Valid Asset ID is required.")]
        public int AssetID { get; set; }

        [Required(ErrorMessage = "Allocation Date is required.")]
        public DateTime? AllocationDate { get; set; }

        public DateTime? ExpectedReturnDate { get; set; }

        [MaxLength(2000, ErrorMessage = "Remarks cannot exceed 2000 characters.")]
        public string? Remarks { get; set; }
    }

    public class ReturnEmployeeAssetDto
    {
        [Required(ErrorMessage = "Actual Return Date is required.")]
        public DateTime? ActualReturnDate { get; set; }

        [Required(ErrorMessage = "Return condition/outcome is required.")]
        [MaxLength(30, ErrorMessage = "Return condition cannot exceed 30 characters.")]
        public string ReturnCondition { get; set; } = string.Empty;
        /*
            Available (or Good)
            Under Repair (or Damaged)
        */

        [MaxLength(2000, ErrorMessage = "Return remarks cannot exceed 2000 characters.")]
        public string? ReturnRemarks { get; set; }
    }

    public class CloseLostEmployeeAssetDto
    {
        [Required(ErrorMessage = "Closure Date is required.")]
        public DateTime? ClosureDate { get; set; }

        [Required(ErrorMessage = "Loss reason is required.")]
        [MaxLength(1000, ErrorMessage = "Loss reason cannot exceed 1000 characters.")]
        public string LossReason { get; set; } = string.Empty;
    }

    public class EmployeeAssetDto
    {
        public int EmployeeAssetID { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string EmployeeName { get; set; } = string.Empty;
        public string? DepartmentName { get; set; }

        public int AssetID { get; set; }
        public string AssetCode { get; set; } = string.Empty;
        public string AssetName { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string? Brand { get; set; }
        public string? Model { get; set; }
        public string? SerialNumber { get; set; }
        public string CurrentAssetStatus { get; set; } = string.Empty;

        public DateTime AllocationDate { get; set; }
        public DateTime? ExpectedReturnDate { get; set; }
        public DateTime? ActualReturnDate { get; set; }
        public DateTime? ClosureDate { get; set; }

        public string AllocationStatus { get; set; } = string.Empty;
        public string? ReturnCondition { get; set; }

        public string? Remarks { get; set; }
        public string? ReturnRemarks { get; set; }
        public string? LossReason { get; set; }

        public string? AssignedByName { get; set; }
        public string? ReturnedByName { get; set; }

        public bool IsOverdue { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class MyEmployeeAssetDto
    {
        public int EmployeeAssetID { get; set; }
        public int AssetID { get; set; }
        public string AssetCode { get; set; } = string.Empty;
        public string AssetName { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string? Brand { get; set; }
        public string? Model { get; set; }
        public string? SerialNumber { get; set; }
        public DateTime AllocationDate { get; set; }
        public DateTime? ExpectedReturnDate { get; set; }
        public string AllocationStatus { get; set; } = string.Empty;
        public string? Remarks { get; set; }
        public bool IsOverdue { get; set; }
    }

    public class EmployeeAssetDropdownDto
    {
        public int EmployeeAssetID { get; set; }
        public string EmployeeName { get; set; } = string.Empty;
        public string AssetName { get; set; } = string.Empty;
    }

    public class EligibleEmployeeOptionDto
    {
        public int ID { get; set; }
        public string EmployeeCode { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public string? DepartmentName { get; set; }
    }
}

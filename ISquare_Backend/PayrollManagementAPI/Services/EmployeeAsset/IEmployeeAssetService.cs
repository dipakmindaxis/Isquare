using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;
using PayrollManagementAPI.DTO.AssetMaster;
using PayrollManagementAPI.DTO.EmployeeAsset;

namespace PayrollManagementAPI.Services.EmployeeAsset
{
    public interface IEmployeeAssetService
    {
        Task<EmployeeAssetDto> AssignAssetAsync(CreateEmployeeAssetDto dto, ClaimsPrincipal user);
        Task<EmployeeAssetDto?> ReturnAssetAsync(int employeeAssetId, ReturnEmployeeAssetDto dto, ClaimsPrincipal user);
        Task<EmployeeAssetDto?> CloseLostAssetAsync(int employeeAssetId, CloseLostEmployeeAssetDto dto, ClaimsPrincipal user);

        Task<List<EmployeeAssetDto>> GetAllAsync();
        Task<List<EmployeeAssetDto>> GetActiveAllocationsAsync();
        Task<EmployeeAssetDto?> GetByIdAsync(int employeeAssetId);
        Task<List<EmployeeAssetDto>> GetEmployeeAssetsAsync(int employeeId);
        Task<List<MyEmployeeAssetDto>> GetMyAssetsAsync(int employeeId);
        Task<List<EmployeeAssetDto>> GetAssetAllocationHistoryAsync(int assetId);
        Task<List<EmployeeAssetDto>> GetAllocationHistoryAsync(
            int? employeeId = null,
            int? assetId = null,
            string? search = null,
            string? status = null,
            DateTime? fromDate = null,
            DateTime? toDate = null,
            DateTime? returnFromDate = null,
            DateTime? returnToDate = null,
            bool? isOverdue = null);

        Task<List<AssetMasterDto>> GetAvailableAssetsForAllocationAsync();
        Task<List<EligibleEmployeeOptionDto>> GetEligibleEmployeesForAllocationAsync();
        Task<List<EmployeeAssetDropdownDto>> GetDropdownAsync();
    }
}

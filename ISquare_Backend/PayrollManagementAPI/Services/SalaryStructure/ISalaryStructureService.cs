using PayrollManagementAPI.DTO.SalaryStructure;

namespace PayrollManagementAPI.Services.SalaryStructure
{
    public interface ISalaryStructureService
    {
        Task<IEnumerable<SalaryStructureSummaryDto>> GetAllAsync();
        Task<SalaryStructureDashboardStatsDto> GetDashboardStatsAsync();
        Task<SalaryStructureDetailDto?> GetByEmployeeAsync(int employeeId, DateTime? effectiveDate = null);
        Task<SalaryStructureDetailDto> SaveAsync(SaveSalaryStructureDto dto, bool isRevision);
        Task<bool> DeleteByEmployeeAsync(int employeeId);
    }
}

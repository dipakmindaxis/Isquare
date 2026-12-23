using CompanyPlatform.Core.DTO.EmployeeStatutoryDetails;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace PayrollManagementAPI.Services.EmployeeStatutoryDetails
{
    public interface IEmployeeStatutoryDetailsService
    {
        Task<List<StatutoryDetailsDto>> GetAllAsync();
        Task<StatutoryDetailsDto> GetByEmployeeIdAsync(int employeeId);
        Task<StatutoryDetailsDto> CreateAsync(CreateStatutoryDetailsDto dto);
        Task<StatutoryDetailsDto> UpdateByEmployeeIdAsync(int employeeId, UpdateStatutoryDetailsDto dto);
        Task<bool> DeleteByEmployeeIdAsync(int employeeId);
    }
}

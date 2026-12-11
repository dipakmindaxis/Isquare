
using PayrollManagementAPI.DTO.SalaryComponent;

namespace PayrollManagementAPI.Services.SalaryComponent
{
    public interface ISalaryComponentService
    {
        Task<IEnumerable<SalaryComponentDtos>> GetAllSalaryComponentsAsync();

        Task<SalaryComponentDtos> GetSalaryComponentByIdAsync(int id);

        Task<SalaryComponentDtos> CreateSalaryComponentAsync(
            SalaryComponentCreateDto dto);

        Task<bool> UpdateSalaryComponentAsync(
            int id, SalaryComponentCreateDto dto);

        Task<bool> DeleteSalaryComponentAsync(int id);
    }
}

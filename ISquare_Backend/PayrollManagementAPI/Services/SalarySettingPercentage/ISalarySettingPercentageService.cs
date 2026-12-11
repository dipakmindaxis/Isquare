
using PayrollManagementAPI.DTO.SalarySettingPercentage;

namespace PayrollManagementAPI.Services.SalarySettingPercentage
{
    public interface ISalarySettingPercentageService
    {
        Task<IEnumerable<SalarySettingPercentageDto>> GetAllAsync();
        Task<SalarySettingPercentageDto> GetByIdAsync(int id);
        Task<SalarySettingPercentageDto> CreateAsync(
            SalarySettingPercentageCreateUpdateDto dto);
        Task<bool> UpdateAsync(
            int id,
            SalarySettingPercentageCreateUpdateDto dto);
        Task<bool> DeleteAsync(int id);
    }
}

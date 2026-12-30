using PayrollManagementAPI.DTO.LabourWelfareFund;

namespace PayrollManagementAPI.Services.LabourWelfareFund
{
    public interface ILabourWelfareFundService
    {
        Task<IEnumerable<LabourWelfareFundDto>> GetAllAsync();
        Task<LabourWelfareFundDto?> GetByIdAsync(int id);
        Task<LabourWelfareFundDto> CreateAsync(CreateUpdateLabourWelfareFundDto dto);
        Task<LabourWelfareFundDto?> UpdateAsync(int id, CreateUpdateLabourWelfareFundDto dto);
        Task<bool> DeleteAsync(int id);
    }
}

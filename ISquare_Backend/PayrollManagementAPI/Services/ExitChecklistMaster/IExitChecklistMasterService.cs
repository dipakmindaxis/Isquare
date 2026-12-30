using PayrollManagementAPI.DTO.ExitChecklistMaster;

namespace PayrollManagementAPI.Services.ExitChecklistMaster
{
    public interface IExitChecklistMasterService
    {
        Task<IEnumerable<ExitChecklistMasterDto>> GetAllAsync();

        Task<ExitChecklistMasterDto?> GetByIdAsync(int id);

        Task<ExitChecklistMasterDto> CreateAsync(CreateExitChecklistMasterDto dto);

        Task<ExitChecklistMasterDto?> UpdateAsync(int id, CreateExitChecklistMasterDto dto);

        Task<bool> DeleteAsync(int id);
    }
}
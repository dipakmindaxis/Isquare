using PayrollManagementAPI.DTO.LoanMaster;

namespace PayrollManagementAPI.Services.LoanMaster
{
    public interface ILoanMasterService
    {
        Task<IEnumerable<LoanMasterViewDto>> GetAllAsync();
        Task<LoanMasterViewDto?> GetByIdAsync(int id);
        Task<LoanMasterViewDto> CreateAsync(LoanMasterCreateDto dto);
        Task<LoanMasterViewDto?> UpdateAsync(int id, LoanMasterUpdateDto dto);
        Task<bool> DeleteAsync(int id);
    }
}

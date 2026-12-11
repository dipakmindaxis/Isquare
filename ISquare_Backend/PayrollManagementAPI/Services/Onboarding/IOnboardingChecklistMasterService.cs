using PayrollManagementAPI.DTO.Onboarding;

namespace PayrollManagementAPI.Services.Onboarding
{
    public interface IOnboardingChecklistMasterService
    {
        Task<IEnumerable<OnboardingChecklistMasterDto>> GetAllAsync(bool activeOnly = false);
        Task<OnboardingChecklistMasterDto?> GetByIdAsync(int id);
        Task<OnboardingChecklistMasterDto> CreateAsync(CreateUpdateOnboardingChecklistMasterDto dto);
        Task<OnboardingChecklistMasterDto?> UpdateAsync(int id, CreateUpdateOnboardingChecklistMasterDto dto);
        Task<bool> DeleteAsync(int id);
    }
}

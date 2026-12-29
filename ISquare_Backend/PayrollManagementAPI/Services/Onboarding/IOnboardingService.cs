using PayrollManagementAPI.DTO.Onboarding;

namespace PayrollManagementAPI.Services.Onboarding
{
    public interface IOnboardingService
    {
        Task<IEnumerable<OnboardingSummaryDto>> GetAllAsync();
        Task<OnboardingDetailDto?> GetByIdAsync(int id);
        Task<OnboardingDetailDto> InitiateAsync(InitiateOnboardingDto dto);
        Task<OnboardingDetailDto?> UpdateAsync(int id, UpdateOnboardingDto dto);
        Task<OnboardingDetailDto?> UpdateChecklistItemAsync(int onboardingId, int checklistItemId, UpdateChecklistItemStatusDto dto);
        Task<OnboardingDetailDto?> GetMyOnboardingAsync(int employeeId);
        Task<OnboardingDetailDto?> UpdateMyChecklistItemAsync(int employeeId, int checklistItemId, UpdateChecklistItemStatusDto dto);
        Task<OnboardingDetailDto?> CompleteMyOnboardingAsync(int employeeId);
        Task<bool> DeleteAsync(int id);
        Task<PagedOnboardingEmailHistoryResponseDto> GetEmailHistoryAsync(OnboardingEmailHistoryFilterDto filter);
        Task<OnboardingEmailHistoryDetailDto?> GetEmailHistoryByIdAsync(int id);
        Task<OnboardingEmailHistoryDetailDto?> UpdateEmailHistoryAsync(int id, UpdateOnboardingEmailQueueDto dto);
        Task<SendOnboardingEmailResultDto> SendEmailHistoryAsync(int id, int sentByEmployeeId);
    }
}

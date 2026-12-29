using PayrollManagementAPI.DTO.WeekOff;

namespace PayrollManagementAPI.Services.WeekOff
{
    public interface IWeekOffService
    {
        Task<List<WeekOffDto>> GetAllAsync(
            string? search = null,
            string? assignmentType = null,
            int? workLocationId = null,
            bool? isActive = null);

        Task<WeekOffSummaryDto> GetSummaryAsync();

        Task<WeekOffDto?> GetByIdAsync(int id);

        Task<WeekOffDto> CreateAsync(SaveWeekOffDto dto, int callerEmployeeId);

        Task<WeekOffDto?> UpdateAsync(int id, SaveWeekOffDto dto, int callerEmployeeId);

        Task<bool> DeleteAsync(int id, int callerEmployeeId);

        Task<EffectiveEmployeeWeekOffDto?> ResolveEmployeeWeekOffAsync(int employeeId);
    }
}

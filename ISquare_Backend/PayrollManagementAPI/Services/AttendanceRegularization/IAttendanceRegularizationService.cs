using System.Security.Claims;
using PayrollManagementAPI.DTO.AttendanceRegularization;

namespace PayrollManagementAPI.Services.AttendanceRegularization
{
    public interface IAttendanceRegularizationService
    {
        Task<AttendanceRegularizationViewDto> CreateAsync(int employeeId, CreateAttendanceRegularizationDto dto);
        Task<IEnumerable<AttendanceRegularizationViewDto>> GetMyRequestsAsync(int employeeId);
        Task<IEnumerable<AttendanceRegularizationViewDto>> GetPendingApprovalsAsync(ClaimsPrincipal user, int? month = null, int? year = null);
        Task<IEnumerable<AttendanceRegularizationViewDto>> GetHistoryAsync(ClaimsPrincipal user, int? month = null, int? year = null);
        Task<AttendanceRegularizationViewDto?> GetByIdAsync(int id, ClaimsPrincipal user);
        Task<AttendanceRegularizationViewDto> UpdateStatusAsync(int id, ClaimsPrincipal user, UpdateAttendanceRegularizationStatusDto dto);
    }
}

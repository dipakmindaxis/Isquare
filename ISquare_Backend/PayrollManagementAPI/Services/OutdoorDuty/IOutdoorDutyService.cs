using System.Security.Claims;
using PayrollManagementAPI.DTO.OutdoorDuty;

namespace PayrollManagementAPI.Services.OutdoorDuty
{
    public interface IOutdoorDutyService
    {
        Task<OutdoorDutyViewDto> CreateOutdoorDutyAsync(int employeeId, CreateOutdoorDutyDto dto);
        Task<IEnumerable<OutdoorDutyViewDto>> GetMyOutdoorDutiesAsync(int employeeId);
        Task<OutdoorDutyViewDto?> GetOutdoorDutyByIdAsync(int id, ClaimsPrincipal user);
        Task<IEnumerable<OutdoorDutyViewDto>> GetPendingApprovalsAsync(ClaimsPrincipal user);
        Task<IEnumerable<OutdoorDutyViewDto>> GetHistoryAsync(ClaimsPrincipal user);
        Task<OutdoorDutyViewDto> UpdateStatusAsync(int id, ClaimsPrincipal user, UpdateODStatusDto dto);
    }
}


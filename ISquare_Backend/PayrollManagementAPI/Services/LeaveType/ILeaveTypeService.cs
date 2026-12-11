
using PayrollManagementAPI.DTO.LeaveType;

namespace PayrollManagementAPI.Services.LeaveType
{
    public interface ILeaveTypeService
    {
        Task<IEnumerable<LeaveTypeViewDto>> GetAllLeaveTypesAsync();
        Task<LeaveTypeViewDto> GetLeaveTypeByIdAsync(int id);
        Task<LeaveTypeViewDto> CreateLeaveTypeAsync(LeaveTypeCreateDto dto);
        Task<bool> UpdateLeaveTypeAsync(int id, LeaveTypeCreateDto dto);
        Task<bool> DeleteLeaveTypeAsync(int id);
    }
}

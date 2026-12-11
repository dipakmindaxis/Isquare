
using PayrollManagementAPI.DTO.LeaveDetails;

namespace PayrollManagementAPI.Services.LeaveAllocation
{
    public interface ILeaveAllocationService
    {
        Task<int> AllocateToAllEmployeesAsync(
            LeaveAllocationDto dto);

        Task<bool> AllocateToEmployeeAsync(
            LeaveAllocationDto dto);

        Task<IEnumerable<AssignedLeaveViewDto>> GetAllocationsAsync(
            int financialYear,
            int? leaveTypeId = null);

        Task<bool> UpdateAllocationAsync(
            int assignLeaveTypeId,
            LeaveAllocationDto dto);

        // Delete an individual employee leave allocation (Soft Delete)
        Task<bool> DeleteAllocationAsync(int assignLeaveTypeId);
    }
}

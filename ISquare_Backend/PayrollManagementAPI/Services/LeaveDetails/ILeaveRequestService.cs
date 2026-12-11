
using PayrollManagementAPI.DTO.LeaveDetails;

namespace PayrollManagementAPI.Services.LeaveDetails
{
    public interface ILeaveRequestService
    {
        // ==========================================
        // EMPLOYEE: LEAVE REQUESTS
        // ==========================================

        Task<(bool Success, string Message)> ApplyLeaveAsync(
            int employeeId,
            LeaveRequestCreateDto dto);

        Task<IEnumerable<LeaveRequestViewDto>> GetMyLeaveRequestsAsync(
            int employeeId);

        Task<IEnumerable<LeaveBalanceDto>> GetMyLeaveBalancesAsync(
            int employeeId,
            int financialYear);

        Task<LeaveDashboardSummaryDto> GetMyLeaveDashboardSummaryAsync(
            int employeeId);

        // ==========================================
        // MANAGER: TEAM LEAVE REQUESTS
        // ==========================================

        Task<IEnumerable<LeaveRequestViewDto>> GetTeamPendingRequestsAsync(
            int managerId);

        Task<IEnumerable<LeaveRequestViewDto>> GetTeamLeaveHistoryAsync(
            int managerId);

        Task<bool> ApproveLeaveAsync(
            int requestId,
            int managerId);

        Task<bool> RejectLeaveAsync(
            int requestId,
            int managerId);

        // ==========================================
        // ADMIN / HR: ALL EMPLOYEE LEAVE REQUESTS
        // ==========================================

        Task<IEnumerable<LeaveRequestViewDto>> GetAllPendingRequestsAsync();

        Task<IEnumerable<LeaveRequestViewDto>> GetAllLeaveHistoryAsync();

        Task<bool> ApproveLeaveForAdminAsync(
            int requestId,
            int approverId);

        Task<bool> RejectLeaveForAdminAsync(
            int requestId,
            int approverId);
    }
}

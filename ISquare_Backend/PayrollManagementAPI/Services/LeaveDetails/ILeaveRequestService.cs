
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

        Task<LeaveConflictDto> CheckAttendanceConflictAsync(int requestId);

        Task<LeaveActionResultDto> ApproveLeaveAsync(
            int requestId,
            int managerId,
            bool confirmConflict = false);

        Task<LeaveActionResultDto> RejectLeaveAsync(
            int requestId,
            int managerId);

        Task<LeaveActionResultDto> CancelLeaveAsync(
            int requestId,
            int employeeId);

        // ==========================================
        // ADMIN / HR: ALL EMPLOYEE LEAVE REQUESTS
        // ==========================================

        Task<IEnumerable<LeaveRequestViewDto>> GetAllPendingRequestsAsync();

        Task<IEnumerable<LeaveRequestViewDto>> GetAllLeaveHistoryAsync();

        Task<LeaveActionResultDto> ApproveLeaveForAdminAsync(
            int requestId,
            int approverId,
            bool confirmConflict = false);

        Task<LeaveActionResultDto> RejectLeaveForAdminAsync(
            int requestId,
            int approverId,
            bool allowApproved = false);

        Task<LeaveActionResultDto> CancelLeaveForAdminAsync(
            int requestId,
            int approverId);
    }
}

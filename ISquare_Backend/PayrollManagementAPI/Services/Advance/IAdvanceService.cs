using PayrollManagementAPI.DTO.Advance;

namespace PayrollManagementAPI.Services.Advance
{
    public interface IAdvanceService
    {
        Task<AdvanceDetailDto> CreateRequestAsync(int employeeId, string? userId, CreateAdvanceRequestDto dto);
        Task<AdvanceDetailDto> UpdateRequestAsync(int id, int employeeId, string? userId, bool isAdminOrHr, UpdateAdvanceRequestDto dto);
        Task<AdvanceDetailDto> CancelRequestAsync(int id, int? employeeId, string? userId, bool isAdminOrHr, CancelAdvanceDto dto);

        Task<PagedResultDto<AdvanceListItemDto>> GetMyAdvancesAsync(int employeeId, AdvanceFilterDto filter);
        Task<PagedResultDto<AdvanceListItemDto>> GetTeamApprovalsAsync(AdvanceFilterDto filter);
        Task<PagedResultDto<AdvanceListItemDto>> GetPaymentPendingAsync(AdvanceFilterDto filter);
        Task<PagedResultDto<AdvanceListItemDto>> GetAllAdvancesAsync(AdvanceFilterDto filter);
        Task<PagedResultDto<AdvanceListItemDto>> GetActiveAdvancesAsync(AdvanceFilterDto filter, int? scopedEmployeeId);
        Task<AdvanceDetailDto> GetByIdAsync(int id, int? currentEmployeeId, bool isAdminOrHr);
        Task<EmployeeAdvanceSummaryDto> GetEmployeeSummaryAsync(int employeeId);

        Task<AdvanceDetailDto> ApproveAsync(int id, int? reviewerEmployeeId, string? reviewerUserId, ApproveAdvanceDto dto);
        Task<AdvanceDetailDto> RejectAsync(int id, int? reviewerEmployeeId, string? reviewerUserId, RejectAdvanceDto dto);
        Task<AdvanceDetailDto> AcceptTermsAsync(int id, int employeeId, string? userId, EmployeeTermsDecisionDto dto);
        Task<AdvanceDetailDto> DeclineTermsAsync(int id, int employeeId, string? userId, EmployeeTermsDecisionDto dto);

        Task<AdvanceDetailDto> DisburseAsync(int id, int? paidByEmployeeId, string? paidByUserId, RecordDisbursementDto dto);
        Task<List<AdvanceInstallmentDto>> GetInstallmentsAsync(int id, int? currentEmployeeId, bool isAdminOrHr);
        Task<List<AdvanceInstallmentDto>> AdjustInstallmentsAsync(int id, int? actorEmployeeId, string? actorUserId, AdjustInstallmentsDto dto);
        Task<List<AdvanceDisbursementDto>> GetDisbursementsAsync(int id, int? currentEmployeeId, bool isAdminOrHr);

        Task<AdvanceDetailDto> RecordRepaymentAsync(int id, int? receivedByEmployeeId, string? receivedByUserId, RecordRepaymentDto dto);
        Task<AdvanceDetailDto> SettleAsync(int id, int? receivedByEmployeeId, string? receivedByUserId, RecordRepaymentDto dto);
        Task<AdvanceDetailDto> ReverseRepaymentAsync(int id, int repaymentId, int? actorEmployeeId, string? actorUserId, ReversalRequestDto dto);
        Task<AdvanceDetailDto> ReverseDisbursementAsync(int id, int disbursementId, int? actorEmployeeId, string? actorUserId, ReversalRequestDto dto);

        Task<PagedResultDto<AdvanceRepaymentDto>> GetRepaymentsForAdvanceAsync(int id, int page, int pageSize, int? currentEmployeeId, bool isAdminOrHr);
        Task<PagedResultDto<AdvanceRepaymentDto>> GetMyRepaymentsAsync(int employeeId, int page, int pageSize);
        Task<AdvanceDashboardStatsDto> GetDashboardStatsAsync(int? scopedEmployeeId);
    }
}

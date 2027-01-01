using MindAxis.DTO.ExpenseClaim;

namespace PayrollManagementAPI.Services.ExpenseClaim
{
    public interface IExpenseClaimService
    {
        Task<IEnumerable<ExpenseClaimDto>> GetAllAsync();

        Task<IEnumerable<ExpenseClaimDto>> GetMyClaimsAsync(
            int employeeId);

        Task<ExpenseClaimDto?> GetByIdAsync(int id);

        Task<ExpenseClaimDto> CreateAsync(
    int employeeId,
    CreateExpenseClaimDto dto);

        Task<(string FilePath, string ContentType, string FileName)?>
     GetDocumentFileAsync(int documentId, int? employeeId = null);

        Task<ExpenseClaimDto?> UpdateAsync(
            int id,
            int employeeId,
            CreateExpenseClaimDto dto);

        Task<bool> DeleteAsync(
            int id,
            int employeeId);

        Task<ExpenseClaimDto?> ApproveAsync(
    int id,
    int approverEmployeeId,
    string userId,
    string approvedByRole,
    ExpenseClaimDecisionDto dto);

        Task<ExpenseClaimDto?> RejectAsync(
     int id,
     int approverEmployeeId,
     string userId,
     string rejectedByRole,
     ExpenseClaimDecisionDto dto);

        Task<ExpenseClaimDto?> MarkAsPaidAsync(
    int id,
    int paidByEmployeeId,
    string userId,
    string paidByRole,
    PayExpenseClaimDto dto);

        Task<ExpenseClaimSummaryDto> GetSummaryAsync(
            int? employeeId = null);

        Task<ExpenseClaimPagedResultDto<ExpenseClaimDto>> GetPagedAsync(
            int pageNumber,
            int pageSize,
            int? employeeId = null,
            string? status = null);

        Task<bool> BulkApproveAsync(
     IEnumerable<int> claimIds,
     int approverEmployeeId,
     string userId,
     string approvedByRole);

        Task<bool> BulkRejectAsync(
     IEnumerable<int> claimIds,
     int approverEmployeeId,
     string userId,
     string rejectedByRole,
     string reason);
    }
}
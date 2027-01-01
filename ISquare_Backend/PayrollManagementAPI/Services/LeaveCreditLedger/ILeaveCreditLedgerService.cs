using PayrollManagementAPI.DTO.LeaveCreditLedger;

namespace PayrollManagementAPI.Services.LeaveCreditLedger
{
    public interface ILeaveCreditLedgerService
    {
        bool IsCompOffLeaveType(string? leaveTypeName);

        Task<IEnumerable<LeaveCreditLedgerViewDto>> GetEmployeeLedgerAsync(
            int employeeId,
            int leaveTypeId);

        Task<IEnumerable<LeaveCreditLedgerViewDto>> GetAllLedgerAsync();

        Task<decimal> GetTotalCreditedDaysAsync(
            int employeeId,
            int leaveTypeId,
            DateTime? asOfDate = null);

        Task<decimal> GetTotalUsedDaysAsync(
            int employeeId,
            int leaveTypeId,
            DateTime? asOfDate = null);

        Task<decimal> GetAvailableCompOffDaysAsync(
            int employeeId,
            int leaveTypeId,
            DateTime? asOfDate = null);

        Task<(bool Success, string Message)> CreditCompOffAsync(
            LeaveCreditCreateDto dto,
            int? createdBy);

        Task<(bool Success, string Message)> DeductCompOffFifoAsync(
            int employeeId,
            int leaveTypeId,
            int leaveRequestId,
            decimal daysToDeduct,
            int? createdBy,
            DateTime? asOfDate = null);

        Task ReverseCompOffForRequestAsync(
            int leaveRequestId,
            int? createdBy);
    }
}

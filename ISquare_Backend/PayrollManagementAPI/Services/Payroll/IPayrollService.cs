using PayrollManagementAPI.DTO.Payroll;

namespace PayrollManagementAPI.Services.Payroll
{
    public interface IPayrollService
    {
        Task<PayrollOverviewDto> GetOverviewAsync(int month, int year);
        Task<PayrollVerificationSummaryDto> GetVerificationSummaryAsync(int month, int year);
        Task<PayrollVerificationSummaryDto> CompleteVerificationAsync(int month, int year, string? remarks, string verifiedBy);
        Task<bool> ApproveLeaveAsync(int leaveRequestId, int? approverEmployeeId);
        Task<bool> RejectLeaveAsync(int leaveRequestId, int? approverEmployeeId);
        Task<PayrollOverviewDto> RunPayrollAsync(int month, int year, string processedBy);
        Task<List<PayrollRunHistoryDto>> GetHistoryAsync();
        Task<(byte[] Content, string FileName)> ExportExcelCsvAsync(int month, int year);
    }
}

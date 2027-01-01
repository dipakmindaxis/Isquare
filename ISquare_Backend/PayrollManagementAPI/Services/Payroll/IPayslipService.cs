using PayrollManagementAPI.DTO.Payroll;

namespace PayrollManagementAPI.Services.Payroll
{
    public interface IPayslipService
    {
        Task<List<PayrollRunHistoryDto>> GetAllRunsAsync();
        Task<PayslipSummaryDto> GetSummaryAsync(int month, int year);
        Task<List<PayslipListItemDto>> GetRunPayslipsAsync(int month, int year, int? restrictToEmployeeId);
        Task<int> GenerateAllPayslipsAsync(int month, int year);
        Task<PayslipDetailDto?> GetPayslipDetailsAsync(int id, int? restrictToEmployeeId);
        Task<List<PayslipListItemDto>> GetHistoryAsync(int? restrictToEmployeeId);
        Task<PayslipListItemDto?> MarkDownloadedAsync(int id);
        Task<bool> SendEmailWithAttachmentAsync(SendPayslipEmailRequestDto dto);
    }
}

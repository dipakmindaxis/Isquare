using PayrollManagementAPI.DTO.Attendance;
using System.Security.Claims;

namespace PayrollManagementAPI.Services.Attendance
{
    public interface IAttendanceService
    {
        Task<IEnumerable<AttendanceRecordDto>> GetAttendanceByDateAsync(DateTime date, ClaimsPrincipal user);
        Task<AttendanceRecordDto?> GetAttendanceByEmployeeAndDateAsync(int employeeId, DateTime date);
        Task<AttendanceRecordDto> AddManualAttendanceAsync(CreateAttendanceDto dto);
        Task<AttendanceRecordDto> ProcessBiometricPunchAsync(BiometricPunchDto dto);
        Task<int> ProcessBulkAttendanceAsync(BulkAttendanceDto dto);
        Task<int> AddEmployeeAttendanceAsync(EmployeeAttendanceEntryDto dto);
        Task<AttendanceRecordDto> ProcessLocationPunchAsync(AttendanceLocationPunchDto dto);
        Task<int> MarkAbsenteesAsync(DateTime? targetDate = null);
    }
}

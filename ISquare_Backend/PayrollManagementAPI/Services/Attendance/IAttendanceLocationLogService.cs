using PayrollManagementAPI.DTO.Attendance;

namespace PayrollManagementAPI.Services.Attendance
{
    public interface IAttendanceLocationLogService
    {
        Task<AttendanceLocationLogDto> SaveLogAsync(CreateAttendanceLocationLogDto dto);
        Task<IEnumerable<AttendanceLocationLogDto>> GetByEmployeeAsync(int employeeId);
        Task<IEnumerable<AttendanceLocationLogDto>> GetByAttendanceAsync(int attendanceId);
    }
}

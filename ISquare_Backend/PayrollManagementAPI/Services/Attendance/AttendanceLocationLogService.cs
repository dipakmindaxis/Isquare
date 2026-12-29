using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.Attendance;

namespace PayrollManagementAPI.Services.Attendance
{
    public class AttendanceLocationLogService : IAttendanceLocationLogService
    {
        private readonly ApplicationDBContext _context;

        public AttendanceLocationLogService(ApplicationDBContext context)
        {
            _context = context;
        }

        public async Task<AttendanceLocationLogDto> SaveLogAsync(CreateAttendanceLocationLogDto dto)
        {
            var punchType = string.Equals(dto.PunchType?.Trim(), "CheckOut", StringComparison.OrdinalIgnoreCase)
                ? "CheckOut"
                : "CheckIn";

            var entity = new AttendanceLocationLog
            {
                AttendanceID = dto.AttendanceID,
                EmployeeID = dto.EmployeeID,
                PunchType = punchType,
                Latitude = dto.Latitude,
                Longitude = dto.Longitude,
                Address = string.IsNullOrWhiteSpace(dto.Address) ? null : dto.Address.Trim(),
                Accuracy = dto.Accuracy,
                PunchDateTime = dto.PunchDateTime == default ? DateTime.Now : dto.PunchDateTime,
                Source = string.IsNullOrWhiteSpace(dto.Source) ? "Web" : dto.Source.Trim(),
                CreatedAt = DateTime.UtcNow,
                IsDelete = false
            };

            _context.Tbl_AttendanceLocationLog.Add(entity);
            await _context.SaveChangesAsync();

            var emp = await _context.Tbl_Employee
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.ID == entity.EmployeeID);

            return MapToDto(entity, emp?.EmployeeCode ?? string.Empty, FormatName(emp?.FirstName, emp?.MiddleName, emp?.LastName));
        }

        public async Task<IEnumerable<AttendanceLocationLogDto>> GetByEmployeeAsync(int employeeId)
        {
            var logs = await _context.Tbl_AttendanceLocationLog
                .AsNoTracking()
                .Where(l => l.EmployeeID == employeeId && !l.IsDelete)
                .OrderByDescending(l => l.PunchDateTime)
                .Take(200)
                .ToListAsync();

            var emp = await _context.Tbl_Employee
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.ID == employeeId);

            var code = emp?.EmployeeCode ?? string.Empty;
            var name = FormatName(emp?.FirstName, emp?.MiddleName, emp?.LastName);

            return logs.Select(l => MapToDto(l, code, name)).ToList();
        }

        public async Task<IEnumerable<AttendanceLocationLogDto>> GetByAttendanceAsync(int attendanceId)
        {
            var logs = await _context.Tbl_AttendanceLocationLog
                .AsNoTracking()
                .Where(l => l.AttendanceID == attendanceId && !l.IsDelete)
                .OrderByDescending(l => l.PunchDateTime)
                .ToListAsync();

            var empIds = logs.Select(l => l.EmployeeID).Distinct().ToList();
            var empMap = await _context.Tbl_Employee
                .AsNoTracking()
                .Where(e => empIds.Contains(e.ID))
                .ToDictionaryAsync(e => e.ID);

            return logs.Select(l =>
            {
                empMap.TryGetValue(l.EmployeeID, out var emp);
                return MapToDto(l, emp?.EmployeeCode ?? string.Empty, FormatName(emp?.FirstName, emp?.MiddleName, emp?.LastName));
            }).ToList();
        }

        private static AttendanceLocationLogDto MapToDto(AttendanceLocationLog l, string code, string name) => new()
        {
            Id = l.Id,
            AttendanceID = l.AttendanceID,
            EmployeeID = l.EmployeeID,
            EmployeeCode = code,
            EmployeeName = name,
            PunchType = l.PunchType,
            Latitude = l.Latitude,
            Longitude = l.Longitude,
            Address = l.Address,
            Accuracy = l.Accuracy,
            PunchDateTime = l.PunchDateTime,
            Source = l.Source,
            CreatedAt = l.CreatedAt
        };

        private static string FormatName(string? first, string? middle, string? last)
        {
            return string.Join(" ", new[] { first, middle, last }
                .Where(p => !string.IsNullOrWhiteSpace(p) && p != "null"));
        }
    }
}

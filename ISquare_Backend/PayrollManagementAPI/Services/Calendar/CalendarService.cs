
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.Calendar;
using System.Security.Claims;

namespace PayrollManagementAPI.Services.Calendar
{
    public class CalendarService : ICalendarService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<CalendarService> _logger;

        public CalendarService(ApplicationDBContext context, ILogger<CalendarService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<IEnumerable<CalendarEventDto>> GetEventsAsync(ClaimsPrincipal user, DateTime? startDate, DateTime? endDate)
        {
            var isPrivileged = IsPrivilegedUser(user);
            var employeeId = ReadClaimInt(user, "EmployeeId");

            var query = _context.CalendarEvents
                .AsNoTracking()
                .Include(e => e.Recipients)
                .Where(e => !e.IsDeleted);

            if (!isPrivileged)
            {
                if (employeeId <= 0)
                    throw new UnauthorizedAccessException("EmployeeId claim is missing from the authenticated user.");

                var departmentId = await ResolveDepartmentIdAsync(user, employeeId);

                query = query.Where(e =>
                    e.AudienceType == "All" ||
                    (departmentId > 0 && e.Recipients.Any(r => r.RecipientType == "Department" && r.RecipientId == departmentId)) ||
                    e.Recipients.Any(r => r.RecipientType == "Employee" && r.RecipientId == employeeId));
            }

            if (startDate.HasValue)
                query = query.Where(e => e.EndDateTime >= startDate.Value);
            if (endDate.HasValue)
                query = query.Where(e => e.StartDateTime <= endDate.Value);

            var events = await query.OrderBy(e => e.StartDateTime).ToListAsync();
            var dtos = events.Select(MapToDto).ToList();

            var holidayQuery = _context.Tbl_Holidays
                .AsNoTracking()
                .Where(h => !h.IsDeleted);

            if (startDate.HasValue)
                holidayQuery = holidayQuery.Where(h => h.Date >= startDate.Value.Date);
            if (endDate.HasValue)
                holidayQuery = holidayQuery.Where(h => h.Date <= endDate.Value.Date);

            var existingHolidayKeys = new HashSet<string>(
                dtos
                    .Where(e => string.Equals(e.EventType, "Holiday", StringComparison.OrdinalIgnoreCase))
                    .Select(e => $"{e.StartDateTime:yyyy-MM-dd}|{e.EventTitle.Trim().ToLowerInvariant()}")
            );

            var masterHolidays = await holidayQuery
                .OrderBy(h => h.Date)
                .ThenBy(h => h.Description)
                .ToListAsync();

            foreach (var holiday in masterHolidays)
            {
                var key = $"{holiday.Date:yyyy-MM-dd}|{holiday.Description.Trim().ToLowerInvariant()}";
                if (existingHolidayKeys.Contains(key))
                    continue;

                dtos.Add(MapHolidayToDto(holiday));
            }

            return dtos.OrderBy(e => e.StartDateTime).ThenBy(e => e.EventTitle).ToList();
        }

        public async Task<CalendarEventDto?> GetEventByIdAsync(int id, ClaimsPrincipal user)
        {
            if (id <= -1000000)
            {
                var holidayId = -(id + 1000000);
                var holiday = await _context.Tbl_Holidays
                    .AsNoTracking()
                    .FirstOrDefaultAsync(h => h.Id == holidayId && !h.IsDeleted);
                return holiday == null ? null : MapHolidayToDto(holiday);
            }

            var calendarEvent = await _context.CalendarEvents
                .AsNoTracking()
                .Include(e => e.Recipients)
                .FirstOrDefaultAsync(e => e.Id == id && !e.IsDeleted);

            if (calendarEvent == null) return null;

            var isPrivileged = IsPrivilegedUser(user);
            var employeeId = ReadClaimInt(user, "EmployeeId");
            var departmentId = isPrivileged ? 0 : await ResolveDepartmentIdAsync(user, employeeId);
            var allowed = isPrivileged || calendarEvent.AudienceType == "All" ||
                (departmentId > 0 && calendarEvent.Recipients.Any(r => r.RecipientType == "Department" && r.RecipientId == departmentId)) ||
                calendarEvent.Recipients.Any(r => r.RecipientType == "Employee" && r.RecipientId == employeeId);

            return allowed ? MapToDto(calendarEvent) : null;
        }

        public async Task<CalendarEventDto> CreateEventAsync(CalendarEventRequestDto request, ClaimsPrincipal user)
        {
            var creatorId = ReadClaimInt(user, "EmployeeId");
            if (creatorId <= 0) throw new ArgumentException("EmployeeId claim is missing. Please sign in again.");
            await ValidateRecipientsAsync(request);

            var entity = new CalendarEvents();
            ApplyRequest(entity, request);
            entity.CreatedByEmployeeId = creatorId;
            entity.CreatedAt = DateTime.UtcNow;

            foreach (var recipient in BuildRecipients(request)) entity.Recipients.Add(recipient);

            _context.CalendarEvents.Add(entity);
            await _context.SaveChangesAsync();
            return MapToDto(entity);
        }

        public async Task<CalendarEventDto?> UpdateEventAsync(int id, CalendarEventRequestDto request)
        {
            await ValidateRecipientsAsync(request);
            var entity = await _context.CalendarEvents.Include(e => e.Recipients)
                .FirstOrDefaultAsync(e => e.Id == id && !e.IsDeleted);
            if (entity == null) return null;

            ApplyRequest(entity, request);
            entity.UpdatedAt = DateTime.UtcNow;
            _context.CalendarEventRecipients.RemoveRange(entity.Recipients);
            entity.Recipients.Clear();
            foreach (var recipient in BuildRecipients(request)) entity.Recipients.Add(recipient);

            await _context.SaveChangesAsync();
            return MapToDto(entity);
        }

        public async Task<bool> DeleteEventAsync(int id)
        {
            var entity = await _context.CalendarEvents.FirstOrDefaultAsync(e => e.Id == id && !e.IsDeleted);
            if (entity == null) return false;
            entity.IsDeleted = true;
            entity.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<IEnumerable<CalendarEventDto>> GetCompanyBirthdaysAsync(ClaimsPrincipal user, DateTime? startDate, DateTime? endDate)
        {
            var start = (startDate ?? DateTime.Today).Date;
            var end = (endDate ?? start.AddMonths(1).AddDays(-1)).Date;
            if (end < start) throw new ArgumentException("endDate must be greater than or equal to startDate.");

            var isPrivileged = IsPrivilegedUser(user);
            var employeeId = ReadClaimInt(user, "EmployeeId");

            if (!isPrivileged && employeeId <= 0)
                throw new UnauthorizedAccessException("EmployeeId claim is missing from the authenticated user.");

            var query = _context.Tbl_Employee.AsNoTracking()
                .Where(e => !e.IsDeleted && e.IsActive && e.DateOfBirth.HasValue);

            if (!isPrivileged)
            {
                query = query.Where(e => e.ID == employeeId);
            }

            var employees = await query
                .Select(e => new { e.ID, e.FirstName, e.MiddleName, e.LastName, DateOfBirth = e.DateOfBirth!.Value })
                .ToListAsync();

            var birthdays = new List<CalendarEventDto>();
            foreach (var employee in employees)
            {
                var name = string.Join(" ", new[] { employee.FirstName, employee.MiddleName, employee.LastName }
                    .Where(part => !string.IsNullOrWhiteSpace(part)));

                for (var year = start.Year; year <= end.Year; year++)
                {
                    // Feb 29 birthdays are shown on Feb 28 in non-leap years.
                    var month = employee.DateOfBirth.Month;
                    var day = employee.DateOfBirth.Day;
                    if (month == 2 && day == 29 && !DateTime.IsLeapYear(year)) day = 28;
                    var birthdayDate = new DateTime(year, month, day);
                    if (birthdayDate < start || birthdayDate > end) continue;

                    birthdays.Add(new CalendarEventDto
                    {
                        Id = -employee.ID,
                        EmployeeId = employee.ID,
                        EventTitle = $"{name} - Birthday",
                        EventType = "Birthday",
                        StartDateTime = birthdayDate,
                        EndDateTime = birthdayDate,
                        IsAllDay = true,
                        EventColor = "#EC4899",
                        AudienceType = "All",
                        IsBirthday = true
                    });
                }
            }
            return birthdays.OrderBy(b => b.StartDateTime).ThenBy(b => b.EventTitle);
        }

        public async Task<IEnumerable<CalendarOptionDto>> GetDepartmentsAsync()
        {
            return await _context.Departments.AsNoTracking()
                .Where(d => !d.IsDeleted)
                .OrderBy(d => d.DepartmentName)
                .Select(d => new CalendarOptionDto { Id = d.ID, Name = d.DepartmentName })
                .ToListAsync();
        }

        public async Task<IEnumerable<CalendarOptionDto>> GetEmployeesAsync()
        {
            return await _context.Tbl_Employee.AsNoTracking()
                .Where(e => !e.IsDeleted && e.IsActive)
                .OrderBy(e => e.FirstName).ThenBy(e => e.LastName)
                .Select(e => new CalendarOptionDto
                {
                    Id = e.ID,
                    Name = ((e.FirstName ?? "") + " " + (e.LastName ?? "")).Trim() + " (" + e.EmployeeCode + ")"
                })
                .ToListAsync();
        }

        private async Task ValidateRecipientsAsync(CalendarEventRequestDto request)
        {
            request.AudienceType = request.AudienceType.Trim();
            if (request.AudienceType.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                request.AudienceType = "All";
                request.DepartmentIds.Clear();
                request.EmployeeIds.Clear();
                return;
            }

            if (request.AudienceType.Equals("Departments", StringComparison.OrdinalIgnoreCase))
            {
                request.AudienceType = "Departments";
                request.EmployeeIds.Clear();
                var ids = request.DepartmentIds.Distinct().ToList();
                var count = await _context.Departments.CountAsync(d => ids.Contains(d.ID) && !d.IsDeleted);
                if (ids.Count == 0 || count != ids.Count) throw new ArgumentException("One or more selected departments are invalid or inactive.");
                request.DepartmentIds = ids;
                return;
            }

            if (request.AudienceType.Equals("Employees", StringComparison.OrdinalIgnoreCase))
            {
                request.AudienceType = "Employees";
                request.DepartmentIds.Clear();
                var ids = request.EmployeeIds.Distinct().ToList();
                var count = await _context.Tbl_Employee.CountAsync(e => ids.Contains(e.ID) && !e.IsDeleted && e.IsActive);
                if (ids.Count == 0 || count != ids.Count) throw new ArgumentException("One or more selected employees are invalid or inactive.");
                request.EmployeeIds = ids;
                return;
            }

            throw new ArgumentException("AudienceType must be All, Departments or Employees.");
        }

        private static IEnumerable<CalendarEventRecipient> BuildRecipients(CalendarEventRequestDto request)
        {
            if (request.AudienceType == "Departments")
                return request.DepartmentIds.Select(id => new CalendarEventRecipient { RecipientType = "Department", RecipientId = id });
            if (request.AudienceType == "Employees")
                return request.EmployeeIds.Select(id => new CalendarEventRecipient { RecipientType = "Employee", RecipientId = id });
            return Enumerable.Empty<CalendarEventRecipient>();
        }

        private static void ApplyRequest(CalendarEvents entity, CalendarEventRequestDto request)
        {
            entity.EventTitle = request.EventTitle.Trim();
            entity.EventType = request.EventType.Trim();
            entity.StartDateTime = request.StartDateTime;
            entity.EndDateTime = request.EndDateTime;
            entity.IsAllDay = request.IsAllDay;
            entity.LocationOrLink = request.LocationOrLink?.Trim();
            entity.Description = request.Description?.Trim();
            entity.EventColor = string.IsNullOrWhiteSpace(request.EventColor) ? "#2563EB" : request.EventColor.Trim();
            entity.AudienceType = request.AudienceType;
        }

        private static CalendarEventDto MapHolidayToDto(CompanyPlatform.Core.Models.HRMS.Holiday holiday)
        {
            var holidayDate = holiday.Date.Date;
            return new CalendarEventDto
            {
                Id = -(1000000 + holiday.Id),
                EventTitle = holiday.Description,
                EventType = "Holiday",
                StartDateTime = holidayDate,
                EndDateTime = holidayDate,
                IsAllDay = true,
                Description = "Company Holiday (Holiday Master)",
                EventColor = "#16A34A",
                AudienceType = "All",
                DepartmentIds = new List<int>(),
                EmployeeIds = new List<int>(),
                CreatedByEmployeeId = 0,
                CreatedAt = holiday.CreatedDate,
                IsBirthday = false,
                EmployeeId = null
            };
        }

        private static CalendarEventDto MapToDto(CalendarEvents entity)
        {
            return new CalendarEventDto
            {
                Id = entity.Id,
                EventTitle = entity.EventTitle,
                EventType = entity.EventType,
                StartDateTime = entity.StartDateTime,
                EndDateTime = entity.EndDateTime,
                IsAllDay = entity.IsAllDay,
                LocationOrLink = entity.LocationOrLink,
                Description = entity.Description,
                EventColor = entity.EventColor,
                AudienceType = entity.AudienceType,
                DepartmentIds = entity.Recipients.Where(r => r.RecipientType == "Department").Select(r => r.RecipientId).ToList(),
                EmployeeIds = entity.Recipients.Where(r => r.RecipientType == "Employee").Select(r => r.RecipientId).ToList(),
                CreatedByEmployeeId = entity.CreatedByEmployeeId,
                CreatedAt = entity.CreatedAt,
                IsBirthday = false
            };
        }

        private static int ReadClaimInt(ClaimsPrincipal user, string claimType)
        {
            return int.TryParse(user.FindFirstValue(claimType), out var value) ? value : 0;
        }

        private static bool IsPrivilegedUser(ClaimsPrincipal user)
        {
            if (user.IsInRole("Admin") || user.IsInRole("HR"))
                return true;

            var role = user.FindFirstValue(ClaimTypes.Role);
            return string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase) ||
                   string.Equals(role, "HR", StringComparison.OrdinalIgnoreCase);
        }

        private async Task<int> ResolveDepartmentIdAsync(ClaimsPrincipal user, int employeeId)
        {
            if (employeeId > 0)
            {
                var dbDeptId = await _context.Tbl_Employee
                    .AsNoTracking()
                    .Where(e => e.ID == employeeId && !e.IsDeleted)
                    .Select(e => e.DepartmentID)
                    .FirstOrDefaultAsync();

                if (dbDeptId.HasValue && dbDeptId.Value > 0)
                    return dbDeptId.Value;
            }

            return ReadClaimInt(user, "DepartmentID");
        }
    }
}

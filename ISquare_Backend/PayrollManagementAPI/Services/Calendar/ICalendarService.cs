using PayrollManagementAPI.DTO.Calendar;
using System.Security.Claims;

namespace PayrollManagementAPI.Services.Calendar
{
    public interface ICalendarService
    {
        Task<IEnumerable<CalendarEventDto>> GetEventsAsync(ClaimsPrincipal user, DateTime? startDate, DateTime? endDate);
        Task<CalendarEventDto?> GetEventByIdAsync(int id, ClaimsPrincipal user);
        Task<CalendarEventDto> CreateEventAsync(CalendarEventRequestDto request, ClaimsPrincipal user);
        Task<CalendarEventDto?> UpdateEventAsync(int id, CalendarEventRequestDto request);
        Task<bool> DeleteEventAsync(int id);
        Task<IEnumerable<CalendarEventDto>> GetCompanyBirthdaysAsync(ClaimsPrincipal user, DateTime? startDate, DateTime? endDate);
        Task<IEnumerable<CalendarOptionDto>> GetDepartmentsAsync();
        Task<IEnumerable<CalendarOptionDto>> GetEmployeesAsync();
    }
}
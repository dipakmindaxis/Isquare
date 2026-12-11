
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.Calendar;
using PayrollManagementAPI.Services.Calendar;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin,HR,Employee")]
    public class CalendarController : ControllerBase
    {
        private readonly ICalendarService _calendarService;
        private readonly ILogger<CalendarController> _logger;

        public CalendarController(ICalendarService calendarService, ILogger<CalendarController> logger)
        {
            _calendarService = calendarService;
            _logger = logger;
        }

        // Admin/HR receive all events. Employees receive company, department and assigned events.
        [HttpGet]
        public async Task<IActionResult> GetEvents([FromQuery] DateTime? startDate, [FromQuery] DateTime? endDate)
        {
            if (startDate.HasValue && endDate.HasValue && endDate.Value < startDate.Value)
                return BadRequest(new { message = "endDate must be greater than or equal to startDate." });

            try
            {
                var events = await _calendarService.GetEventsAsync(User, startDate, endDate);
                return Ok(events);
            }
            catch (UnauthorizedAccessException ex)
            {
                return Unauthorized(new { message = ex.Message });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetEventById(int id)
        {
            var calendarEvent = await _calendarService.GetEventByIdAsync(id, User);
            return calendarEvent == null ? NotFound(new { message = "Calendar event not found." }) : Ok(calendarEvent);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> CreateEvent([FromBody] CalendarEventRequestDto request)
        {
            if (!ModelState.IsValid) return ValidationProblem(ModelState);
            try
            {
                var created = await _calendarService.CreateEventAsync(request, User);
                return CreatedAtAction(nameof(GetEventById), new { id = created.Id }, created);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> UpdateEvent(int id, [FromBody] CalendarEventRequestDto request)
        {
            if (!ModelState.IsValid) return ValidationProblem(ModelState);
            try
            {
                var updated = await _calendarService.UpdateEventAsync(id, request);
                return updated == null ? NotFound(new { message = "Calendar event not found." }) : Ok(updated);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> DeleteEvent(int id)
        {
            var deleted = await _calendarService.DeleteEventAsync(id);
            return deleted ? Ok(new { message = "Calendar event deleted successfully." }) : NotFound(new { message = "Calendar event not found." });
        }

        // Admin/HR receive all active employee birthdays; Employees receive only their own birthday.
        [HttpGet("birthdays")]
        public async Task<IActionResult> GetBirthdays([FromQuery] DateTime? startDate, [FromQuery] DateTime? endDate)
        {
            if (startDate.HasValue && endDate.HasValue && endDate.Value < startDate.Value)
                return BadRequest(new { message = "endDate must be greater than or equal to startDate." });

            try
            {
                return Ok(await _calendarService.GetCompanyBirthdaysAsync(User, startDate, endDate));
            }
            catch (UnauthorizedAccessException ex)
            {
                return Unauthorized(new { message = ex.Message });
            }
        }

        [HttpGet("departments")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetDepartments() => Ok(await _calendarService.GetDepartmentsAsync());

        [HttpGet("employees")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetEmployees() => Ok(await _calendarService.GetEmployeesAsync());
    }
}

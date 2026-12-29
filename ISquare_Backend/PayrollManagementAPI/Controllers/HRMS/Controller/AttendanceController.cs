using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.Attendance;
using PayrollManagementAPI.Services.Attendance;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class AttendanceController : ControllerBase
    {
        private readonly IAttendanceService _service;

        public AttendanceController(IAttendanceService service)
        {
            _service = service;
        }

        [HttpGet]
        public async Task<IActionResult> GetByDate([FromQuery] DateTime? date)
        {
            var target = (date ?? DateTime.Today).Date;
            var records = await _service.GetAttendanceByDateAsync(target, User);
            return Ok(records);
        }

        [HttpGet("by-employee")]
        public async Task<IActionResult> GetByEmployee([FromQuery] int employeeId, [FromQuery] DateTime date)
        {
            if (employeeId <= 0)
                return BadRequest(new { message = "Valid employeeId is required." });

            var record = await _service.GetAttendanceByEmployeeAndDateAsync(employeeId, date);
            return record == null
                ? NotFound(new { message = "Employee not found." })
                : Ok(record);
        }

        [HttpPost("manual")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> AddManual([FromBody] CreateAttendanceDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var result = await _service.AddManualAttendanceAsync(dto);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpPost("biometric-punch")]
        [AllowAnonymous]
        public async Task<IActionResult> BiometricPunch([FromBody] BiometricPunchDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var result = await _service.ProcessBiometricPunchAsync(dto);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPost("bulk")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Bulk([FromBody] BulkAttendanceDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var count = await _service.ProcessBulkAttendanceAsync(dto);
                return Ok(new { message = $"Bulk attendance processed for {count} day(s).", count });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpPost("employee-entry")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> EmployeeEntry([FromBody] EmployeeAttendanceEntryDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var count = await _service.AddEmployeeAttendanceAsync(dto);
                return Ok(new { message = $"Attendance saved for {count} day(s).", count });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpPost("location-punch")]
        public async Task<IActionResult> LocationPunch([FromBody] AttendanceLocationPunchDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var result = await _service.ProcessLocationPunchAsync(dto);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }
    }
}

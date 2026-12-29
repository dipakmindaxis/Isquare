using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.Attendance;
using PayrollManagementAPI.Services.Attendance;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class AttendanceLocationLogController : ControllerBase
    {
        private readonly IAttendanceLocationLogService _service;

        public AttendanceLocationLogController(IAttendanceLocationLogService service)
        {
            _service = service;
        }

        [HttpPost]
        public async Task<IActionResult> SaveLog([FromBody] CreateAttendanceLocationLogDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            var saved = await _service.SaveLogAsync(dto);
            return Ok(saved);
        }

        [HttpGet("employee/{employeeId:int}")]
        public async Task<IActionResult> GetByEmployee(int employeeId)
        {
            var logs = await _service.GetByEmployeeAsync(employeeId);
            return Ok(logs);
        }

        [HttpGet("attendance/{attendanceId:int}")]
        public async Task<IActionResult> GetByAttendance(int attendanceId)
        {
            var logs = await _service.GetByAttendanceAsync(attendanceId);
            return Ok(logs);
        }
    }
}

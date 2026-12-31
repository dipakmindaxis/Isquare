using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.Payroll;
using PayrollManagementAPI.Services.Payroll;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/payslip")]
    [ApiController]
    [Authorize]
    public class PayslipController : ControllerBase
    {
        private readonly IPayslipService _service;

        public PayslipController(IPayslipService service)
        {
            _service = service;
        }

        private bool IsAdminOrHr()
        {
            return User.IsInRole("Admin") || User.IsInRole("HR");
        }

        private int? GetCurrentEmployeeId()
        {
            var raw = User.FindFirstValue("EmployeeId") ?? User.FindFirstValue("employeeId");
            return int.TryParse(raw, out var id) ? id : null;
        }

        [HttpGet("all-runs")]
        public async Task<IActionResult> GetAllRuns()
        {
            var result = await _service.GetAllRunsAsync();
            return Ok(result);
        }

        [HttpGet("summary")]
        public async Task<IActionResult> GetSummary([FromQuery] int month, [FromQuery] int year)
        {
            var result = await _service.GetSummaryAsync(month, year);
            return Ok(result);
        }

        [HttpGet("run")]
        public async Task<IActionResult> GetRun([FromQuery] int month, [FromQuery] int year)
        {
            var restrictEmpId = IsAdminOrHr() ? null : GetCurrentEmployeeId();
            var result = await _service.GetRunPayslipsAsync(month, year, restrictEmpId);
            return Ok(result);
        }

        [HttpPost("generate-all")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GenerateAll([FromBody] GenerateAllPayslipsRequestDto dto)
        {
            try
            {
                var count = await _service.GenerateAllPayslipsAsync(dto.Month, dto.Year);
                return Ok(new { generatedCount = count, message = $"Generated {count} payslip(s)." });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpGet("details/{id:int}")]
        public async Task<IActionResult> GetDetails(int id)
        {
            var restrictEmpId = IsAdminOrHr() ? null : GetCurrentEmployeeId();
            var detail = await _service.GetPayslipDetailsAsync(id, restrictEmpId);
            if (detail == null) return NotFound(new { message = "Payslip not found." });
            return Ok(detail);
        }

        [HttpGet("history")]
        public async Task<IActionResult> GetHistory()
        {
            var restrictEmpId = IsAdminOrHr() ? null : GetCurrentEmployeeId();
            var result = await _service.GetHistoryAsync(restrictEmpId);
            return Ok(result);
        }

        [HttpPost("mark-downloaded/{id:int}")]
        public async Task<IActionResult> MarkDownloaded(int id)
        {
            var updated = await _service.MarkDownloadedAsync(id);
            if (updated == null) return NotFound(new { message = "Payslip not found." });
            return Ok(updated);
        }

        [HttpPost("send-email-with-attachment")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> SendEmail([FromBody] SendPayslipEmailRequestDto dto)
        {
            try
            {
                var ok = await _service.SendEmailWithAttachmentAsync(dto);
                if (!ok) return NotFound(new { message = "Payslip not found." });
                return Ok(new { message = "Payslip email sent successfully." });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Failed to send payslip email: {ex.Message}" });
            }
        }
    }
}

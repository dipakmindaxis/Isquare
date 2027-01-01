using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.Payroll;
using PayrollManagementAPI.Services.Payroll;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin,HR")]
    public class PayrollController : ControllerBase
    {
        private readonly IPayrollService _service;

        public PayrollController(IPayrollService service)
        {
            _service = service;
        }

        private string GetActorName()
        {
            return User.FindFirstValue(ClaimTypes.Name)
                ?? User.FindFirstValue(ClaimTypes.Email)
                ?? "HR/Admin";
        }

        private int? GetEmployeeId()
        {
            var raw = User.FindFirstValue("EmployeeId") ?? User.FindFirstValue("employeeId");
            return int.TryParse(raw, out var id) ? id : null;
        }

        [HttpGet]
        public async Task<IActionResult> GetOverview([FromQuery] int month, [FromQuery] int year)
        {
            try
            {
                var result = await _service.GetOverviewAsync(month, year);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = ex.Message });
            }
        }

        [HttpPost]
        public async Task<IActionResult> RunPayroll([FromBody] RunPayrollRequestDto dto)
        {
            try
            {
                var result = await _service.RunPayrollAsync(dto.Month, dto.Year, GetActorName());
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = ex.Message });
            }
        }

        [HttpGet("history")]
        public async Task<IActionResult> GetHistory()
        {
            var result = await _service.GetHistoryAsync();
            return Ok(result);
        }

        [HttpGet("export")]
        public async Task<IActionResult> Export([FromQuery] int month, [FromQuery] int year)
        {
            try
            {
                var (content, fileName) = await _service.ExportExcelCsvAsync(month, year);
                return File(
                    content,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    fileName);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("verification")]
        public async Task<IActionResult> GetVerification([FromQuery] int month, [FromQuery] int year)
        {
            try
            {
                var result = await _service.GetVerificationSummaryAsync(month, year);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPost("verification/approve")]
        public async Task<IActionResult> ApproveVerification([FromBody] PayrollVerificationApprovalDto dto)
        {
            try
            {
                var result = await _service.CompleteVerificationAsync(dto.Month, dto.Year, dto.Remarks, GetActorName());
                return Ok(result);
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

        [HttpPost("verification/complete")]
        public async Task<IActionResult> CompleteVerification([FromBody] PayrollVerificationApprovalDto dto)
        {
            try
            {
                var result = await _service.CompleteVerificationAsync(dto.Month, dto.Year, dto.Remarks, GetActorName());
                return Ok(result);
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

        [HttpPost("verification/leave/{leaveRequestId:int}/approve")]
        public async Task<IActionResult> ApproveLeave(int leaveRequestId)
        {
            var ok = await _service.ApproveLeaveAsync(leaveRequestId, GetEmployeeId());
            if (!ok) return NotFound(new { message = "Leave request not found." });
            return Ok(new { message = "Leave request approved." });
        }

        [HttpPost("verification/leave/{leaveRequestId:int}/reject")]
        public async Task<IActionResult> RejectLeave(int leaveRequestId)
        {
            var ok = await _service.RejectLeaveAsync(leaveRequestId, GetEmployeeId());
            if (!ok) return NotFound(new { message = "Leave request not found." });
            return Ok(new { message = "Leave request rejected." });
        }
    }
}

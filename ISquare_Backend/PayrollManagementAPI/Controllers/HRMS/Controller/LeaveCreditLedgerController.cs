using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.LeaveCreditLedger;
using PayrollManagementAPI.Services.LeaveCreditLedger;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/LeaveCreditLedger")]
    [ApiController]
    [Authorize]
    public class LeaveCreditLedgerController : ControllerBase
    {
        private readonly ILeaveCreditLedgerService _service;

        public LeaveCreditLedgerController(ILeaveCreditLedgerService service)
        {
            _service = service;
        }

        private int? GetCurrentEmployeeId()
        {
            return int.TryParse(User.FindFirstValue("EmployeeId"), out int employeeId)
                ? employeeId
                : null;
        }

        [HttpGet("employee/{employeeId}/leave-type/{leaveTypeId}")]
        public async Task<IActionResult> GetEmployeeLedger(int employeeId, int leaveTypeId)
        {
            var result = await _service.GetEmployeeLedgerAsync(employeeId, leaveTypeId);
            return Ok(result);
        }

        [HttpGet("all")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAllLedger()
        {
            var result = await _service.GetAllLedgerAsync();
            return Ok(result);
        }

        [HttpPost("credit")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> CreditCompOff([FromBody] LeaveCreditCreateDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var result = await _service.CreditCompOffAsync(dto, GetCurrentEmployeeId());

            if (!result.Success)
                return BadRequest(new { success = false, message = result.Message });

            return Ok(new { success = true, message = result.Message });
        }
    }
}

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.SalaryStructure;
using PayrollManagementAPI.Services.SalaryStructure;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class SalaryStructureController : ControllerBase
    {
        private readonly ISalaryStructureService _service;

        public SalaryStructureController(ISalaryStructureService service)
        {
            _service = service;
        }

        [HttpGet("view")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAll()
        {
            var list = await _service.GetAllAsync();
            return Ok(list);
        }

        [HttpGet("dashboard-stats")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetDashboardStats()
        {
            var stats = await _service.GetDashboardStatsAsync();
            return Ok(stats);
        }

        [HttpGet("employee/{employeeId:int}")]
        public async Task<IActionResult> GetByEmployee(int employeeId, [FromQuery] DateTime? effectiveDate)
        {
            var detail = await _service.GetByEmployeeAsync(employeeId, effectiveDate);
            return detail == null
                ? NotFound(new { message = $"Salary structure for employee #{employeeId} not found." })
                : Ok(detail);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Create([FromBody] SaveSalaryStructureDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var saved = await _service.SaveAsync(dto, false);
                return Ok(saved);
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

        [HttpPut("{employeeId:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Update(int employeeId, [FromBody] SaveSalaryStructureDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            dto.EmployeeID = employeeId;
            try
            {
                var saved = await _service.SaveAsync(dto, false);
                return Ok(saved);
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

        [HttpPost("{employeeId:int}/revise")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Revise(int employeeId, [FromBody] SaveSalaryStructureDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            dto.EmployeeID = employeeId;
            try
            {
                var saved = await _service.SaveAsync(dto, true);
                return Ok(saved);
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

        [HttpDelete("{employeeId:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Delete(int employeeId)
        {
            var deleted = await _service.DeleteByEmployeeAsync(employeeId);
            return deleted
                ? Ok(new { message = "Salary structure deleted successfully." })
                : NotFound(new { message = $"Salary structure for employee #{employeeId} not found." });
        }
    }
}

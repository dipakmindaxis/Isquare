using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.WeekOff;
using PayrollManagementAPI.Services.WeekOff;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/week-offs")]
    [ApiController]
    [Authorize]
    public class WeekOffController : ControllerBase
    {
        private readonly IWeekOffService _service;

        public WeekOffController(IWeekOffService service)
        {
            _service = service;
        }

        private int CallerEmployeeId
        {
            get
            {
                var raw = User.FindFirstValue("EmployeeId")
                    ?? User.Claims.FirstOrDefault(c => string.Equals(c.Type, "EmployeeId", StringComparison.OrdinalIgnoreCase))?.Value;
                return int.TryParse(raw, out var id) ? id : 0;
            }
        }

        [HttpGet]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAll(
            [FromQuery] string? search = null,
            [FromQuery] string? assignmentType = null,
            [FromQuery] int? workLocationId = null,
            [FromQuery] bool? isActive = null)
        {
            try
            {
                var items = await _service.GetAllAsync(search, assignmentType, workLocationId, isActive);
                return Ok(items);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("summary")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetSummary()
            => Ok(await _service.GetSummaryAsync());

        [HttpGet("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetById(int id)
        {
            var item = await _service.GetByIdAsync(id);
            return item == null
                ? NotFound(new { message = $"Week off configuration with ID {id} not found." })
                : Ok(item);
        }

        [HttpGet("employee/{employeeId:int}/effective")]
        public async Task<IActionResult> ResolveForEmployee(int employeeId)
        {
            if (!User.IsInRole("Admin") && !User.IsInRole("HR") && CallerEmployeeId != employeeId)
                return Forbid();

            var resolved = await _service.ResolveEmployeeWeekOffAsync(employeeId);
            return resolved == null
                ? NotFound(new { message = $"Active employee with ID {employeeId} not found." })
                : Ok(resolved);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Create([FromBody] SaveWeekOffDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var created = await _service.CreateAsync(dto, CallerEmployeeId);
                return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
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

        [HttpPut("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Update(int id, [FromBody] SaveWeekOffDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var updated = await _service.UpdateAsync(id, dto, CallerEmployeeId);
                return updated == null
                    ? NotFound(new { message = $"Week off configuration with ID {id} not found." })
                    : Ok(updated);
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

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Delete(int id)
        {
            var deleted = await _service.DeleteAsync(id, CallerEmployeeId);
            return deleted
                ? Ok(new { message = "Week off configuration deleted successfully." })
                : NotFound(new { message = $"Week off configuration with ID {id} not found." });
        }
    }
}

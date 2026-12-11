
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.Onboarding;
using PayrollManagementAPI.Services.Onboarding;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/onboarding-checklist-master")]
    [ApiController]
    [Authorize(Roles = "Admin,HR")]
    public class OnboardingChecklistMasterController : ControllerBase
    {
        private readonly IOnboardingChecklistMasterService _service;

        public OnboardingChecklistMasterController(IOnboardingChecklistMasterService service)
        {
            _service = service;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] bool activeOnly = false)
        {
            var items = await _service.GetAllAsync(activeOnly);
            return Ok(items);
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            var item = await _service.GetByIdAsync(id);
            return item == null
                ? NotFound(new { message = $"Checklist item with ID {id} not found." })
                : Ok(item);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateUpdateOnboardingChecklistMasterDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var created = await _service.CreateAsync(dto);
                return CreatedAtAction(nameof(GetById), new { id = created.ID }, created);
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
        public async Task<IActionResult> Update(int id, [FromBody] CreateUpdateOnboardingChecklistMasterDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var updated = await _service.UpdateAsync(id, dto);
                return updated == null
                    ? NotFound(new { message = $"Checklist item with ID {id} not found." })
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
        public async Task<IActionResult> Delete(int id)
        {
            var deleted = await _service.DeleteAsync(id);
            return deleted
                ? Ok(new { message = "Checklist item deleted successfully." })
                : NotFound(new { message = $"Checklist item with ID {id} not found." });
        }
    }
}

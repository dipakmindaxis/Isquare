
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.Onboarding;
using PayrollManagementAPI.Services.Onboarding;
using System.Security.Claims;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/onboarding")]
    [ApiController]
    [Authorize]
    public class OnboardingController : ControllerBase
    {
        private readonly IOnboardingService _service;

        public OnboardingController(IOnboardingService service)
        {
            _service = service;
        }

        private int GetCallerEmployeeId()
        {
            return int.TryParse(User.FindFirstValue("EmployeeId"), out var employeeId) ? employeeId : 0;
        }

        [HttpGet]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAll()
        {
            var records = await _service.GetAllAsync();
            return Ok(records);
        }

        [HttpGet("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetById(int id)
        {
            var record = await _service.GetByIdAsync(id);
            return record == null
                ? NotFound(new { message = $"Onboarding record with ID {id} not found." })
                : Ok(record);
        }

        [HttpGet("my")]
        [Authorize(Roles = "Admin,HR,Employee")]
        public async Task<IActionResult> GetMyOnboarding()
        {
            var employeeId = GetCallerEmployeeId();
            if (employeeId <= 0)
                return Unauthorized(new { message = "EmployeeId claim is missing from the authenticated user." });

            var record = await _service.GetMyOnboardingAsync(employeeId);
            return Ok(record);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Initiate([FromBody] InitiateOnboardingDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var created = await _service.InitiateAsync(dto);
                return CreatedAtAction(nameof(GetById), new { id = created.ID }, created);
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

        [HttpPut("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Update(int id, [FromBody] UpdateOnboardingDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var updated = await _service.UpdateAsync(id, dto);
                return updated == null
                    ? NotFound(new { message = $"Onboarding record with ID {id} not found." })
                    : Ok(updated);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPatch("{id:int}/checklist/{itemId:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> UpdateChecklistItem(
            int id,
            int itemId,
            [FromBody] UpdateChecklistItemStatusDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var updated = await _service.UpdateChecklistItemAsync(id, itemId, dto);
                return updated == null
                    ? NotFound(new { message = "Onboarding record or checklist item not found." })
                    : Ok(updated);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPatch("my/checklist/{itemId:int}")]
        [Authorize(Roles = "Admin,HR,Employee")]
        public async Task<IActionResult> UpdateMyChecklistItem(
            int itemId,
            [FromBody] UpdateChecklistItemStatusDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            var employeeId = GetCallerEmployeeId();
            if (employeeId <= 0)
                return Unauthorized(new { message = "EmployeeId claim is missing from the authenticated user." });

            try
            {
                var updated = await _service.UpdateMyChecklistItemAsync(employeeId, itemId, dto);
                return updated == null
                    ? NotFound(new { message = "Onboarding record or checklist item not found." })
                    : Ok(updated);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPost("my/complete")]
        [Authorize(Roles = "Admin,HR,Employee")]
        public async Task<IActionResult> CompleteMyOnboarding()
        {
            var employeeId = GetCallerEmployeeId();
            if (employeeId <= 0)
                return Unauthorized(new { message = "EmployeeId claim is missing from the authenticated user." });

            try
            {
                var updated = await _service.CompleteMyOnboardingAsync(employeeId);
                return updated == null
                    ? NotFound(new { message = "No active onboarding record found for your account." })
                    : Ok(updated);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Delete(int id)
        {
            var deleted = await _service.DeleteAsync(id);
            return deleted
                ? Ok(new { message = "Onboarding record deleted successfully." })
                : NotFound(new { message = $"Onboarding record with ID {id} not found." });
        }

        [HttpGet("email-history")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetEmailHistory(
            [FromQuery] string? search,
            [FromQuery] string? status,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 10)
        {
            var result = await _service.GetEmailHistoryAsync(new OnboardingEmailHistoryFilterDto
            {
                Search = search,
                Status = status,
                Page = page,
                PageSize = pageSize
            });
            return Ok(result);
        }

        [HttpGet("email-history/{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetEmailHistoryById(int id)
        {
            var record = await _service.GetEmailHistoryByIdAsync(id);
            return record == null
                ? NotFound(new { message = $"Email history record with ID {id} not found." })
                : Ok(record);
        }

        [HttpPut("email-history/{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> UpdateEmailHistory(int id, [FromBody] UpdateOnboardingEmailQueueDto dto)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            try
            {
                var updated = await _service.UpdateEmailHistoryAsync(id, dto);
                return updated == null
                    ? NotFound(new { message = $"Email history record with ID {id} not found." })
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

        [HttpPost("email-history/{id:int}/send")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> SendEmailHistory(int id)
        {
            var employeeId = GetCallerEmployeeId();
            var result = await _service.SendEmailHistoryAsync(id, employeeId);
            if (!result.Success)
            {
                return result.Record == null
                    ? NotFound(result)
                    : BadRequest(result);
            }
            return Ok(result);
        }
    }
}

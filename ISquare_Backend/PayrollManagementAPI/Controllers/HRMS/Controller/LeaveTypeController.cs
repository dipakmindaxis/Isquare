
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using PayrollManagementAPI.DTO.LeaveType;
using PayrollManagementAPI.Services.LeaveType;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/leave-types")]
    [ApiController]
    [Authorize]
    public class LeaveTypeController : ControllerBase
    {
        private readonly ILeaveTypeService _service;
        private readonly ILogger<LeaveTypeController> _logger;

        public LeaveTypeController(
            ILeaveTypeService service,
            ILogger<LeaveTypeController> logger)
        {
            _service = service;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var result = await _service.GetAllLeaveTypesAsync();
            return Ok(result);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var result = await _service.GetLeaveTypeByIdAsync(id);

            if (result == null)
                return NotFound(new { message = "Leave type not found." });

            return Ok(result);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Create(
            [FromBody] LeaveTypeCreateDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _service.CreateLeaveTypeAsync(dto);

                return CreatedAtAction(
                    nameof(GetById),
                    new { id = result.ID },
                    result);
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
                _logger.LogError(ex, "Error creating Leave Type.");

                return StatusCode(500, new
                {
                    message = "An error occurred while creating leave type."
                });
            }
        }

        [HttpPut("{id}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] LeaveTypeCreateDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _service.UpdateLeaveTypeAsync(id, dto);

                if (!result)
                    return NotFound(new { message = "Leave type not found." });

                return Ok(new { message = "Leave type updated successfully." });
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
                _logger.LogError(ex, "Error updating Leave Type ID: {Id}", id);

                return StatusCode(500, new
                {
                    message = "An error occurred while updating leave type."
                });
            }
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Delete(int id)
        {
            try
            {
                var result = await _service.DeleteLeaveTypeAsync(id);

                if (!result)
                    return NotFound(new { message = "Leave type not found." });

                return Ok(new
                {
                    message = "Leave type deactivated successfully."
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting Leave Type ID: {Id}", id);

                return StatusCode(500, new
                {
                    message = "An error occurred while deleting leave type."
                });
            }
        }
    }
}


using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.LeaveDetails;
using PayrollManagementAPI.Services.LeaveAllocation;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/leave-allocations")]
    [ApiController]
    [Authorize]
    public class LeaveAllocationController : ControllerBase
    {
        private readonly ILeaveAllocationService _service;
        private readonly ILogger<LeaveAllocationController> _logger;

        public LeaveAllocationController(
            ILeaveAllocationService service,
            ILogger<LeaveAllocationController> logger)
        {
            _service = service;
            _logger = logger;
        }

        // POST: api/leave-allocations/allocate-all
        [HttpPost("allocate-all")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> AllocateToAll(
            [FromBody] LeaveAllocationDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var count = await _service.AllocateToAllEmployeesAsync(dto);

                return Ok(new
                {
                    message = count > 0
                        ? "Leave allocation completed successfully."
                        : "All active employees already have this leave allocation.",
                    allocatedEmployees = count
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during bulk leave allocation.");

                return StatusCode(500, new
                {
                    message = "An error occurred while allocating leaves."
                });
            }
        }

        // POST: api/leave-allocations
        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> AllocateToEmployee(
            [FromBody] LeaveAllocationDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _service.AllocateToEmployeeAsync(dto);

                if (!result)
                {
                    return BadRequest(new
                    {
                        message = "Unable to allocate leave."
                    });
                }

                return Ok(new
                {
                    message = "Leave allocated to employee successfully."
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error allocating leave to employee.");

                return StatusCode(500, new
                {
                    message = "An error occurred while allocating leave."
                });
            }
        }

        // GET: api/leave-allocations?financialYear=2026
        [HttpGet]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAllocations(
            [FromQuery] int financialYear,
            [FromQuery] int? leaveTypeId = null)
        {
            if (financialYear < 2000 || financialYear > 9999)
            {
                return BadRequest(new
                {
                    message = "Invalid financial year."
                });
            }

            var result = await _service.GetAllocationsAsync(
                financialYear,
                leaveTypeId
            );

            return Ok(result);
        }

        // PUT: api/leave-allocations/{id}
        [HttpPut("{id}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> UpdateAllocation(
            int id,
            [FromBody] LeaveAllocationDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _service.UpdateAllocationAsync(id, dto);

                if (!result)
                {
                    return NotFound(new
                    {
                        message = "Leave allocation not found."
                    });
                }

                return Ok(new
                {
                    message = "Leave allocation updated successfully."
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Error updating leave allocation ID: {Id}",
                    id
                );

                return StatusCode(500, new
                {
                    message = "An error occurred while updating leave allocation."
                });
            }
        }

        // DELETE: api/leave-allocations/{id}
        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> DeleteAllocation(int id)
        {
            if (id <= 0)
            {
                return BadRequest(new
                {
                    message = "Invalid leave allocation ID."
                });
            }

            try
            {
                var result = await _service.DeleteAllocationAsync(id);

                if (!result)
                {
                    return NotFound(new
                    {
                        message = "Leave allocation not found."
                    });
                }

                return Ok(new
                {
                    message = "Leave allocation deleted successfully."
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Error deleting leave allocation ID: {Id}",
                    id
                );

                return StatusCode(500, new
                {
                    message = "An error occurred while deleting leave allocation."
                });
            }
        }
    }
}

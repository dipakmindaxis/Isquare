
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using PayrollManagementAPI.DTO.SalaryComponent;
using PayrollManagementAPI.Services.SalaryComponent;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/salary-components")]
    [ApiController]
    [Authorize]
    public class SalaryComponentController : ControllerBase
    {
        private readonly ISalaryComponentService _service;
        private readonly ILogger<SalaryComponentController> _logger;

        public SalaryComponentController(
            ISalaryComponentService service,
            ILogger<SalaryComponentController> logger)
        {
            _service = service;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var result = await _service.GetAllSalaryComponentsAsync();
            return Ok(result);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var result = await _service.GetSalaryComponentByIdAsync(id);

            if (result == null)
                return NotFound(new
                {
                    message = "Salary component not found."
                });

            return Ok(result);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Create(
            [FromBody] SalaryComponentCreateDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _service.CreateSalaryComponentAsync(dto);

                return CreatedAtAction(
                    nameof(GetById),
                    new { id = result.Id },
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
                _logger.LogError(ex, "Error creating Salary Component.");

                return StatusCode(500, new
                {
                    message = "An error occurred while creating salary component."
                });
            }
        }

        [HttpPut("{id}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] SalaryComponentCreateDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _service.UpdateSalaryComponentAsync(id, dto);

                if (!result)
                    return NotFound(new
                    {
                        message = "Salary component not found."
                    });

                return Ok(new
                {
                    message = "Salary component updated successfully."
                });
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
                _logger.LogError(
                    ex, "Error updating Salary Component ID: {Id}", id);

                return StatusCode(500, new
                {
                    message = "An error occurred while updating salary component."
                });
            }
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Delete(int id)
        {
            try
            {
                var result = await _service.DeleteSalaryComponentAsync(id);

                if (!result)
                    return NotFound(new
                    {
                        message = "Salary component not found."
                    });

                return Ok(new
                {
                    message = "Salary component deactivated successfully."
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex, "Error deleting Salary Component ID: {Id}", id);

                return StatusCode(500, new
                {
                    message = "An error occurred while deleting salary component."
                });
            }
        }
    }
}

using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.ExitChecklistMaster;
using PayrollManagementAPI.Services.ExitChecklistMaster;

namespace PayrollManagementAPI.Controllers.HRMS.Controller
{
    [Route("api/[controller]")]
    [ApiController]
    public class ExitChecklistMasterController : ControllerBase
    {
        private readonly IExitChecklistMasterService _service;

        public ExitChecklistMasterController(
            IExitChecklistMasterService service)
        {
            _service = service;
        }

        // GET: api/ExitChecklistMaster
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            try
            {
                var result = await _service.GetAllAsync();
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    message = "Error fetching exit checklist records.",
                    error = ex.Message
                });
            }
        }

        // GET: api/ExitChecklistMaster/1
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            try
            {
                var result = await _service.GetByIdAsync(id);

                if (result == null)
                {
                    return NotFound(new
                    {
                        message = "Exit checklist record not found."
                    });
                }

                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    message = "Error fetching exit checklist record.",
                    error = ex.Message
                });
            }
        }

        // POST: api/ExitChecklistMaster
        [HttpPost]
        public async Task<IActionResult> Create(
            [FromBody] CreateExitChecklistMasterDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(ModelState);

                var result = await _service.CreateAsync(dto);

                return CreatedAtAction(
                    nameof(GetById),
                    new { id = result.Id },
                    result
                );
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    message = "Error creating exit checklist record.",
                    error = ex.Message
                });
            }
        }

        // PUT: api/ExitChecklistMaster/1
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] CreateExitChecklistMasterDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(ModelState);

                var result = await _service.UpdateAsync(id, dto);

                if (result == null)
                {
                    return NotFound(new
                    {
                        message = "Exit checklist record not found."
                    });
                }

                return Ok(new
                {
                    message = "Exit checklist updated successfully.",
                    data = result
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    message = "Error updating exit checklist record.",
                    error = ex.Message
                });
            }
        }

        // DELETE: api/ExitChecklistMaster/1
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            try
            {
                var result = await _service.DeleteAsync(id);

                if (!result)
                {
                    return NotFound(new
                    {
                        message = "Exit checklist record not found."
                    });
                }

                return Ok(new
                {
                    message = "Exit checklist deleted successfully."
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    message = "Error deleting exit checklist record.",
                    error = ex.Message
                });
            }
        }
    }
}
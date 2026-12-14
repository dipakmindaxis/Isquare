using CompanyPlatform.CRM.DTO.QuotationStatus;
using CompanyPlatform.CRM.Services.QuotationStatus;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CompanyPlatform.CRM.Controllers
{
    [ApiController]
    [Route("api/quotation-status")]
    [Authorize]
    public class QuotationStatusController : ControllerBase
    {
        private readonly IQuotationStatusService _service;

        public QuotationStatusController(IQuotationStatusService service)
        {
            _service = service;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<QuotationStatusResponseDto>>> GetAll()
        {
            var result = await _service.GetAllAsync();
            return Ok(result);
        }

        [HttpGet("active")]
        public async Task<ActionResult<IEnumerable<QuotationStatusResponseDto>>> GetActive()
        {
            var result = await _service.GetActiveForDropdownAsync();
            return Ok(result);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<QuotationStatusResponseDto>> GetById(int id)
        {
            var result = await _service.GetByIdAsync(id);
            if (result == null)
            {
                return NotFound(new { message = $"Quotation Status with ID {id} not found." });
            }
            return Ok(result);
        }

        [HttpPost]
        public async Task<ActionResult<QuotationStatusResponseDto>> Create([FromBody] QuotationStatusCreateDto dto)
        {
            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            try
            {
                var created = await _service.CreateAsync(dto);
                return CreatedAtAction(nameof(GetById), new { id = created.QuotationStatusId }, created);
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<QuotationStatusResponseDto>> Update(int id, [FromBody] QuotationStatusUpdateDto dto)
        {
            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            try
            {
                var updated = await _service.UpdateAsync(id, dto);
                if (updated == null)
                {
                    return NotFound(new { message = $"Quotation Status with ID {id} not found." });
                }
                return Ok(updated);
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var success = await _service.DeleteAsync(id);
            if (!success)
            {
                return NotFound(new { message = $"Quotation Status with ID {id} not found." });
            }
            return NoContent();
        }
    }
}

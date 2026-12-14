using System.Security.Claims;
using CompanyPlatform.CRM.DTO.Quotation;
using CompanyPlatform.CRM.Services.Quotation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace CompanyPlatform.CRM.Controllers
{
    [Route("api/quotation")]
    [ApiController]
    [Authorize]
    public class QuotationController : ControllerBase
    {
        private readonly IQuotationService _quotationService;
        private readonly IQuotationCustomerResponseService _customerResponseService;
        private readonly ILogger<QuotationController> _logger;

        public QuotationController(
            IQuotationService quotationService,
            IQuotationCustomerResponseService customerResponseService,
            ILogger<QuotationController> logger)
        {
            _quotationService = quotationService;
            _customerResponseService = customerResponseService;
            _logger = logger;
        }

        // GET: api/quotation
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var quotations =
                await _quotationService.GetAllQuotationsAsync();

            return Ok(quotations);
        }

        // GET: api/quotation/1
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var quotation =
                await _quotationService.GetQuotationByIdAsync(id);

            if (quotation == null)
            {
                return NotFound(new
                {
                    Message = "Quotation not found."
                });
            }

            return Ok(quotation);
        }

        // GET: api/quotation/preview-reference?customerId=1&enquiryId=2
        [HttpGet("preview-reference")]
        public async Task<IActionResult> PreviewReference(
            [FromQuery] int customerId,
            [FromQuery] int? enquiryId = null)
        {
            if (customerId <= 0 && (!enquiryId.HasValue || enquiryId.Value <= 0))
            {
                return BadRequest(new { Message = "CustomerId or EnquiryId is required." });
            }

            try
            {
                var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                var preview = await _quotationService.PreviewQuotationReferenceAsync(customerId, enquiryId, userId);
                return Ok(preview);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { Message = ex.Message });
            }
        }

        // POST: api/quotation
        [HttpPost]
        public async Task<IActionResult> Create(
            [FromBody] QuotationDto quotationDto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                var createdQuotation =
                    await _quotationService.CreateQuotationAsync(
                        quotationDto,
                        userId);

                return Ok(createdQuotation);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { Message = ex.Message });
            }
        }

        // PUT: api/quotation/1
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(
            int id, [FromBody] QuotationDto quotationDto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var updated =
                    await _quotationService.UpdateQuotationAsync(
                        id, quotationDto);

                if (!updated)
                {
                    return NotFound(new
                    {
                        Message = "Quotation not found."
                    });
                }

                return Ok(new
                {
                    Message = "Quotation updated successfully."
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { Message = ex.Message });
            }
        }

        // PATCH: api/quotation/1/status
        // PUT: api/quotation/1/status
        [HttpPatch("{id:int}/status")]
        [HttpPut("{id:int}/status")]
        public async Task<IActionResult> UpdateStatus(
            int id, [FromBody] UpdateQuotationStatusDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _quotationService.UpdateStatusAsync(id, dto.Status);

                if (result == null)
                {
                    return NotFound(new
                    {
                        Message = "Quotation not found."
                    });
                }

                return Ok(new
                {
                    Message = "Quotation status updated successfully.",
                    Data = result
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { Message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating status for quotation {Id}", id);
                return StatusCode(500, new
                {
                    Message = "An error occurred while updating the quotation status."
                });
            }
        }

        // DELETE: api/quotation/1
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var deleted =
                await _quotationService.DeleteQuotationAsync(id);

            if (!deleted)
            {
                return NotFound(new
                {
                    Message = "Quotation not found."
                });
            }

            return Ok(new
            {
                Message = "Quotation deleted successfully."
            });
        }

        // POST: api/quotation/1/send-email
        [HttpPost("{id:int}/send-email")]
        public async Task<IActionResult> SendEmail(
            int id,
            [FromBody] SendQuotationEmailDto? dto = null)
        {
            try
            {
                var result = await _customerResponseService.SendQuotationEmailAsync(id, dto);
                return Ok(new
                {
                    Message = $"Quotation email sent successfully to {result.CustomerEmail}.",
                    Data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { Message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { Message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error sending quotation email for Quotation {Id}", id);
                return StatusCode(500, new
                {
                    Message = "Failed to send quotation email. Please check SMTP configuration and customer email address."
                });
            }
        }

        // GET: api/quotation/customer-responses
        [HttpGet("customer-responses")]
        public async Task<IActionResult> GetAllCustomerResponses()
        {
            var responses = await _customerResponseService.GetAllResponsesAsync();
            return Ok(responses);
        }

        // GET: api/quotation/1/customer-responses
        [HttpGet("{id:int}/customer-responses")]
        public async Task<IActionResult> GetCustomerResponses(int id)
        {
            var responses = await _customerResponseService.GetResponsesByQuotationIdAsync(id);
            return Ok(responses);
        }

        // GET: api/quotation/public/{publicResponseId}
        [HttpGet("public/{publicResponseId:guid}")]
        [AllowAnonymous]
        public async Task<IActionResult> GetPublicQuotation(Guid publicResponseId)
        {
            var result = await _customerResponseService.GetPublicQuotationAsync(publicResponseId);
            if (result == null)
            {
                return NotFound(new { Message = "Invalid or unavailable quotation link." });
            }
            return Ok(result);
        }

        // POST: api/quotation/public/{publicResponseId}/respond
        [HttpPost("public/{publicResponseId:guid}/respond")]
        [AllowAnonymous]
        public async Task<IActionResult> SubmitCustomerDecision(
            Guid publicResponseId,
            [FromBody] QuotationCustomerDecisionDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _customerResponseService.SubmitCustomerDecisionAsync(publicResponseId, dto);
                var message = result.ResponseStatus.Equals("Accepted", StringComparison.OrdinalIgnoreCase)
                    ? "Quotation Accepted Successfully"
                    : "Quotation Rejected";
                return Ok(new
                {
                    Message = message,
                    Data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { Message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { Message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { Message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error recording customer response for {PublicResponseId}", publicResponseId);
                return StatusCode(500, new
                {
                    Message = "An error occurred while recording your response."
                });
            }
        }
    }
}
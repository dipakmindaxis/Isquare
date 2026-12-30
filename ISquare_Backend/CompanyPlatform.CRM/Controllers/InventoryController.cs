using System.Security.Claims;
using CompanyPlatform.Core.Data;
using CompanyPlatform.CRM.DTO.Inventory;
using CompanyPlatform.CRM.Services.Inventory;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace CompanyPlatform.CRM.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class InventoryController : ControllerBase
    {
        private readonly IInventoryService _inventoryService;
        private readonly ApplicationDBContext _context;
        private readonly ILogger<InventoryController> _logger;

        public InventoryController(
            IInventoryService inventoryService,
            ApplicationDBContext context,
            ILogger<InventoryController> logger)
        {
            _inventoryService = inventoryService;
            _context = context;
            _logger = logger;
        }

        private async Task<(int? UserId, string? UserName)> GetCurrentActorAsync()
        {
            var empClaim = User.FindFirstValue("EmployeeId");
            int? userId = int.TryParse(empClaim, out int parsedId) && parsedId > 0 ? parsedId : null;

            string? name = User.FindFirstValue("FullName");
            if (string.IsNullOrWhiteSpace(name) && userId.HasValue)
            {
                var emp = await _context.Tbl_Employee
                    .AsNoTracking()
                    .Where(e => e.ID == userId.Value && !e.IsDeleted)
                    .Select(e => new { e.FirstName, e.LastName })
                    .FirstOrDefaultAsync();
                if (emp != null)
                {
                    name = $"{emp.FirstName} {emp.LastName}".Trim();
                }
            }

            name ??= User.FindFirstValue(ClaimTypes.Name) ?? User.FindFirstValue(ClaimTypes.Email);
            return (userId, name);
        }

        [HttpGet("summary")]
        public async Task<IActionResult> GetSummary(
            [FromQuery] string? status = null,
            [FromQuery] int? sectorId = null,
            [FromQuery] int? categoryId = null,
            [FromQuery] string? brand = null,
            [FromQuery] string? model = null,
            [FromQuery] string? size = null,
            [FromQuery] string? search = null)
        {
            var summary = await _inventoryService.GetSummaryAsync(status, sectorId, categoryId, brand, model, size, search);
            return Ok(summary);
        }

        [HttpGet("transactions")]
        public async Task<IActionResult> GetTransactions([FromQuery] int? productId = null)
        {
            var logs = await _inventoryService.GetTransactionsAsync(productId);
            return Ok(logs);
        }

        [HttpGet("transactions/product/{productId:int}")]
        public async Task<IActionResult> GetProductTransactions(int productId)
        {
            if (productId <= 0)
                return BadRequest(new { message = "Valid productId is required." });

            var logs = await _inventoryService.GetTransactionsAsync(productId);
            return Ok(logs);
        }

        [HttpGet("scrap-history")]
        public async Task<IActionResult> GetScrapHistory([FromQuery] int? productId = null)
        {
            var history = await _inventoryService.GetScrapHistoryAsync(productId);
            return Ok(history);
        }

        [HttpPost("adjust")]
        public async Task<IActionResult> AdjustStock([FromBody] InventoryAdjustRequestDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var result = await _inventoryService.AdjustStockAsync(dto, userId, userName);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error adjusting stock for Product {ProductId}", dto.ProductId);
                return StatusCode(500, new { message = "An error occurred while adjusting stock." });
            }
        }

        [HttpPost("scrap")]
        public async Task<IActionResult> ScrapStock([FromBody] InventoryScrapRequestDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var result = await _inventoryService.ScrapStockAsync(dto, userId, userName);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error scrapping stock for Product {ProductId}", dto.ProductId);
                return StatusCode(500, new { message = "An error occurred while scrapping stock." });
            }
        }

        [HttpGet("dashboard")]
        public async Task<IActionResult> GetDashboard()
        {
            return Ok(await _inventoryService.GetDashboardAsync());
        }

        [HttpGet("returns")]
        public async Task<IActionResult> GetReturns([FromQuery] string? returnType = null)
        {
            return Ok(await _inventoryService.GetReturnsAsync(returnType));
        }

        [HttpPost("returns")]
        public async Task<IActionResult> CreateReturn([FromBody] CreateInventoryReturnDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var created = await _inventoryService.CreateReturnAsync(dto, userId, userName);
                return Ok(created);
            }
            catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpGet("samples")]
        public async Task<IActionResult> GetSamples()
        {
            return Ok(await _inventoryService.GetSamplesAsync());
        }

        [HttpPost("samples")]
        public async Task<IActionResult> IssueSample([FromBody] CreateInventorySampleDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var created = await _inventoryService.IssueSampleAsync(dto, userId, userName);
                return Ok(created);
            }
            catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpPost("samples/{id:int}/return")]
        public async Task<IActionResult> ReturnSample(int id, [FromBody] ReturnInventorySampleDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var updated = await _inventoryService.ReturnSampleAsync(id, dto, userId, userName);
                return Ok(updated);
            }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpPost("samples/{id:int}/close")]
        public async Task<IActionResult> CloseSample(int id)
        {
            var (userId, userName) = await GetCurrentActorAsync();
            bool ok = await _inventoryService.CloseSampleAsync(id, userId, userName);
            return ok ? Ok(new { message = "Sample closed." }) : NotFound(new { message = "Sample not found." });
        }

        [HttpGet("audits")]
        public async Task<IActionResult> GetAudits()
        {
            return Ok(await _inventoryService.GetAuditsAsync());
        }

        [HttpGet("audits/{id:int}")]
        public async Task<IActionResult> GetAuditById(int id)
        {
            var audit = await _inventoryService.GetAuditByIdAsync(id);
            return audit == null ? NotFound(new { message = "Stock audit not found." }) : Ok(audit);
        }

        [HttpPost("audits")]
        public async Task<IActionResult> CreateAudit([FromBody] CreateStockAuditDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var created = await _inventoryService.CreateAuditAsync(dto, userId, userName);
                return Ok(created);
            }
            catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpGet("valuation")]
        public async Task<IActionResult> GetValuation()
        {
            return Ok(await _inventoryService.GetValuationAsync());
        }

        [HttpGet("ageing")]
        public async Task<IActionResult> GetAgeing()
        {
            return Ok(await _inventoryService.GetAgeingAsync());
        }

        [HttpPost("bulk-adjust")]
        public async Task<IActionResult> BulkAdjust([FromBody] List<BulkStockImportRowDto> rows)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var result = await _inventoryService.BulkImportAdjustmentsAsync(rows, userId, userName);
                return Ok(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in bulk stock import");
                return StatusCode(500, new { message = ex.Message });
            }
        }
    }
}

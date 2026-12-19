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

            if (string.IsNullOrWhiteSpace(name))
                name = User.FindFirstValue(ClaimTypes.Name) ?? User.FindFirstValue(ClaimTypes.Email);
            return (userId, string.IsNullOrWhiteSpace(name) ? null : name.Trim());
        }

        [HttpGet("summary")]
        public async Task<IActionResult> GetSummary([FromQuery] string? status = null)
        {
            var summary = await _inventoryService.GetSummaryAsync(status);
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
    }
}

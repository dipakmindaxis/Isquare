using System.Security.Claims;
using CompanyPlatform.Core.Data;
using CompanyPlatform.CRM.DTO.PurchaseOrder;
using CompanyPlatform.CRM.Services.PurchaseOrder;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CompanyPlatform.CRM.Controllers
{
    [Route("api/purchase-order")]
    [ApiController]
    [Authorize]
    public class PurchaseOrderController : ControllerBase
    {
        private readonly IPurchaseOrderService _service;
        private readonly ApplicationDBContext _context;

        public PurchaseOrderController(IPurchaseOrderService service, ApplicationDBContext context)
        {
            _service = service;
            _context = context;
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
                if (emp != null) name = $"{emp.FirstName} {emp.LastName}".Trim();
            }
            name ??= User.FindFirstValue(ClaimTypes.Name) ?? User.FindFirstValue(ClaimTypes.Email);
            return (userId, name);
        }

        [HttpGet]
        public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            var po = await _service.GetByIdAsync(id);
            return po == null ? NotFound(new { message = "Purchase order not found." }) : Ok(po);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreatePurchaseOrderDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var created = await _service.CreateAsync(dto, userId, userName);
                return CreatedAtAction(nameof(GetById), new { id = created.PurchaseOrderId }, created);
            }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpPost("{id:int}/receive")]
        public async Task<IActionResult> Receive(int id, [FromBody] ReceivePurchaseOrderDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var updated = await _service.ReceiveAsync(id, dto, userId, userName);
                return Ok(updated);
            }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (InvalidOperationException ex) { return Conflict(new { message = ex.Message }); }
            catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpPost("{id:int}/cancel")]
        public async Task<IActionResult> Cancel(int id)
        {
            try
            {
                bool ok = await _service.CancelAsync(id);
                return ok ? Ok(new { message = "Purchase order cancelled." }) : NotFound(new { message = "Purchase order not found." });
            }
            catch (InvalidOperationException ex) { return Conflict(new { message = ex.Message }); }
        }
    }
}

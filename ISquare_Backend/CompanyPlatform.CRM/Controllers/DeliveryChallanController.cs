using System.Security.Claims;
using CompanyPlatform.Core.Data;
using CompanyPlatform.CRM.DTO.DeliveryChallan;
using CompanyPlatform.CRM.Services.DeliveryChallan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CompanyPlatform.CRM.Controllers
{
    [Route("api/delivery-challan")]
    [ApiController]
    [Authorize]
    public class DeliveryChallanController : ControllerBase
    {
        private readonly IDeliveryChallanService _service;
        private readonly ApplicationDBContext _context;

        public DeliveryChallanController(IDeliveryChallanService service, ApplicationDBContext context)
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
            var dc = await _service.GetByIdAsync(id);
            return dc == null ? NotFound(new { message = "Delivery challan not found." }) : Ok(dc);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateDeliveryChallanDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            try
            {
                var (userId, userName) = await GetCurrentActorAsync();
                var created = await _service.CreateAndDispatchAsync(dto, userId, userName);
                return CreatedAtAction(nameof(GetById), new { id = created.DeliveryChallanId }, created);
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
                var (userId, userName) = await GetCurrentActorAsync();
                bool ok = await _service.CancelAsync(id, userId, userName);
                return ok ? Ok(new { message = "Delivery challan cancelled and stock restored." }) : NotFound(new { message = "Delivery challan not found." });
            }
            catch (InvalidOperationException ex) { return Conflict(new { message = ex.Message }); }
        }
    }
}

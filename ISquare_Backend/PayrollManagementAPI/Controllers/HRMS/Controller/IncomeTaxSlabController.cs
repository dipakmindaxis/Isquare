using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using PayrollManagementAPI.DTO.IncomeTaxSlab;
using CompanyPlatform.Core.Services.AccessControl;
using PayrollManagementAPI.Services.IncomeTaxSlab;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class IncomeTaxSlabController : ControllerBase
    {
        private readonly IIncomeTaxSlabService _incomeTaxSlabService;
        private readonly IAccessControlService _accessControlService;
        private readonly ILogger<IncomeTaxSlabController> _logger;

        public IncomeTaxSlabController(
            IIncomeTaxSlabService incomeTaxSlabService,
            IAccessControlService accessControlService,
            ILogger<IncomeTaxSlabController> logger)
        {
            _incomeTaxSlabService = incomeTaxSlabService;
            _accessControlService = accessControlService;
            _logger = logger;
        }

        private async Task<bool> HasModulePermissionAsync(string action)
        {
            if (User.IsInRole("Admin"))
            {
                return true;
            }

            if (User.IsInRole("Customer") || User.IsInRole("Employee"))
            {
                return false;
            }

            var roleName = User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
            var permissions = await _accessControlService.GetAllPermissionsByRoleAsync(roleName);
            var permission = permissions.FirstOrDefault(p =>
                string.Equals(p.FormName, "IncomeTaxSlab", StringComparison.OrdinalIgnoreCase));
            if (permission == null)
            {
                return false;
            }

            return action.ToLowerInvariant() switch
            {
                "view" => permission.CanView,
                "add" or "create" => permission.CanAdd,
                "edit" or "update" => permission.CanEdit,
                "delete" => permission.CanDelete,
                _ => false
            };
        }

        [HttpGet]
        public async Task<IActionResult> GetAll(
            [FromQuery] string? search = null,
            CancellationToken cancellationToken = default)
        {
            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            _logger.LogInformation("API endpoint called: GetAll IncomeTaxSlabs");
            var slabs = await _incomeTaxSlabService.GetAllSlabsAsync(search, cancellationToken);
            return Ok(slabs);
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id, CancellationToken cancellationToken = default)
        {
            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            var slab = await _incomeTaxSlabService.GetSlabByIdAsync(id, cancellationToken);
            if (slab == null)
            {
                return NotFound(new { message = $"Income tax slab with ID {id} not found." });
            }

            return Ok(slab);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Create(
            [FromBody] CreateIncomeTaxSlabDto dto,
            CancellationToken cancellationToken = default)
        {
            if (!await HasModulePermissionAsync("CanAdd"))
            {
                return Forbid();
            }

            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            var result = await _incomeTaxSlabService.CreateSlabAsync(dto, User, cancellationToken);
            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new { message = result.ErrorMessage });
            }

            return CreatedAtAction(nameof(GetById), new { id = result.Data!.Id }, result.Data);
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] UpdateIncomeTaxSlabDto dto,
            CancellationToken cancellationToken = default)
        {
            if (!await HasModulePermissionAsync("CanEdit"))
            {
                return Forbid();
            }

            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            var result = await _incomeTaxSlabService.UpdateSlabAsync(id, dto, User, cancellationToken);
            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new { message = result.ErrorMessage });
            }

            return Ok(result.Data);
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Delete(
            int id,
            [FromQuery] string? rowVersion = null,
            CancellationToken cancellationToken = default)
        {
            if (!await HasModulePermissionAsync("CanDelete"))
            {
                return Forbid();
            }

            var result = await _incomeTaxSlabService.DeleteSlabAsync(id, rowVersion, User, cancellationToken);
            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new { message = result.ErrorMessage });
            }

            return NoContent();
        }
    }
}


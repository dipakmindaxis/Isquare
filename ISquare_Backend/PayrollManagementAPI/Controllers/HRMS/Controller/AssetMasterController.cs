using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using PayrollManagementAPI.DTO.AssetMaster;
using CompanyPlatform.Core.Services.AccessControl;
using PayrollManagementAPI.Services.AssetMaster;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class AssetMasterController : ControllerBase
    {
        private readonly IAssetMasterService _assetMasterService;
        private readonly IAccessControlService _accessControlService;
        private readonly ILogger<AssetMasterController> _logger;

        public AssetMasterController(
            IAssetMasterService assetMasterService,
            IAccessControlService accessControlService,
            ILogger<AssetMasterController> logger)
        {
            _assetMasterService = assetMasterService;
            _accessControlService = accessControlService;
            _logger = logger;
        }

        private bool IsCustomerRole() => User.IsInRole("Customer");

        private async Task<bool> HasModulePermissionAsync(string action)
        {
            if (User.IsInRole("Admin"))
            {
                return true;
            }

            if (IsCustomerRole() || User.IsInRole("Employee"))
            {
                return false;
            }

            var roleName = User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
            var perms = await _accessControlService.GetAllPermissionsByRoleAsync(roleName);
            var formPerm = perms.FirstOrDefault(p =>
                p.FormName.Equals("AssetMaster", StringComparison.OrdinalIgnoreCase));
            if (formPerm == null)
            {
                return false;
            }

            return action switch
            {
                "CanView" => formPerm.CanView,
                "CanCreate" or "CanAdd" => formPerm.CanAdd,
                "CanEdit" => formPerm.CanEdit,
                "CanDelete" => formPerm.CanDelete,
                _ => false
            };
        }

        [HttpGet]
        public async Task<IActionResult> GetAll(
            [FromQuery] string? search = null,
            [FromQuery] string? category = null,
            [FromQuery] string? status = null)
        {
            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            var assets = await _assetMasterService.GetAllAssetsAsync(search, category, status);
            return Ok(assets);
        }

        [HttpGet("available")]
        public async Task<IActionResult> GetAvailable()
        {
            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            var assets = await _assetMasterService.GetAvailableAssetsAsync();
            return Ok(assets);
        }

        [HttpGet("next-code")]
        public async Task<IActionResult> GetNextCodePreview()
        {
            if (!await HasModulePermissionAsync("CanAdd"))
            {
                return Forbid();
            }

            var previewCode = await _assetMasterService.GetNextAssetCodePreviewAsync();
            return Ok(new
            {
                assetCode = previewCode,
                isReserved = false
            });
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            var asset = await _assetMasterService.GetAssetByIdAsync(id);
            if (asset == null)
            {
                return NotFound(new { message = $"Asset with ID {id} not found." });
            }

            return Ok(asset);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Create([FromBody] CreateAssetMasterDto dto)
        {
            if (!await HasModulePermissionAsync("CanAdd"))
            {
                return Forbid();
            }

            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            try
            {
                var created = await _assetMasterService.CreateAssetAsync(dto, User);
                return CreatedAtAction(nameof(GetById), new { id = created.AssetID }, created);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Update(int id, [FromBody] UpdateAssetMasterDto dto)
        {
            if (!await HasModulePermissionAsync("CanEdit"))
            {
                return Forbid();
            }

            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            try
            {
                var updated = await _assetMasterService.UpdateAssetAsync(id, dto, User);
                if (updated == null)
                {
                    return NotFound(new { message = $"Asset with ID {id} not found." });
                }

                return Ok(updated);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpPut("{id:int}/status")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateAssetStatusDto dto)
        {
            if (!await HasModulePermissionAsync("CanEdit"))
            {
                return Forbid();
            }

            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            try
            {
                var updated = await _assetMasterService.UpdateAssetStatusAsync(id, dto, User);
                if (updated == null)
                {
                    return NotFound(new { message = $"Asset with ID {id} not found." });
                }

                return Ok(updated);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Delete(int id)
        {
            if (!await HasModulePermissionAsync("CanDelete"))
            {
                return Forbid();
            }

            try
            {
                var deleted = await _assetMasterService.DeleteAssetAsync(id, User);
                if (!deleted)
                {
                    return NotFound(new { message = $"Asset with ID {id} not found." });
                }

                return Ok(new { message = $"Asset with ID {id} has been deactivated." });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }
    }
}


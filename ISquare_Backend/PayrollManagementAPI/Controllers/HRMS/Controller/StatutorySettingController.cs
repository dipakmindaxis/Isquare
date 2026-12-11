using System;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using PayrollManagementAPI.DTO.StatutorySetting;
using CompanyPlatform.Core.Services.AccessControl;
using PayrollManagementAPI.Services.StatutorySetting;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class StatutorySettingController : ControllerBase
    {
        private readonly IStatutorySettingService _statutorySettingService;
        private readonly IAccessControlService _accessControlService;
        private readonly ILogger<StatutorySettingController> _logger;

        public StatutorySettingController(
            IStatutorySettingService statutorySettingService,
            IAccessControlService accessControlService,
            ILogger<StatutorySettingController> logger)
        {
            _statutorySettingService = statutorySettingService;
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
            var perms = await _accessControlService.GetAllPermissionsByRoleAsync(roleName);
            var formPerm = perms.FirstOrDefault(p =>
                p.FormName.Equals("StatutorySetting", StringComparison.OrdinalIgnoreCase));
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
            [FromQuery] DateOnly? effectiveAsOf = null,
            CancellationToken cancellationToken = default)
        {
            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            _logger.LogInformation("API endpoint called: GetAll StatutorySettings");
            var settings = await _statutorySettingService.GetAllSettingsAsync(search, effectiveAsOf, cancellationToken);
            return Ok(settings);
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id, CancellationToken cancellationToken = default)
        {
            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            var setting = await _statutorySettingService.GetSettingByIdAsync(id, cancellationToken);
            if (setting == null)
            {
                return NotFound(new { message = $"Statutory setting with ID {id} not found." });
            }

            return Ok(setting);
        }

        [HttpGet("applicable")]
        public async Task<IActionResult> GetApplicable(
            [FromQuery] string? name = null,
            [FromQuery] DateOnly? asOfDate = null,
            CancellationToken cancellationToken = default)
        {
            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            var result = await _statutorySettingService.GetApplicableSettingAsync(name, asOfDate, cancellationToken);
            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new { message = result.ErrorMessage });
            }

            return Ok(result.Data);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Create(
            [FromBody] CreateStatutorySettingDto dto,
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

            var result = await _statutorySettingService.CreateSettingAsync(dto, User, cancellationToken);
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
            [FromBody] UpdateStatutorySettingDto dto,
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

            var result = await _statutorySettingService.UpdateSettingAsync(id, dto, User, cancellationToken);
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

            var result = await _statutorySettingService.DeleteSettingAsync(id, rowVersion, User, cancellationToken);
            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new { message = result.ErrorMessage });
            }

            return NoContent();
        }
    }
}


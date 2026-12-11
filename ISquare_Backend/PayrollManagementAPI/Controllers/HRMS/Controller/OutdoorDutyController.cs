using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using PayrollManagementAPI.DTO.OutdoorDuty;
using CompanyPlatform.Core.Services.AccessControl;
using PayrollManagementAPI.Services.OutdoorDuty;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class OutdoorDutyController : ControllerBase
    {
        private readonly IOutdoorDutyService _outdoorDutyService;
        private readonly IAccessControlService _accessControlService;
        private readonly ILogger<OutdoorDutyController> _logger;

        public OutdoorDutyController(
            IOutdoorDutyService outdoorDutyService,
            IAccessControlService accessControlService,
            ILogger<OutdoorDutyController> logger)
        {
            _outdoorDutyService = outdoorDutyService;
            _accessControlService = accessControlService;
            _logger = logger;
        }

        private bool IsCustomerRole()
        {
            return User.IsInRole("Customer");
        }

        private int GetAuthenticatedEmployeeId()
        {
            var empIdClaim = User.FindFirstValue("EmployeeId");
            if (!int.TryParse(empIdClaim, out var employeeId) || employeeId <= 0)
            {
                throw new UnauthorizedAccessException("Authenticated employee identifier claim is missing or invalid.");
            }
            return employeeId;
        }

        private async Task<bool> HasModulePermissionAsync(string action)
        {
            if (User.IsInRole("Admin"))
            {
                return true;
            }

            var roleName = User.FindFirstValue(ClaimTypes.Role) ?? "Employee";
            var perms = await _accessControlService.GetAllPermissionsByRoleAsync(roleName);
            var formPerm = perms.FirstOrDefault(p =>
                p.FormName.Equals("OutdoorDuty", StringComparison.OrdinalIgnoreCase));
            if (formPerm == null)
            {
                return true;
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

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateOutdoorDutyDto dto)
        {
            _logger.LogInformation("API endpoint called: Create OutdoorDuty");

            if (IsCustomerRole())
            {
                return Forbid();
            }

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
                var employeeId = GetAuthenticatedEmployeeId();
                var created = await _outdoorDutyService.CreateOutdoorDutyAsync(employeeId, dto);
                return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }

        [HttpGet("my-ods")]
        public async Task<IActionResult> GetMyOutdoorDuties()
        {
            _logger.LogInformation("API endpoint called: GetMyOutdoorDuties");

            if (IsCustomerRole())
            {
                return Forbid();
            }

            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            try
            {
                var employeeId = GetAuthenticatedEmployeeId();
                var items = await _outdoorDutyService.GetMyOutdoorDutiesAsync(employeeId);
                return Ok(items);
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }

        [HttpGet("pending-approvals")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetPendingApprovals()
        {
            _logger.LogInformation("API endpoint called: GetPendingApprovals");

            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            try
            {
                var items = await _outdoorDutyService.GetPendingApprovalsAsync(User);
                return Ok(items);
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }

        [HttpGet("history")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetHistory()
        {
            _logger.LogInformation("API endpoint called: GetOutdoorDutyHistory");

            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            try
            {
                var items = await _outdoorDutyService.GetHistoryAsync(User);
                return Ok(items);
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            _logger.LogInformation("API endpoint called: GetById for OutdoorDuty ID: {OutdoorDutyId}", id);

            if (IsCustomerRole())
            {
                return Forbid();
            }

            if (!await HasModulePermissionAsync("CanView"))
            {
                return Forbid();
            }

            try
            {
                var item = await _outdoorDutyService.GetOutdoorDutyByIdAsync(id, User);
                if (item == null)
                {
                    _logger.LogWarning("GetById failed. OutdoorDuty with ID {OutdoorDutyId} not found.", id);
                    return NotFound(new { message = $"Outdoor Duty request with ID {id} not found." });
                }

                return Ok(item);
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }

        [HttpPut("{id}/status")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateODStatusDto dto)
        {
            _logger.LogInformation("API endpoint called: UpdateStatus for OutdoorDuty ID: {OutdoorDutyId}", id);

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
                var updated = await _outdoorDutyService.UpdateStatusAsync(id, User, dto);
                return Ok(updated);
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
                return Conflict(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }
    }
}


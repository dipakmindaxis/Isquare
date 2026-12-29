using System.Security.Claims;
using CompanyPlatform.Core.Services.AccessControl;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.AttendanceRegularization;
using PayrollManagementAPI.Services.AttendanceRegularization;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class AttendanceRegularizationController : ControllerBase
    {
        private readonly IAttendanceRegularizationService _service;
        private readonly IAccessControlService _accessControlService;
        private readonly ILogger<AttendanceRegularizationController> _logger;

        public AttendanceRegularizationController(
            IAttendanceRegularizationService service,
            IAccessControlService accessControlService,
            ILogger<AttendanceRegularizationController> logger)
        {
            _service = service;
            _accessControlService = accessControlService;
            _logger = logger;
        }

        private bool IsCustomerRole() => User.IsInRole("Customer");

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
                return true;

            var roleName = User.FindFirstValue(ClaimTypes.Role) ?? "Employee";
            var perms = await _accessControlService.GetAllPermissionsByRoleAsync(roleName);
            var formPerm = perms.FirstOrDefault(p =>
                p.FormName.Equals("AttendanceRegularization", StringComparison.OrdinalIgnoreCase));
            if (formPerm == null)
                return true;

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
        public async Task<IActionResult> Create([FromBody] CreateAttendanceRegularizationDto dto)
        {
            if (IsCustomerRole() || !await HasModulePermissionAsync("CanAdd"))
                return Forbid();

            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var employeeId = GetAuthenticatedEmployeeId();
                var created = await _service.CreateAsync(employeeId, dto);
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

        [HttpGet("my-requests")]
        public async Task<IActionResult> GetMyRequests()
        {
            if (IsCustomerRole() || !await HasModulePermissionAsync("CanView"))
                return Forbid();

            try
            {
                var employeeId = GetAuthenticatedEmployeeId();
                var items = await _service.GetMyRequestsAsync(employeeId);
                return Ok(items);
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }

        [HttpGet("pending-approvals")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetPendingApprovals([FromQuery] int? month, [FromQuery] int? year)
        {
            if (!await HasModulePermissionAsync("CanView"))
                return Forbid();

            try
            {
                var items = await _service.GetPendingApprovalsAsync(User, month, year);
                return Ok(items);
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }

        [HttpGet("history")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetHistory([FromQuery] int? month, [FromQuery] int? year)
        {
            if (!await HasModulePermissionAsync("CanView"))
                return Forbid();

            try
            {
                var items = await _service.GetHistoryAsync(User, month, year);
                return Ok(items);
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            if (IsCustomerRole() || !await HasModulePermissionAsync("CanView"))
                return Forbid();

            try
            {
                var item = await _service.GetByIdAsync(id, User);
                return item == null
                    ? NotFound(new { message = $"Attendance regularization request #{id} not found." })
                    : Ok(item);
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { message = ex.Message });
            }
        }

        [HttpPut("{id:int}/status")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateAttendanceRegularizationStatusDto dto)
        {
            if (!await HasModulePermissionAsync("CanEdit"))
                return Forbid();

            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var updated = await _service.UpdateStatusAsync(id, User, dto);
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

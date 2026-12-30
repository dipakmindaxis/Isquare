using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.EmployeeAsset;
using CompanyPlatform.Core.Services.AccessControl;
using PayrollManagementAPI.Services.EmployeeAsset;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class EmployeeAssetController : ControllerBase
    {
        private readonly IEmployeeAssetService _employeeAssetService;
        private readonly IAccessControlService _accessControlService;

        public EmployeeAssetController(
            IEmployeeAssetService employeeAssetService,
            IAccessControlService accessControlService)
        {
            _employeeAssetService = employeeAssetService;
            _accessControlService = accessControlService;
        }

        private bool IsCustomerRole() => User.IsInRole("Customer");

        private bool IsAdminOrHr() => User.IsInRole("Admin") || User.IsInRole("HR");

        private int? GetAuthenticatedEmployeeId()
        {
            var claim = User.FindFirstValue("EmployeeId");
            return int.TryParse(claim, out var empId) && empId > 0 ? empId : null;
        }

        private async Task<bool> HasModulePermissionAsync(string action)
        {
            if (User.IsInRole("Admin"))
            {
                return true;
            }

            if (IsCustomerRole())
            {
                return false;
            }

            var roleName = User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
            var perms = await _accessControlService.GetAllPermissionsByRoleAsync(roleName);
            var formPerm = perms.FirstOrDefault(p =>
                p.FormName.Equals("EmployeeAsset", StringComparison.OrdinalIgnoreCase));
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

        [HttpPost("assign")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Assign([FromBody] CreateEmployeeAssetDto dto)
        {
            if (!await HasModulePermissionAsync("CanAdd"))
                return Forbid();

            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _employeeAssetService.AssignAssetAsync(dto, User);
                return CreatedAtAction(nameof(GetById), new { id = result.EmployeeAssetID }, result);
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

        [HttpGet]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAll()
        {
            if (!await HasModulePermissionAsync("CanView"))
                return Forbid();

            var result = await _employeeAssetService.GetAllAsync();
            return Ok(result);
        }

        [HttpGet("active")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetActive()
        {
            if (!await HasModulePermissionAsync("CanView"))
                return Forbid();

            var result = await _employeeAssetService.GetActiveAllocationsAsync();
            return Ok(result);
        }

        [HttpGet("history")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetHistory(
            [FromQuery] int? employeeId = null,
            [FromQuery] int? assetId = null,
            [FromQuery] string? search = null,
            [FromQuery] string? status = null,
            [FromQuery] DateTime? fromDate = null,
            [FromQuery] DateTime? toDate = null,
            [FromQuery] DateTime? returnFromDate = null,
            [FromQuery] DateTime? returnToDate = null,
            [FromQuery] bool? isOverdue = null)
        {
            if (!await HasModulePermissionAsync("CanView"))
                return Forbid();

            var result = await _employeeAssetService.GetAllocationHistoryAsync(
                employeeId, assetId, search, status, fromDate, toDate, returnFromDate, returnToDate, isOverdue);
            return Ok(result);
        }

        [HttpGet("my-assets")]
        public async Task<IActionResult> GetMyAssets()
        {
            try
            {
                // 1. Get authenticated user details
                var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)
                             ?? User.FindFirstValue("UserId");

                var employeeIdClaim = User.FindFirstValue("EmployeeId");
                var role = User.FindFirstValue(ClaimTypes.Role);

                // 2. Debug logs
                Console.WriteLine("========== EMPLOYEE ASSET DEBUG ==========");
                Console.WriteLine($"User ID          : {userId}");
                Console.WriteLine($"Role             : {role}");
                Console.WriteLine($"Employee ID Claim: {employeeIdClaim}");
                Console.WriteLine($"Is Authenticated : {User.Identity?.IsAuthenticated}");
                Console.WriteLine("==========================================");

                // 3. Check customer role
                if (IsCustomerRole())
                {
                    Console.WriteLine("Access Denied: Customer role.");
                    return Forbid();
                }

                // 4. Check active user
                var isActiveClaim = User.FindFirstValue("IsActive");
                var isDeletedClaim = User.FindFirstValue("IsDeleted");

                if (string.Equals(isActiveClaim, "False", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(isDeletedClaim, "True", StringComparison.OrdinalIgnoreCase))
                {
                    Console.WriteLine("Access Denied: User inactive or deleted.");
                    return Forbid();
                }

                // 5. Check EmployeeId
                var employeeId = GetAuthenticatedEmployeeId();

                if (!employeeId.HasValue)
                {
                    Console.WriteLine("ERROR: EmployeeId claim missing or invalid.");
                    return BadRequest(new
                    {
                        message = "EmployeeId claim is missing or invalid in JWT token.",
                        employeeIdClaim
                    });
                }

                Console.WriteLine($"Authenticated Employee ID: {employeeId.Value}");

                // 6. Check module permission
                var hasPermission = await HasModulePermissionAsync("CanView");

                if (!hasPermission)
                {
                    Console.WriteLine("Access Denied: EmployeeAsset CanView permission missing.");
                    return Forbid();
                }

                // 7. Fetch employee allocated assets
                var result = await _employeeAssetService.GetMyAssetsAsync(employeeId.Value);

                Console.WriteLine($"Assets Found: {result.Count}");

                foreach (var asset in result)
                {
                    Console.WriteLine(
                        $"Asset ID: {asset.AssetID}, " +
                        $"Asset Code: {asset.AssetCode}, " +
                        $"Asset Name: {asset.AssetName}, " +
                        $"Status: {asset.AllocationStatus}"
                    );
                }

                Console.WriteLine("========== DEBUG COMPLETED ==========");

                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"GetMyAssets ERROR: {ex.Message}");
                Console.WriteLine(ex.StackTrace);

                return StatusCode(500, new
                {
                    message = "Error while fetching employee allocated assets.",
                    error = ex.Message
                });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            if (IsCustomerRole() || !await HasModulePermissionAsync("CanView"))
                return Forbid();

            var result = await _employeeAssetService.GetByIdAsync(id);
            if (result == null)
                return NotFound(new { message = "Employee asset allocation not found." });

            if (!IsAdminOrHr())
            {
                var employeeId = GetAuthenticatedEmployeeId();
                if (!employeeId.HasValue ||
                    result.EmployeeID != employeeId.Value ||
                    result.AllocationStatus != EmployeeAllocationStatuses.Allocated)
                {
                    return Forbid();
                }
            }

            return Ok(result);
        }

        [HttpGet("employee/{employeeId:int}")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetEmployeeAssets(int employeeId)
        {
            if (!await HasModulePermissionAsync("CanView"))
                return Forbid();

            var result = await _employeeAssetService.GetEmployeeAssetsAsync(employeeId);
            return Ok(result);
        }

        [HttpGet("asset/{assetId:int}/history")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAssetHistory(int assetId)
        {
            if (!await HasModulePermissionAsync("CanView"))
                return Forbid();

            var result = await _employeeAssetService.GetAssetAllocationHistoryAsync(assetId);
            return Ok(result);
        }

        [HttpPut("{id:int}/return")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> ReturnAsset(int id, [FromBody] ReturnEmployeeAssetDto dto)
        {
            if (!await HasModulePermissionAsync("CanEdit"))
                return Forbid();

            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _employeeAssetService.ReturnAssetAsync(id, dto, User);
                if (result == null)
                    return NotFound(new { message = "Employee asset allocation not found." });

                return Ok(result);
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

        [HttpPut("{id:int}/lost")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> CloseLostAsset(int id, [FromBody] CloseLostEmployeeAssetDto dto)
        {
            if (!await HasModulePermissionAsync("CanEdit"))
                return Forbid();

            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var result = await _employeeAssetService.CloseLostAssetAsync(id, dto, User);
                if (result == null)
                    return NotFound(new { message = "Employee asset allocation not found." });

                return Ok(result);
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

        [HttpGet("available-assets")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAvailableAssets()
        {
            if (!await HasModulePermissionAsync("CanView") && !await HasModulePermissionAsync("CanAdd"))
                return Forbid();

            var result = await _employeeAssetService.GetAvailableAssetsForAllocationAsync();
            return Ok(result);
        }

        [HttpGet("eligible-employees")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetEligibleEmployees()
        {
            if (!await HasModulePermissionAsync("CanView") && !await HasModulePermissionAsync("CanAdd"))
                return Forbid();

            var result = await _employeeAssetService.GetEligibleEmployeesForAllocationAsync();
            return Ok(result);
        }

        [HttpGet("AllocatedAssets")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAllocatedAssets()
        {
            if (!await HasModulePermissionAsync("CanView"))
                return Forbid();

            var result = await _employeeAssetService.GetActiveAllocationsAsync();
            return Ok(result);
        }

        [HttpGet("Dropdown")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetDropdown()
        {
            if (!await HasModulePermissionAsync("CanView"))
                return Forbid();

            var result = await _employeeAssetService.GetDropdownAsync();
            return Ok(result);
        }

        [HttpPut]
        [Authorize(Roles = "Admin,HR")]
        public IActionResult Update()
        {
            return StatusCode(403, new
            {
                message = "Generic allocation updates are disabled. Use return or lost closure endpoints."
            });
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Admin,HR")]
        public IActionResult Delete(int id)
        {
            return StatusCode(403, new
            {
                message = "Deleting employee asset allocation history is not permitted."
            });
        }
    }
}

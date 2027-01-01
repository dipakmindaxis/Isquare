using System.Security.Claims;
using CompanyPlatform.Core.Services.AccessControl;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.Advance;
using PayrollManagementAPI.Services.Advance;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/advances")]
    [ApiController]
    [Authorize]
    public class AdvanceController : ControllerBase
    {
        private readonly IAdvanceService _service;
        private readonly IAccessControlService _accessControlService;

        public AdvanceController(
            IAdvanceService service,
            IAccessControlService accessControlService)
        {
            _service = service;
            _accessControlService = accessControlService;
        }

        private bool IsCustomerRole() => User.IsInRole("Customer");

        private bool IsAdminOrHr() => User.IsInRole("Admin") || User.IsInRole("HR");

        private int? GetCurrentEmployeeId()
            => int.TryParse(User.FindFirstValue("EmployeeId"), out int id) ? id : null;

        private string? GetCurrentUserId()
            => User.FindFirstValue(ClaimTypes.NameIdentifier);

        private async Task<bool> HasPermissionAsync(string formName, string action)
        {
            if (IsCustomerRole()) return false;
            if (User.IsInRole("Admin")) return true;

            var roleName = User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
            var perms = await _accessControlService.GetAllPermissionsByRoleAsync(roleName);
            var formPerm = perms.FirstOrDefault(p =>
                p.FormName.Equals(formName, StringComparison.OrdinalIgnoreCase));

            if (formPerm == null)
            {
                // Default allow standard employee self-service if permissions are not explicitly configured
                return formName.Equals("AdvanceManagement", StringComparison.OrdinalIgnoreCase);
            }

            return action switch
            {
                "CanView" => formPerm.CanView,
                "CanAdd" => formPerm.CanAdd,
                "CanEdit" => formPerm.CanEdit,
                "CanDelete" => formPerm.CanDelete,
                _ => false
            };
        }

        private IActionResult MapException(Exception ex) => ex switch
        {
            ArgumentException => BadRequest(new { message = ex.Message }),
            UnauthorizedAccessException => StatusCode(403, new { message = ex.Message }),
            KeyNotFoundException => NotFound(new { message = ex.Message }),
            InvalidOperationException => Conflict(new { message = ex.Message }),
            _ => StatusCode(500, new { message = "An unexpected error occurred." })
        };

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateAdvanceRequestDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanAdd")) return Forbid();
            if (!ModelState.IsValid) return ValidationProblem(ModelState);
            var empId = GetCurrentEmployeeId();
            if (!empId.HasValue) return Unauthorized(new { message = "Employee ID not found in token." });

            try
            {
                var result = await _service.CreateRequestAsync(empId.Value, GetCurrentUserId(), dto);
                return Ok(result);
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, [FromBody] UpdateAdvanceRequestDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanEdit")) return Forbid();
            if (!ModelState.IsValid) return ValidationProblem(ModelState);
            var empId = GetCurrentEmployeeId() ?? 0;

            try
            {
                var result = await _service.UpdateRequestAsync(id, empId, GetCurrentUserId(), IsAdminOrHr(), dto);
                return Ok(result);
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPost("{id:int}/cancel")]
        public async Task<IActionResult> Cancel(int id, [FromBody] CancelAdvanceDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanDelete")) return Forbid();
            try
            {
                var result = await _service.CancelRequestAsync(id, GetCurrentEmployeeId(), GetCurrentUserId(), IsAdminOrHr(), dto ?? new());
                return Ok(result);
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpGet("my")]
        public async Task<IActionResult> GetMy([FromQuery] AdvanceFilterDto filter)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            var empId = GetCurrentEmployeeId();
            if (!empId.HasValue) return Unauthorized(new { message = "Employee ID not found in token." });
            return Ok(await _service.GetMyAdvancesAsync(empId.Value, filter));
        }

        [HttpGet("team-approvals")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetTeamApprovals([FromQuery] AdvanceFilterDto filter)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            return Ok(await _service.GetTeamApprovalsAsync(filter));
        }

        [HttpGet("payment-pending")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetPaymentPending([FromQuery] AdvanceFilterDto filter)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            return Ok(await _service.GetPaymentPendingAsync(filter));
        }

        [HttpGet]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAll([FromQuery] AdvanceFilterDto filter)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            return Ok(await _service.GetAllAdvancesAsync(filter));
        }

        [HttpGet("active")]
        public async Task<IActionResult> GetActive([FromQuery] AdvanceFilterDto filter)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            int? scope = IsAdminOrHr() ? null : GetCurrentEmployeeId();
            return Ok(await _service.GetActiveAdvancesAsync(filter, scope));
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            try
            {
                return Ok(await _service.GetByIdAsync(id, GetCurrentEmployeeId(), IsAdminOrHr()));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpGet("employee/{employeeId:int}/summary")]
        public async Task<IActionResult> GetEmployeeSummary(int employeeId)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            if (!IsAdminOrHr() && GetCurrentEmployeeId() != employeeId) return Forbid();
            return Ok(await _service.GetEmployeeSummaryAsync(employeeId));
        }

        [HttpPost("{id:int}/approve")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Approve(int id, [FromBody] ApproveAdvanceDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanEdit")) return Forbid();
            if (!ModelState.IsValid) return ValidationProblem(ModelState);
            try
            {
                return Ok(await _service.ApproveAsync(id, GetCurrentEmployeeId(), GetCurrentUserId(), dto));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPost("{id:int}/reject")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Reject(int id, [FromBody] RejectAdvanceDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanEdit")) return Forbid();
            try
            {
                return Ok(await _service.RejectAsync(id, GetCurrentEmployeeId(), GetCurrentUserId(), dto));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPost("{id:int}/accept-terms")]
        public async Task<IActionResult> AcceptTerms(int id, [FromBody] EmployeeTermsDecisionDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanEdit")) return Forbid();
            var empId = GetCurrentEmployeeId();
            if (!empId.HasValue) return Unauthorized(new { message = "Employee ID not found in token." });
            try
            {
                return Ok(await _service.AcceptTermsAsync(id, empId.Value, GetCurrentUserId(), dto ?? new()));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPost("{id:int}/decline-terms")]
        public async Task<IActionResult> DeclineTerms(int id, [FromBody] EmployeeTermsDecisionDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanEdit")) return Forbid();
            var empId = GetCurrentEmployeeId();
            if (!empId.HasValue) return Unauthorized(new { message = "Employee ID not found in token." });
            try
            {
                return Ok(await _service.DeclineTermsAsync(id, empId.Value, GetCurrentUserId(), dto ?? new()));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPost("{id:int}/disburse")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Disburse(int id, [FromBody] RecordDisbursementDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanEdit")) return Forbid();
            if (!ModelState.IsValid) return ValidationProblem(ModelState);
            try
            {
                return Ok(await _service.DisburseAsync(id, GetCurrentEmployeeId(), GetCurrentUserId(), dto));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpGet("{id:int}/installments")]
        public async Task<IActionResult> GetInstallments(int id)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            try
            {
                return Ok(await _service.GetInstallmentsAsync(id, GetCurrentEmployeeId(), IsAdminOrHr()));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPut("{id:int}/installments")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> AdjustInstallments(int id, [FromBody] AdjustInstallmentsDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanEdit")) return Forbid();
            try
            {
                return Ok(await _service.AdjustInstallmentsAsync(id, GetCurrentEmployeeId(), GetCurrentUserId(), dto));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpGet("{id:int}/disbursements")]
        public async Task<IActionResult> GetDisbursements(int id)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            try
            {
                return Ok(await _service.GetDisbursementsAsync(id, GetCurrentEmployeeId(), IsAdminOrHr()));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPost("{id:int}/repayments")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> RecordRepayment(int id, [FromBody] RecordRepaymentDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanEdit")) return Forbid();
            if (!ModelState.IsValid) return ValidationProblem(ModelState);
            try
            {
                return Ok(await _service.RecordRepaymentAsync(id, GetCurrentEmployeeId(), GetCurrentUserId(), dto));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPost("{id:int}/settle")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> Settle(int id, [FromBody] RecordRepaymentDto dto)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanEdit")) return Forbid();
            try
            {
                return Ok(await _service.SettleAsync(id, GetCurrentEmployeeId(), GetCurrentUserId(), dto ?? new()));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPost("{id:int}/repayments/{repaymentId:int}/reverse")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> ReverseRepayment(int id, int repaymentId, [FromBody] ReversalRequestDto dto)
        {
            if (!await HasPermissionAsync("AdvanceReversal", "CanEdit")) return Forbid();
            if (!ModelState.IsValid) return ValidationProblem(ModelState);
            try
            {
                return Ok(await _service.ReverseRepaymentAsync(id, repaymentId, GetCurrentEmployeeId(), GetCurrentUserId(), dto));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpPost("{id:int}/disbursements/{disbursementId:int}/reverse")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> ReverseDisbursement(int id, int disbursementId, [FromBody] ReversalRequestDto dto)
        {
            if (!await HasPermissionAsync("AdvanceReversal", "CanEdit")) return Forbid();
            if (!ModelState.IsValid) return ValidationProblem(ModelState);
            try
            {
                return Ok(await _service.ReverseDisbursementAsync(id, disbursementId, GetCurrentEmployeeId(), GetCurrentUserId(), dto));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpGet("{id:int}/repayments")]
        public async Task<IActionResult> GetRepayments(int id, [FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            try
            {
                return Ok(await _service.GetRepaymentsForAdvanceAsync(id, page, pageSize, GetCurrentEmployeeId(), IsAdminOrHr()));
            }
            catch (Exception ex) { return MapException(ex); }
        }

        [HttpGet("my-repayments")]
        public async Task<IActionResult> GetMyRepayments([FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            var empId = GetCurrentEmployeeId();
            if (!empId.HasValue) return Unauthorized(new { message = "Employee ID not found in token." });
            return Ok(await _service.GetMyRepaymentsAsync(empId.Value, page, pageSize));
        }

        [HttpGet("dashboard-stats")]
        public async Task<IActionResult> GetDashboardStats()
        {
            if (!await HasPermissionAsync("AdvanceManagement", "CanView")) return Forbid();
            int? scope = IsAdminOrHr() ? null : GetCurrentEmployeeId();
            return Ok(await _service.GetDashboardStatsAsync(scope));
        }
    }
}

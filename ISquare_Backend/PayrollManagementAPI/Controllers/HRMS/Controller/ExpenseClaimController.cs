
using CompanyPlatform.Core.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using MindAxis.DTO.ExpenseClaim;
using PayrollManagementAPI.Services.ExpenseClaim;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ExpenseClaimController : ControllerBase
    {
        private readonly IExpenseClaimService _expenseClaimService;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly ILogger<ExpenseClaimController> _logger;

        public ExpenseClaimController(
            IExpenseClaimService expenseClaimService,
            UserManager<ApplicationUser> userManager,
            ILogger<ExpenseClaimController> logger)
        {
            _expenseClaimService = expenseClaimService;
            _userManager = userManager;
            _logger = logger;
        }

        // =========================================================
        // GET LOGGED-IN USER
        // =========================================================

        private async Task<ApplicationUser?> GetCurrentUserAsync()
        {
            return await _userManager.GetUserAsync(User);
        }

        private async Task<int?> GetCurrentEmployeeIdAsync()
        {
            var user = await GetCurrentUserAsync();

            if (user == null || user.EmployeeId <= 0)
                return null;

            return user.EmployeeId;
        }

        // =========================================================
        // GET ALL CLAIMS
        // GET: api/ExpenseClaim
        // =========================================================

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            try
            {
                var claims = await _expenseClaimService.GetAllAsync();

                return Ok(new
                {
                    success = true,
                    message = "Expense claims retrieved successfully.",
                    data = claims
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error retrieving expense claims.");

                return StatusCode(500, new
                {
                    success = false,
                    message = "An error occurred while retrieving expense claims."
                });
            }
        }

        // =========================================================
        // GET MY CLAIMS
        // GET: api/ExpenseClaim/my-claims
        // =========================================================

        [HttpGet("my-claims")]
        public async Task<IActionResult> GetMyClaims()
        {
            try
            {
                var employeeId = await GetCurrentEmployeeIdAsync();

                if (!employeeId.HasValue)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found for logged-in user."
                    });

                var claims = await _expenseClaimService
                    .GetMyClaimsAsync(employeeId.Value);

                return Ok(new
                {
                    success = true,
                    message = "Your expense claims retrieved successfully.",
                    data = claims
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error retrieving employee claims.");

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to retrieve your expense claims."
                });
            }
        }

        // =========================================================
        // GET CLAIM BY ID
        // GET: api/ExpenseClaim/5
        // =========================================================

        [HttpGet("{id:int}")]
        // =========================================================
        // GET CLAIM BY ID
        // GET: api/ExpenseClaim/5
        // =========================================================


        public async Task<IActionResult> GetById(int id)
        {
            try
            {
                if (id <= 0)
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = "Invalid expense claim ID."
                    });
                }

                var claim = await _expenseClaimService.GetByIdAsync(id);

                if (claim == null)
                {
                    return NotFound(new
                    {
                        success = false,
                        message = "Expense claim not found."
                    });
                }

                var user = await GetCurrentUserAsync();

                if (user == null)
                {
                    return Unauthorized(new
                    {
                        success = false,
                        message = "User not authenticated."
                    });
                }

                // Admin can view all employee expense claims.
                var roles = await _userManager.GetRolesAsync(user);

                bool isAdmin = roles.Any(role =>
                    role.Equals("Admin", StringComparison.OrdinalIgnoreCase));

                // Employee and HR access is restricted to their own claims.
                if (!isAdmin)
                {
                    if (user.EmployeeId <= 0)
                    {
                        return Unauthorized(new
                        {
                            success = false,
                            message = "Employee mapping not found."
                        });
                    }

                    if (claim.EmployeeID != user.EmployeeId)
                    {
                        return Forbid();
                    }
                }

                return Ok(new
                {
                    success = true,
                    message = "Expense claim retrieved successfully.",
                    data = claim
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error retrieving expense claim {ClaimId}.", id);

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to retrieve expense claim."
                });
            }
        }

        // =========================================================
        // CREATE CLAIM
        // POST: api/ExpenseClaim
        // =========================================================

        [HttpPost]
        [Consumes("multipart/form-data")]
        public async Task<IActionResult> Create(
            [FromForm] CreateExpenseClaimDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return ValidationProblem(ModelState);

                var employeeId = await GetCurrentEmployeeIdAsync();

                if (!employeeId.HasValue)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var result = await _expenseClaimService.CreateAsync(
                    employeeId.Value,
                    dto);

                return CreatedAtAction(
                    nameof(GetById),
                    new { id = result.ID },
                    new
                    {
                        success = true,
                        message = "Expense claim submitted successfully.",
                        data = result
                    });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating expense claim.");

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to create expense claim."
                });
            }
        }

        // =========================================================
        // UPDATE CLAIM
        // PUT: api/ExpenseClaim/5
        // =========================================================

        [HttpPut("{id:int}")]
        [Consumes("multipart/form-data")]
        public async Task<IActionResult> Update(
            int id,
            [FromForm] CreateExpenseClaimDto dto)
        {
            try
            {
                if (id <= 0)
                    return BadRequest(new
                    {
                        success = false,
                        message = "Invalid expense claim ID."
                    });

                if (!ModelState.IsValid)
                    return ValidationProblem(ModelState);

                var employeeId = await GetCurrentEmployeeIdAsync();

                if (!employeeId.HasValue)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var result = await _expenseClaimService.UpdateAsync(
                    id,
                    employeeId.Value,
                    dto);

                if (result == null)
                    return NotFound(new
                    {
                        success = false,
                        message = "Expense claim not found."
                    });

                return Ok(new
                {
                    success = true,
                    message = "Expense claim updated successfully.",
                    data = result
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error updating expense claim {ClaimId}.", id);

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to update expense claim."
                });
            }
        }

        // =========================================================
        // DELETE CLAIM
        // DELETE: api/ExpenseClaim/5
        // =========================================================

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            try
            {
                var employeeId = await GetCurrentEmployeeIdAsync();

                if (!employeeId.HasValue)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var deleted = await _expenseClaimService.DeleteAsync(
                    id,
                    employeeId.Value);

                if (!deleted)
                    return NotFound(new
                    {
                        success = false,
                        message = "Expense claim not found."
                    });

                return Ok(new
                {
                    success = true,
                    message = "Expense claim deleted successfully."
                });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error deleting expense claim {ClaimId}.", id);

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to delete expense claim."
                });
            }
        }

        // =========================================================
        // APPROVE CLAIM
        // POST: api/ExpenseClaim/5/approve
        // =========================================================

        [HttpPost("{id:int}/approve")]
        public async Task<IActionResult> Approve(
            int id,
            [FromBody] ExpenseClaimDecisionDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return ValidationProblem(ModelState);

                var user = await GetCurrentUserAsync();

                if (user == null || user.EmployeeId <= 0)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var roles = await _userManager.GetRolesAsync(user);

var approvedByRole = roles.FirstOrDefault(r =>
    r.Equals("Admin", StringComparison.OrdinalIgnoreCase))
    ?? roles.FirstOrDefault(r =>
    r.Equals("HR", StringComparison.OrdinalIgnoreCase))
    ?? roles.FirstOrDefault(r =>
    r.Equals("Employee", StringComparison.OrdinalIgnoreCase))
    ?? roles.FirstOrDefault()
    ?? "Employee";

                var result = await _expenseClaimService.ApproveAsync(
                    id,
                    user.EmployeeId,
                    user.Id,
                        approvedByRole,

                    dto);

                if (result == null)
                    return NotFound(new
                    {
                        success = false,
                        message = "Expense claim not found."
                    });

                return Ok(new
                {
                    success = true,
                    message = "Expense claim approved successfully.",
                    data = result
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error approving expense claim {ClaimId}.", id);

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to approve expense claim."
                });
            }
        }

        // =========================================================
        // REJECT CLAIM
        // POST: api/ExpenseClaim/5/reject
        // =========================================================

        [HttpPost("{id:int}/reject")]
        public async Task<IActionResult> Reject(
            int id,
            [FromBody] ExpenseClaimDecisionDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return ValidationProblem(ModelState);

                var user = await GetCurrentUserAsync();

                if (user == null || user.EmployeeId <= 0)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var roles = await _userManager.GetRolesAsync(user);

                var rejectedByRole = roles.FirstOrDefault(r =>
                    r.Equals("Admin", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault(r =>
                    r.Equals("HR", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault(r =>
                    r.Equals("Employee", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault()
                    ?? "Employee";

                var result = await _expenseClaimService.RejectAsync(
    id,
    user.EmployeeId,
    user.Id,
    rejectedByRole,
    dto);

                if (result == null)
                    return NotFound(new
                    {
                        success = false,
                        message = "Expense claim not found."
                    });

                return Ok(new
                {
                    success = true,
                    message = "Expense claim rejected successfully.",
                    data = result
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error rejecting expense claim {ClaimId}.", id);

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to reject expense claim."
                });
            }
        }

        // =========================================================
        // MARK CLAIM AS PAID
        // POST: api/ExpenseClaim/5/pay
        // =========================================================

        [HttpPost("{id:int}/pay")]
        public async Task<IActionResult> MarkAsPaid(
     int id,
     [FromBody] PayExpenseClaimDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return ValidationProblem(ModelState);

                var user = await GetCurrentUserAsync();

                if (user == null || user.EmployeeId <= 0)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var roles = await _userManager.GetRolesAsync(user);

                var paidByRole = roles.FirstOrDefault(r =>
                    r.Equals("Admin", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault(r =>
                    r.Equals("HR", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault(r =>
                    r.Equals("Employee", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault()
                    ?? "Employee";

                var result = await _expenseClaimService.MarkAsPaidAsync(
                    id,
                    user.EmployeeId,
                    user.Id,
                    paidByRole,
                    dto);

                if (result == null)
                    return NotFound(new
                    {
                        success = false,
                        message = "Expense claim not found."
                    });

                return Ok(new
                {
                    success = true,
                    message = "Expense claim marked as paid successfully.",
                    data = result
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error marking expense claim {ClaimId} as paid.", id);

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to process expense claim payment."
                });
            }
        }

        // =========================================================
        // DASHBOARD SUMMARY
        // GET: api/ExpenseClaim/summary
        // =========================================================

        [HttpGet("summary")]
        public async Task<IActionResult> GetSummary()
        {
            try
            {
                var employeeId = await GetCurrentEmployeeIdAsync();

                if (!employeeId.HasValue)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var summary = await _expenseClaimService
                    .GetSummaryAsync(employeeId.Value);

                return Ok(new
                {
                    success = true,
                    message = "Expense claim summary retrieved successfully.",
                    data = summary
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error retrieving expense claim summary.");

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to retrieve expense claim summary."
                });
            }
        }

        // =========================================================
        // PAGINATION
        // GET: api/ExpenseClaim/paged?pageNumber=1&pageSize=10
        // =========================================================

        [HttpGet("paged")]
        public async Task<IActionResult> GetPaged(
            [FromQuery] int pageNumber = 1,
            [FromQuery] int pageSize = 10,
            [FromQuery] string? status = null)
        {
            try
            {
                var employeeId = await GetCurrentEmployeeIdAsync();

                if (!employeeId.HasValue)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var result = await _expenseClaimService.GetPagedAsync(
                    pageNumber,
                    pageSize,
                    employeeId.Value,
                    status);

                return Ok(new
                {
                    success = true,
                    message = "Expense claims retrieved successfully.",
                    data = result
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error retrieving paged expense claims.");

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to retrieve expense claims."
                });
            }
        }

        // =========================================================
        // BULK APPROVE
        // POST: api/ExpenseClaim/bulk-approve
        // =========================================================

        [HttpPost("bulk-approve")]
        public async Task<IActionResult> BulkApprove(
     [FromBody] BulkActionDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return ValidationProblem(ModelState);

                var user = await GetCurrentUserAsync();

                if (user == null || user.EmployeeId <= 0)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var roles = await _userManager.GetRolesAsync(user);

                var approvedByRole = roles.FirstOrDefault(r =>
                    r.Equals("Admin", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault(r =>
                        r.Equals("HR", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault(r =>
                        r.Equals("Employee", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault()
                    ?? "Employee";

                var result = await _expenseClaimService.BulkApproveAsync(
                    dto.ClaimIds,
                    user.EmployeeId,
                    user.Id,
                    approvedByRole);

                return Ok(new
                {
                    success = result,
                    message = "Selected expense claims approved successfully."
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error bulk approving expense claims.");

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to approve selected claims."
                });
            }
        }

        // =========================================================
        // BULK REJECT
        // POST: api/ExpenseClaim/bulk-reject
        // =========================================================

        [HttpPost("bulk-reject")]
        public async Task<IActionResult> BulkReject(
            [FromBody] BulkActionDto dto,
            [FromQuery] string reason)
        {
            try
            {
                if (!ModelState.IsValid)
                    return ValidationProblem(ModelState);

                if (string.IsNullOrWhiteSpace(reason))
                    return BadRequest(new
                    {
                        success = false,
                        message = "Rejection reason is required."
                    });

                var user = await GetCurrentUserAsync();

                if (user == null || user.EmployeeId <= 0)
                    return Unauthorized(new
                    {
                        success = false,
                        message = "Employee mapping not found."
                    });

                var roles = await _userManager.GetRolesAsync(user);

                var rejectedByRole = roles.FirstOrDefault(r =>
                    r.Equals("Admin", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault(r =>
                    r.Equals("HR", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault(r =>
                    r.Equals("Employee", StringComparison.OrdinalIgnoreCase))
                    ?? roles.FirstOrDefault()
                    ?? "Employee";

                var result = await _expenseClaimService.BulkRejectAsync(
                    dto.ClaimIds,
                    user.EmployeeId,
                    user.Id,
                        rejectedByRole,

                    reason);

                return Ok(new
                {
                    success = result,
                    message = "Selected expense claims rejected successfully."
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error bulk rejecting expense claims.");

                return StatusCode(500, new
                {
                    success = false,
                    message = "Unable to reject selected claims."
                });
            }
        }

        // GET: api/ExpenseClaim/documents/5
        [HttpGet("documents/{documentId:int}")]
        public async Task<IActionResult> GetDocument(int documentId)
        {
            try
            {
                if (documentId <= 0)
                    return BadRequest("Invalid document ID.");

                var user = await GetCurrentUserAsync();

                if (user == null)
                    return Unauthorized();

                var roles = await _userManager.GetRolesAsync(user);

                bool isAdmin = roles.Any(r =>
                    r.Equals("Admin", StringComparison.OrdinalIgnoreCase));

                int? employeeId = isAdmin ? null : user.EmployeeId;

                if (!isAdmin && employeeId <= 0)
                    return Unauthorized("Employee mapping not found.");

                var document = await _expenseClaimService
                    .GetDocumentFileAsync(documentId, employeeId);

                if (document == null)
                    return NotFound("Expense document not found.");

                return PhysicalFile(
                    document.Value.FilePath,
                    document.Value.ContentType,
                    document.Value.FileName,
                    enableRangeProcessing: true);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Error retrieving expense document {DocumentId}.",
                    documentId);

                return StatusCode(500,
                    "Unable to retrieve expense document.");
            }
        }
    }
}

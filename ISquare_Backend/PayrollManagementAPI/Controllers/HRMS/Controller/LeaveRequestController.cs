
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PayrollManagementAPI.DTO.LeaveDetails;
using PayrollManagementAPI.Services.LeaveDetails;
using System.Security.Claims;

namespace PayrollManagementAPI.Controllers
{
    [Route("api/leave-requests")]
    [ApiController]
    [Authorize]
    public class LeaveRequestController : ControllerBase
    {
        private readonly ILeaveRequestService _leaveRequestService;

        public LeaveRequestController(
            ILeaveRequestService leaveRequestService)
        {
            _leaveRequestService = leaveRequestService;
        }

        private bool TryGetEmployeeId(out int employeeId)
        {
            return int.TryParse(
                User.FindFirstValue("EmployeeId"),
                out employeeId);
        }

        // ==========================================
        // EMPLOYEE: APPLY FOR LEAVE
        // POST: api/leave-requests
        // ==========================================
        [HttpPost]
        public async Task<IActionResult> ApplyLeave(
            [FromBody] LeaveRequestCreateDto dto)
        {
            if (!TryGetEmployeeId(out int employeeId))
            {
                return Unauthorized(new
                {
                    success = false,
                    message = "Employee ID not found in login token."
                });
            }

            int targetEmployeeId =
                (User.IsInRole("Admin") || User.IsInRole("HR")) && dto.EmployeeID > 0
                    ? dto.EmployeeID
                    : employeeId;

            var result = await _leaveRequestService.ApplyLeaveAsync(
                targetEmployeeId,
                dto);

            if (!result.Success)
            {
                return BadRequest(new
                {
                    success = false,
                    message = result.Message
                });
            }

            return Ok(new
            {
                success = true,
                message = result.Message
            });
        }

        // ==========================================
        // EMPLOYEE: MY LEAVE REQUESTS
        // GET: api/leave-requests/my
        // ==========================================
        [HttpGet("my")]
        public async Task<IActionResult> GetMyLeaveRequests()
        {
            if (!TryGetEmployeeId(out int employeeId))
            {
                return Unauthorized(new
                {
                    message = "Employee ID not found in login token."
                });
            }

            var result =
                await _leaveRequestService.GetMyLeaveRequestsAsync(
                    employeeId);

            return Ok(result);
        }

        // ==========================================
        // EMPLOYEE: MY LEAVE BALANCES
        // GET: api/leave-requests/my-balances
        // ==========================================
        [HttpGet("my-balances")]
        public async Task<IActionResult> GetMyLeaveBalances(
            [FromQuery] int? financialYear = null)
        {
            if (!TryGetEmployeeId(out int employeeId))
            {
                return Unauthorized(new
                {
                    message = "Employee ID not found in login token."
                });
            }

            int year = financialYear ??
                (DateTime.Today.Month >= 4
                    ? DateTime.Today.Year
                    : DateTime.Today.Year - 1);

            var result =
                await _leaveRequestService.GetMyLeaveBalancesAsync(
                    employeeId,
                    year);

            return Ok(result);
        }

        // ==========================================
        // MANAGER: TEAM PENDING REQUESTS
        // GET: api/leave-requests/team-pending
        // ==========================================
        [HttpGet("team-pending")]
        public async Task<IActionResult> GetTeamPendingRequests()
        {
            if (!TryGetEmployeeId(out int managerId))
            {
                return Unauthorized(new
                {
                    message = "Employee ID not found in login token."
                });
            }

            var result =
                await _leaveRequestService.GetTeamPendingRequestsAsync(
                    managerId);

            return Ok(result);
        }

        // ==========================================
        // MANAGER: TEAM LEAVE HISTORY
        // GET: api/leave-requests/team-history
        // ==========================================
        [HttpGet("team-history")]
        public async Task<IActionResult> GetTeamLeaveHistory()
        {
            if (!TryGetEmployeeId(out int managerId))
            {
                return Unauthorized(new
                {
                    message = "Employee ID not found in login token."
                });
            }

            var result =
                await _leaveRequestService.GetTeamLeaveHistoryAsync(
                    managerId);

            return Ok(result);
        }

        // ==========================================
        // CHECK ATTENDANCE / OUTDOOR DUTY CONFLICT
        // GET: api/leave-requests/{id}/attendance-conflict
        // ==========================================
        [HttpGet("{id}/attendance-conflict")]
        public async Task<IActionResult> CheckAttendanceConflict(int id)
        {
            var result = await _leaveRequestService.CheckAttendanceConflictAsync(id);
            return Ok(result);
        }

        // ==========================================
        // MANAGER: APPROVE LEAVE
        // PUT: api/leave-requests/{id}/approve?confirmConflict=false
        // ==========================================
        [HttpPut("{id}/approve")]
        public async Task<IActionResult> ApproveLeave(
            int id,
            [FromQuery] bool confirmConflict = false)
        {
            if (!TryGetEmployeeId(out int managerId))
            {
                return Unauthorized(new
                {
                    message = "Employee ID not found in login token."
                });
            }

            var result =
                await _leaveRequestService.ApproveLeaveAsync(
                    id,
                    managerId,
                    confirmConflict);

            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new
                {
                    success = false,
                    message = result.Message,
                    requiresConflictConfirmation = result.RequiresConflictConfirmation,
                    conflictingDates = result.ConflictingDates
                });
            }

            return Ok(new
            {
                success = true,
                message = result.Message
            });
        }

        // ==========================================
        // MANAGER: REJECT LEAVE
        // PUT: api/leave-requests/{id}/reject
        // ==========================================
        [HttpPut("{id}/reject")]
        public async Task<IActionResult> RejectLeave(int id)
        {
            if (!TryGetEmployeeId(out int managerId))
            {
                return Unauthorized(new
                {
                    message = "Employee ID not found in login token."
                });
            }

            var result =
                await _leaveRequestService.RejectLeaveAsync(
                    id,
                    managerId);

            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new
                {
                    success = false,
                    message = result.Message
                });
            }

            return Ok(new
            {
                success = true,
                message = result.Message
            });
        }

        // ==========================================
        // EMPLOYEE: CANCEL OWN LEAVE
        // PUT: api/leave-requests/{id}/cancel
        // ==========================================
        [HttpPut("{id}/cancel")]
        public async Task<IActionResult> CancelLeave(int id)
        {
            if (!TryGetEmployeeId(out int employeeId))
            {
                return Unauthorized(new
                {
                    success = false,
                    message = "Employee ID not found in login token."
                });
            }

            var result = await _leaveRequestService.CancelLeaveAsync(id, employeeId);

            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new
                {
                    success = false,
                    message = result.Message
                });
            }

            return Ok(new
            {
                success = true,
                message = result.Message
            });
        }

        // ==========================================
        // ADMIN / HR: ALL EMPLOYEE PENDING REQUESTS
        // GET: api/leave-requests/admin-hr/pending
        // ==========================================
        [HttpGet("admin-hr/pending")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAllPendingRequests()
        {
            var result =
                await _leaveRequestService.GetAllPendingRequestsAsync();

            return Ok(result);
        }

        // ==========================================
        // ADMIN / HR: ALL EMPLOYEE LEAVE HISTORY
        // GET: api/leave-requests/admin-hr/history
        // ==========================================
        [HttpGet("admin-hr/history")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> GetAllLeaveHistory()
        {
            var result =
                await _leaveRequestService.GetAllLeaveHistoryAsync();

            return Ok(result);
        }

        // ==========================================
        // ADMIN / HR: APPROVE ANY EMPLOYEE REQUEST
        // PUT: api/leave-requests/{id}/admin-approve?confirmConflict=false
        // ==========================================
        [HttpPut("{id}/admin-approve")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> AdminApproveLeave(
            int id,
            [FromQuery] bool confirmConflict = false)
        {
            if (!TryGetEmployeeId(out int approverId))
            {
                return Unauthorized(new
                {
                    success = false,
                    message = "Employee ID not found in login token."
                });
            }

            var result =
                await _leaveRequestService.ApproveLeaveForAdminAsync(
                    id,
                    approverId,
                    confirmConflict);

            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new
                {
                    success = false,
                    message = result.Message,
                    requiresConflictConfirmation = result.RequiresConflictConfirmation,
                    conflictingDates = result.ConflictingDates
                });
            }

            return Ok(new
            {
                success = true,
                message = result.Message
            });
        }

        // ==========================================
        // ADMIN / HR: REJECT ANY EMPLOYEE REQUEST
        // PUT: api/leave-requests/{id}/admin-reject?allowApproved=false
        // ==========================================
        [HttpPut("{id}/admin-reject")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> AdminRejectLeave(
            int id,
            [FromQuery] bool allowApproved = false)
        {
            if (!TryGetEmployeeId(out int approverId))
            {
                return Unauthorized(new
                {
                    success = false,
                    message = "Employee ID not found in login token."
                });
            }

            var result =
                await _leaveRequestService.RejectLeaveForAdminAsync(
                    id,
                    approverId,
                    allowApproved);

            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new
                {
                    success = false,
                    message = result.Message
                });
            }

            return Ok(new
            {
                success = true,
                message = result.Message
            });
        }

        // ==========================================
        // ADMIN / HR: CANCEL ANY EMPLOYEE REQUEST
        // PUT: api/leave-requests/{id}/admin-cancel
        // ==========================================
        [HttpPut("{id}/admin-cancel")]
        [Authorize(Roles = "Admin,HR")]
        public async Task<IActionResult> AdminCancelLeave(int id)
        {
            if (!TryGetEmployeeId(out int approverId))
            {
                return Unauthorized(new
                {
                    success = false,
                    message = "Employee ID not found in login token."
                });
            }

            var result = await _leaveRequestService.CancelLeaveForAdminAsync(id, approverId);

            if (!result.Success)
            {
                return StatusCode(result.StatusCode, new
                {
                    success = false,
                    message = result.Message
                });
            }

            return Ok(new
            {
                success = true,
                message = result.Message
            });
        }
    }
}

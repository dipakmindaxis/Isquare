using System.Security.Claims;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.OutdoorDuty;
using CompanyPlatform.Core.Services.AccessControl;
using CompanyPlatform.CRM.Services.ActivityLog;
using CompanyPlatform.CRM.Services.Notification;
using OutdoorDutyModel = CompanyPlatform.Core.Models.HRMS.OutdoorDuty;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;

namespace PayrollManagementAPI.Services.OutdoorDuty
{
    public class OutdoorDutyService : IOutdoorDutyService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<OutdoorDutyService> _logger;
        private readonly IAccessControlService? _accessControlService;
        private readonly IActivityLogService? _activityLogService;
        private readonly INotificationService? _notificationService;
        private readonly IUserConnectionService? _userConnectionService;
        private readonly IHubContext<NotificationHub>? _hubContext;

        public OutdoorDutyService(
            ApplicationDBContext context,
            ILogger<OutdoorDutyService> logger,
            IAccessControlService? accessControlService = null,
            IActivityLogService? activityLogService = null,
            INotificationService? notificationService = null,
            IUserConnectionService? userConnectionService = null,
            IHubContext<NotificationHub>? hubContext = null)
        {
            _context = context;
            _logger = logger;
            _accessControlService = accessControlService;
            _activityLogService = activityLogService;
            _notificationService = notificationService;
            _userConnectionService = userConnectionService;
            _hubContext = hubContext;
        }

        public async Task<OutdoorDutyViewDto> CreateOutdoorDutyAsync(int employeeId, CreateOutdoorDutyDto dto)
        {
            if (employeeId <= 0)
            {
                throw new UnauthorizedAccessException("Authenticated employee identifier is missing or invalid.");
            }

            if (dto == null)
            {
                throw new ArgumentException("Request payload is required.");
            }

            var trimmedDescription = dto.Description?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(trimmedDescription))
            {
                throw new ArgumentException("Description is required and cannot be whitespace.");
            }

            if (trimmedDescription.Length > 500)
            {
                throw new ArgumentException("Description cannot exceed 500 characters.");
            }

            if (dto.FromDate == null || dto.FromDate.Value == default)
            {
                throw new ArgumentException("From Date is required.");
            }

            if (dto.ToDate == null || dto.ToDate.Value == default)
            {
                throw new ArgumentException("To Date is required.");
            }

            var fromDate = dto.FromDate.Value.Date;
            var toDate = dto.ToDate.Value.Date;

            if (toDate < fromDate)
            {
                throw new ArgumentException("To Date cannot be earlier than From Date.");
            }

            var employee = await _context.Tbl_Employee
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.ID == employeeId && !e.IsDeleted && e.IsActive);

            if (employee == null)
            {
                throw new UnauthorizedAccessException("Employee record not found or is inactive.");
            }

            var totalDays = (toDate - fromDate).Days + 1;
            var nowUtc = DateTime.UtcNow;

            var entity = new OutdoorDutyModel
            {
                EmployeeID = employeeId,
                FromDate = fromDate,
                ToDate = toDate,
                TotalDays = totalDays,
                Description = trimmedDescription,
                AppliedDate = nowUtc,
                Status = "Pending",
                IsDeleted = false,
                CreatedDate = nowUtc
            };

            if (_context.Database.IsRelational())
            {
                var strategy = _context.Database.CreateExecutionStrategy();
                await strategy.ExecuteAsync(async () =>
                {
                    await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

                    var hasOverlap = await _context.Tbl_OutdoorDuties
                        .AsNoTracking()
                        .AnyAsync(od =>
                            od.EmployeeID == employeeId &&
                            !od.IsDeleted &&
                            (od.Status == "Pending" || od.Status == "Approved") &&
                            od.FromDate <= toDate &&
                            od.ToDate >= fromDate);

                    if (hasOverlap)
                    {
                        throw new InvalidOperationException("An overlapping Pending or Approved Outdoor Duty request already exists for the selected dates.");
                    }

                    _context.Tbl_OutdoorDuties.Add(entity);
                    await _context.SaveChangesAsync();
                    await transaction.CommitAsync();
                });
            }
            else
            {
                var hasOverlap = await _context.Tbl_OutdoorDuties
                    .AsNoTracking()
                    .AnyAsync(od =>
                        od.EmployeeID == employeeId &&
                        !od.IsDeleted &&
                        (od.Status == "Pending" || od.Status == "Approved") &&
                        od.FromDate <= toDate &&
                        od.ToDate >= fromDate);

                if (hasOverlap)
                {
                    throw new InvalidOperationException("An overlapping Pending or Approved Outdoor Duty request already exists for the selected dates.");
                }

                _context.Tbl_OutdoorDuties.Add(entity);
                await _context.SaveChangesAsync();
            }

            _logger.LogInformation("Created Outdoor Duty request ID {OutdoorDutyId} for EmployeeID {EmployeeId}.", entity.Id, employeeId);

            var employeeName = FormatEmployeeName(employee);
            await TryLogActivityAsync(
                "Create",
                $"{employeeName} ({employee.EmployeeCode}) submitted an Outdoor Duty request from {fromDate:yyyy-MM-dd} to {toDate:yyyy-MM-dd} ({totalDays} day(s)).",
                entity.Id,
                employeeId,
                employeeName);

            await TryNotifyReviewersOnCreateAsync(employee, entity);

            return new OutdoorDutyViewDto
            {
                Id = entity.Id,
                EmployeeID = entity.EmployeeID,
                EmployeeName = employeeName,
                EmployeeCode = employee.EmployeeCode,
                FromDate = entity.FromDate,
                ToDate = entity.ToDate,
                TotalDays = entity.TotalDays,
                Description = entity.Description,
                AppliedDate = entity.AppliedDate,
                Status = entity.Status,
                ApproverID = null,
                ApproverName = null,
                ApprovalDate = null,
                ManagerRemarks = null
            };
        }

        public async Task<IEnumerable<OutdoorDutyViewDto>> GetMyOutdoorDutiesAsync(int employeeId)
        {
            if (employeeId <= 0)
            {
                throw new UnauthorizedAccessException("Authenticated employee identifier is missing or invalid.");
            }

            _logger.LogInformation("Fetching Outdoor Duty requests for EmployeeID: {EmployeeId}", employeeId);

            return await _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .Include(od => od.Employee)
                .Include(od => od.Approver)
                .Where(od => od.EmployeeID == employeeId && !od.IsDeleted)
                .OrderByDescending(od => od.AppliedDate)
                .ThenByDescending(od => od.Id)
                .Select(od => MapToViewDto(od))
                .ToListAsync();
        }

        public async Task<OutdoorDutyViewDto?> GetOutdoorDutyByIdAsync(int id, ClaimsPrincipal user)
        {
            var (currentEmployeeId, _, roleName, _) = ExtractUserContext(user);

            if (string.Equals(roleName, "Customer", StringComparison.OrdinalIgnoreCase))
            {
                throw new UnauthorizedAccessException("Customers are not authorized to access Outdoor Duty records.");
            }

            var entity = await _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .Include(od => od.Employee)
                .Include(od => od.Approver)
                .FirstOrDefaultAsync(od => od.Id == id && !od.IsDeleted);

            if (entity == null)
            {
                return null;
            }

            var isAdminOrHr = IsAdminOrHr(roleName);
            var isOwner = currentEmployeeId.HasValue && entity.EmployeeID == currentEmployeeId.Value;

            if (!isAdminOrHr && !isOwner)
            {
                throw new UnauthorizedAccessException("You are not authorized to view this Outdoor Duty request.");
            }

            return MapToViewDto(entity);
        }

        public async Task<IEnumerable<OutdoorDutyViewDto>> GetPendingApprovalsAsync(ClaimsPrincipal user)
        {
            var (currentEmployeeId, _, roleName, _) = ExtractUserContext(user);

            if (!IsAdminOrHr(roleName))
            {
                throw new UnauthorizedAccessException("Only authorized HR or Admin users can view pending approvals.");
            }

            _logger.LogInformation("Fetching pending Outdoor Duty approvals for Role: {Role}", roleName);

            var query = _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .Include(od => od.Employee)
                .Include(od => od.Approver)
                .Where(od => !od.IsDeleted && od.Status == "Pending");

            if (currentEmployeeId.HasValue)
            {
                query = query.Where(od => od.EmployeeID != currentEmployeeId.Value);
            }

            return await query
                .OrderBy(od => od.AppliedDate)
                .ThenBy(od => od.Id)
                .Select(od => MapToViewDto(od))
                .ToListAsync();
        }

        public async Task<IEnumerable<OutdoorDutyViewDto>> GetHistoryAsync(ClaimsPrincipal user)
        {
            var (_, _, roleName, _) = ExtractUserContext(user);

            if (!IsAdminOrHr(roleName))
            {
                throw new UnauthorizedAccessException("Only authorized HR or Admin users can view Outdoor Duty approval history.");
            }

            _logger.LogInformation("Fetching Outdoor Duty approval history for Role: {Role}", roleName);

            return await _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .Include(od => od.Employee)
                .Include(od => od.Approver)
                .Where(od => !od.IsDeleted && (od.Status == "Approved" || od.Status == "Rejected"))
                .OrderByDescending(od => od.ApprovalDate ?? od.UpdatedDate ?? od.AppliedDate)
                .ThenByDescending(od => od.Id)
                .Select(od => MapToViewDto(od))
                .ToListAsync();
        }

        public async Task<OutdoorDutyViewDto> UpdateStatusAsync(int id, ClaimsPrincipal user, UpdateODStatusDto dto)
        {
            var (currentEmployeeId, currentUserId, roleName, claimDisplayName) = ExtractUserContext(user);

            if (!IsAdminOrHr(roleName))
            {
                throw new UnauthorizedAccessException("Only authorized HR or Admin users can approve or reject Outdoor Duty requests.");
            }

            if (_accessControlService != null)
            {
                var perms = await _accessControlService.GetAllPermissionsByRoleAsync(roleName);
                var formPerm = perms.FirstOrDefault(p =>
                    p.FormName.Equals("OutdoorDuty", StringComparison.OrdinalIgnoreCase));
                if (formPerm != null && !formPerm.CanEdit)
                {
                    throw new UnauthorizedAccessException("You do not have permission to review Outdoor Duty requests.");
                }
            }

            if (dto == null || string.IsNullOrWhiteSpace(dto.Status))
            {
                throw new ArgumentException("Status is required.");
            }

            string normalizedStatus;
            if (string.Equals(dto.Status.Trim(), "Approved", StringComparison.OrdinalIgnoreCase))
            {
                normalizedStatus = "Approved";
            }
            else if (string.Equals(dto.Status.Trim(), "Rejected", StringComparison.OrdinalIgnoreCase))
            {
                normalizedStatus = "Rejected";
            }
            else
            {
                throw new ArgumentException("Invalid status. Only 'Approved' or 'Rejected' are allowed.");
            }

            var trimmedRemarks = string.IsNullOrWhiteSpace(dto.ManagerRemarks)
                ? null
                : dto.ManagerRemarks.Trim();

            if (trimmedRemarks != null && trimmedRemarks.Length > 500)
            {
                throw new ArgumentException("Manager remarks cannot exceed 500 characters.");
            }

            if (normalizedStatus == "Rejected" && string.IsNullOrWhiteSpace(trimmedRemarks))
            {
                throw new ArgumentException("Manager remarks are mandatory when rejecting an Outdoor Duty request.");
            }

            var entity = await _context.Tbl_OutdoorDuties
                .Include(od => od.Employee)
                .FirstOrDefaultAsync(od => od.Id == id && !od.IsDeleted);

            if (entity == null)
            {
                throw new KeyNotFoundException($"Outdoor Duty request with ID {id} not found.");
            }

            var isSelfRequest =
                (currentEmployeeId.HasValue && entity.EmployeeID == currentEmployeeId.Value) ||
                (!string.IsNullOrEmpty(currentUserId) && entity.Employee != null &&
                 string.Equals(entity.Employee.UserId, currentUserId, StringComparison.OrdinalIgnoreCase));

            if (isSelfRequest)
            {
                throw new UnauthorizedAccessException("You cannot approve or reject your own Outdoor Duty request.");
            }

            if (!string.Equals(entity.Status, "Pending", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException($"Outdoor Duty request has already been {entity.Status} and cannot be processed again.");
            }

            string approverName = claimDisplayName;
            if (currentEmployeeId.HasValue)
            {
                var approverEmployee = await _context.Tbl_Employee
                    .AsNoTracking()
                    .FirstOrDefaultAsync(e => e.ID == currentEmployeeId.Value && !e.IsDeleted);

                if (approverEmployee != null)
                {
                    approverName = FormatEmployeeName(approverEmployee);
                }
            }

            var nowUtc = DateTime.UtcNow;
            entity.Status = normalizedStatus;
            entity.ApproverID = currentEmployeeId;
            entity.ApproverUserId = currentUserId;
            entity.ApproverName = approverName;
            entity.ApprovalDate = nowUtc;
            entity.ManagerRemarks = trimmedRemarks;
            entity.UpdatedDate = nowUtc;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                throw new InvalidOperationException("This Outdoor Duty request was already processed by another reviewer.");
            }

            _logger.LogInformation(
                "Outdoor Duty request ID {OutdoorDutyId} {Status} by {ApproverName} (EmployeeId: {ApproverId}, UserId: {UserId}).",
                entity.Id,
                normalizedStatus,
                approverName,
                currentEmployeeId,
                currentUserId);

            var requesterName = entity.Employee != null ? FormatEmployeeName(entity.Employee) : $"Employee #{entity.EmployeeID}";
            await TryLogActivityAsync(
                normalizedStatus == "Approved" ? "Approve" : "Reject",
                $"{approverName} {normalizedStatus.ToLowerInvariant()} Outdoor Duty request #{entity.Id} for {requesterName} ({entity.FromDate:yyyy-MM-dd} to {entity.ToDate:yyyy-MM-dd}).",
                entity.Id,
                currentEmployeeId,
                approverName);

            await TryNotifyEmployeeOnDecisionAsync(entity, normalizedStatus, approverName);

            return new OutdoorDutyViewDto
            {
                Id = entity.Id,
                EmployeeID = entity.EmployeeID,
                EmployeeName = requesterName,
                EmployeeCode = entity.Employee?.EmployeeCode ?? string.Empty,
                FromDate = entity.FromDate,
                ToDate = entity.ToDate,
                TotalDays = entity.TotalDays,
                Description = entity.Description,
                AppliedDate = entity.AppliedDate,
                Status = entity.Status,
                ApproverID = entity.ApproverID,
                ApproverName = entity.ApproverName,
                ApprovalDate = entity.ApprovalDate,
                ManagerRemarks = entity.ManagerRemarks
            };
        }

        private static (int? EmployeeId, string? UserId, string RoleName, string DisplayName) ExtractUserContext(ClaimsPrincipal user)
        {
            if (user == null || user.Identity?.IsAuthenticated != true)
            {
                throw new UnauthorizedAccessException("User is not authenticated.");
            }

            int? employeeId = null;
            var empClaim = user.FindFirstValue("EmployeeId");
            if (int.TryParse(empClaim, out var parsedEmpId) && parsedEmpId > 0)
            {
                employeeId = parsedEmpId;
            }

            var userId = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("UserId");
            var roleName = user.FindFirstValue(ClaimTypes.Role) ?? string.Empty;

            var firstName = user.FindFirstValue("FirstName") ?? string.Empty;
            var lastName = user.FindFirstValue("LastName") ?? string.Empty;
            var displayName = $"{firstName} {lastName}".Trim();
            if (string.IsNullOrWhiteSpace(displayName))
            {
                displayName = user.FindFirstValue(ClaimTypes.Email) ?? user.Identity?.Name ?? "Reviewer";
            }

            return (employeeId, userId, roleName, displayName);
        }

        private static bool IsAdminOrHr(string roleName)
        {
            return string.Equals(roleName, "Admin", StringComparison.OrdinalIgnoreCase) ||
                   string.Equals(roleName, "HR", StringComparison.OrdinalIgnoreCase);
        }

        private static string FormatEmployeeName(EmployeeModel? employee)
        {
            if (employee == null) return string.Empty;
            return $"{employee.FirstName} {employee.LastName}".Trim();
        }

        private static OutdoorDutyViewDto MapToViewDto(OutdoorDutyModel od)
        {
            return new OutdoorDutyViewDto
            {
                Id = od.Id,
                EmployeeID = od.EmployeeID,
                EmployeeName = FormatEmployeeName(od.Employee),
                EmployeeCode = od.Employee?.EmployeeCode ?? string.Empty,
                FromDate = od.FromDate,
                ToDate = od.ToDate,
                TotalDays = od.TotalDays,
                Description = od.Description,
                AppliedDate = od.AppliedDate,
                Status = od.Status,
                ApproverID = od.ApproverID,
                ApproverName = !string.IsNullOrWhiteSpace(od.ApproverName)
                    ? od.ApproverName
                    : (od.Approver != null ? FormatEmployeeName(od.Approver) : null),
                ApprovalDate = od.ApprovalDate,
                ManagerRemarks = od.ManagerRemarks
            };
        }

        private async Task TryLogActivityAsync(
            string activityType,
            string description,
            int referenceId,
            int? employeeId,
            string employeeName)
        {
            if (_activityLogService == null) return;

            try
            {
                _logger.LogInformation(
                    "OutdoorDuty ActivityLog: {ActivityType} - {Description} (RefId: {ReferenceId}, EmployeeId: {EmployeeId}, EmployeeName: {EmployeeName})",
                    activityType,
                    description,
                    referenceId,
                    employeeId,
                    employeeName);
                await Task.CompletedTask;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to write ActivityLog entry for OutdoorDuty ID {OutdoorDutyId}.", referenceId);
            }
        }

        private async Task TryNotifyReviewersOnCreateAsync(EmployeeModel requester, OutdoorDutyModel entity)
        {
            if (_notificationService == null) return;

            try
            {
                var recipientIds = new HashSet<int>();

                if (requester.ReportingTo.HasValue && requester.ReportingTo.Value > 0 && requester.ReportingTo.Value != requester.ID)
                {
                    recipientIds.Add(requester.ReportingTo.Value);
                }

                var reviewerRoles = await _context.Roles
                    .AsNoTracking()
                    .Where(r => r.Name == "Admin" || r.Name == "HR")
                    .Select(r => r.Id)
                    .ToListAsync();

                if (reviewerRoles.Count > 0)
                {
                    var reviewerUserIds = await _context.UserRoles
                        .AsNoTracking()
                        .Where(ur => reviewerRoles.Contains(ur.RoleId))
                        .Select(ur => ur.UserId)
                        .Distinct()
                        .ToListAsync();

                    if (reviewerUserIds.Count > 0)
                    {
                        var reviewerEmployeeIds = await _context.Users
                            .AsNoTracking()
                            .Where(u => reviewerUserIds.Contains(u.Id) && u.EmployeeId > 0 && u.EmployeeId != requester.ID)
                            .Select(u => u.EmployeeId)
                            .ToListAsync();

                        foreach (var empId in reviewerEmployeeIds)
                        {
                            recipientIds.Add(empId);
                        }
                    }
                }

                var requesterName = FormatEmployeeName(requester);
                var message = $"New Outdoor Duty request from {requesterName} ({entity.FromDate:dd MMM yyyy} to {entity.ToDate:dd MMM yyyy}).";

                foreach (var recipientId in recipientIds)
                {
                    await _notificationService.CreateNotificationAsync(recipientId, message);
                    await TryPushSignalRAsync(recipientId, message);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send Outdoor Duty submission notifications for ID {OutdoorDutyId}.", entity.Id);
            }
        }

        private async Task TryNotifyEmployeeOnDecisionAsync(OutdoorDutyModel entity, string status, string approverName)
        {
            if (_notificationService == null) return;

            try
            {
                var message = $"Your Outdoor Duty request ({entity.FromDate:dd MMM yyyy} to {entity.ToDate:dd MMM yyyy}) was {status} by {approverName}.";
                await _notificationService.CreateNotificationAsync(entity.EmployeeID, message);
                await TryPushSignalRAsync(entity.EmployeeID, message);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send Outdoor Duty decision notification for ID {OutdoorDutyId}.", entity.Id);
            }
        }

        private async Task TryPushSignalRAsync(int employeeId, string message)
        {
            if (_userConnectionService == null || _hubContext == null) return;

            var connectionId = _userConnectionService.GetUserConnection(employeeId);
            if (!string.IsNullOrEmpty(connectionId))
            {
                await _hubContext.Clients.Client(connectionId).SendAsync("ReceiveNotification", message);
            }
        }
    }
}


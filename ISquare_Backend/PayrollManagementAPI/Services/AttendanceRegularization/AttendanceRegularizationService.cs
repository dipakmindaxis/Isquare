using System.Security.Claims;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using CompanyPlatform.CRM.Services.Notification;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.AttendanceRegularization;
using AttendanceModel = CompanyPlatform.Core.Models.HRMS.Attendance;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using RegularizationModel = CompanyPlatform.Core.Models.HRMS.AttendanceRegularization;

namespace PayrollManagementAPI.Services.AttendanceRegularization
{
    public class AttendanceRegularizationService : IAttendanceRegularizationService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<AttendanceRegularizationService> _logger;
        private readonly INotificationService? _notificationService;
        private readonly IUserConnectionService? _userConnectionService;
        private readonly IHubContext<NotificationHub>? _hubContext;

        private static readonly string[] AllowedRequestTypes =
        {
            "Missed Punch",
            "In/Out Time Correction",
            "Work From Home",
            "Half Day"
        };

        public AttendanceRegularizationService(
            ApplicationDBContext context,
            ILogger<AttendanceRegularizationService> logger,
            INotificationService? notificationService = null,
            IUserConnectionService? userConnectionService = null,
            IHubContext<NotificationHub>? hubContext = null)
        {
            _context = context;
            _logger = logger;
            _notificationService = notificationService;
            _userConnectionService = userConnectionService;
            _hubContext = hubContext;
        }

        public async Task<AttendanceRegularizationViewDto> CreateAsync(int employeeId, CreateAttendanceRegularizationDto dto)
        {
            if (employeeId <= 0)
                throw new UnauthorizedAccessException("Authenticated employee identifier is missing or invalid.");

            if (dto == null)
                throw new ArgumentException("Request payload is required.");

            if (dto.AttendanceDate == null || dto.AttendanceDate.Value == default)
                throw new ArgumentException("Attendance date is required.");

            var attendanceDate = dto.AttendanceDate.Value.Date;
            var reason = dto.Reason?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(reason))
                throw new ArgumentException("Reason is required.");
            if (reason.Length > 500)
                throw new ArgumentException("Reason cannot exceed 500 characters.");

            var reqType = AllowedRequestTypes.FirstOrDefault(t =>
                t.Equals(dto.RequestType?.Trim(), StringComparison.OrdinalIgnoreCase));
            if (reqType == null)
                throw new ArgumentException("Invalid request type.");

            if (dto.RequestedInTime.HasValue && dto.RequestedOutTime.HasValue &&
                dto.RequestedOutTime.Value <= dto.RequestedInTime.Value)
            {
                throw new ArgumentException("Requested Check-Out time must be later than Check-In time.");
            }

            var employee = await _context.Tbl_Employee
                .AsNoTracking()
                .Include(e => e.Department)
                .FirstOrDefaultAsync(e => e.ID == employeeId && !e.IsDeleted && e.IsActive);

            if (employee == null)
                throw new UnauthorizedAccessException("Employee record not found or is inactive.");

            var duplicatePending = await _context.Tbl_AttendanceRegularizations
                .AsNoTracking()
                .AnyAsync(r => r.EmployeeID == employeeId &&
                               !r.IsDeleted &&
                               r.AttendanceDate == attendanceDate &&
                               r.Status == "Pending");

            if (duplicatePending)
                throw new InvalidOperationException("A pending regularization request already exists for this date.");

            var nowUtc = DateTime.UtcNow;
            var entity = new RegularizationModel
            {
                EmployeeID = employeeId,
                AttendanceDate = attendanceDate,
                RequestType = reqType,
                RequestedInTime = dto.RequestedInTime,
                RequestedOutTime = dto.RequestedOutTime,
                Reason = reason,
                Status = "Pending",
                AppliedDate = nowUtc,
                CreatedDate = nowUtc,
                IsDeleted = false
            };

            _context.Tbl_AttendanceRegularizations.Add(entity);
            await _context.SaveChangesAsync();

            return MapToDto(entity, employee, null);
        }

        public async Task<IEnumerable<AttendanceRegularizationViewDto>> GetMyRequestsAsync(int employeeId)
        {
            if (employeeId <= 0)
                throw new UnauthorizedAccessException("Authenticated employee identifier is missing or invalid.");

            var list = await _context.Tbl_AttendanceRegularizations
                .AsNoTracking()
                .Include(r => r.Employee)
                    .ThenInclude(e => e!.Department)
                .Where(r => r.EmployeeID == employeeId && !r.IsDeleted)
                .OrderByDescending(r => r.AppliedDate)
                .ToListAsync();

            return list.Select(r => MapToDto(r, r.Employee, null)).ToList();
        }

        public async Task<IEnumerable<AttendanceRegularizationViewDto>> GetPendingApprovalsAsync(
            ClaimsPrincipal user, int? month = null, int? year = null)
        {
            var query = BuildScopedQuery(user, month, year)
                .Where(r => r.Status == "Pending");

            var list = await query
                .OrderByDescending(r => r.AppliedDate)
                .ToListAsync();

            return list.Select(r => MapToDto(r, r.Employee, null)).ToList();
        }

        public async Task<IEnumerable<AttendanceRegularizationViewDto>> GetHistoryAsync(
            ClaimsPrincipal user, int? month = null, int? year = null)
        {
            var query = BuildScopedQuery(user, month, year)
                .Where(r => r.Status == "Approved" || r.Status == "Rejected");

            var list = await query
                .OrderByDescending(r => r.ApprovalDate ?? r.AppliedDate)
                .ToListAsync();

            return list.Select(r => MapToDto(r, r.Employee, null)).ToList();
        }

        public async Task<AttendanceRegularizationViewDto?> GetByIdAsync(int id, ClaimsPrincipal user)
        {
            var entity = await _context.Tbl_AttendanceRegularizations
                .AsNoTracking()
                .Include(r => r.Employee)
                    .ThenInclude(e => e!.Department)
                .FirstOrDefaultAsync(r => r.Id == id && !r.IsDeleted);

            if (entity == null)
                return null;

            var isAdminOrHr = user.IsInRole("Admin") || user.IsInRole("Administrator") || user.IsInRole("SuperAdmin") || user.IsInRole("HR");
            var callerEmpId = int.TryParse(user.FindFirstValue("EmployeeId"), out var empId) ? empId : 0;

            if (!isAdminOrHr && entity.EmployeeID != callerEmpId)
                throw new UnauthorizedAccessException("You are not authorized to view this request.");

            var existingAtt = await _context.Tbl_Attendance
                .AsNoTracking()
                .FirstOrDefaultAsync(a => !a.IsDeleted && a.EmployeeID == entity.EmployeeID && a.Date == entity.AttendanceDate);

            return MapToDto(entity, entity.Employee, existingAtt);
        }

        public async Task<AttendanceRegularizationViewDto> UpdateStatusAsync(
            int id, ClaimsPrincipal user, UpdateAttendanceRegularizationStatusDto dto)
        {
            var nextStatus = dto.Status?.Trim();
            if (!string.Equals(nextStatus, "Approved", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(nextStatus, "Rejected", StringComparison.OrdinalIgnoreCase))
            {
                throw new ArgumentException("Status must be 'Approved' or 'Rejected'.");
            }

            var normalizedStatus = string.Equals(nextStatus, "Approved", StringComparison.OrdinalIgnoreCase)
                ? "Approved"
                : "Rejected";

            var entity = await _context.Tbl_AttendanceRegularizations
                .Include(r => r.Employee)
                    .ThenInclude(e => e!.Department)
                .FirstOrDefaultAsync(r => r.Id == id && !r.IsDeleted);

            if (entity == null)
                throw new KeyNotFoundException($"Attendance regularization request #{id} not found.");

            if (!string.Equals(entity.Status, "Pending", StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException($"Request #{id} has already been {entity.Status}.");

            var approverEmpId = int.TryParse(user.FindFirstValue("EmployeeId"), out var eid) && eid > 0 ? eid : (int?)null;
            var approverUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
            var approverName = user.FindFirstValue(ClaimTypes.Name) ?? user.Identity?.Name ?? "Admin";

            if (approverEmpId.HasValue)
            {
                var approverEmp = await _context.Tbl_Employee
                    .AsNoTracking()
                    .FirstOrDefaultAsync(e => e.ID == approverEmpId.Value);
                if (approverEmp != null)
                {
                    var full = FormatName(approverEmp);
                    if (!string.IsNullOrWhiteSpace(full))
                        approverName = full;
                }
            }

            var nowUtc = DateTime.UtcNow;
            entity.Status = normalizedStatus;
            entity.ApproverID = approverEmpId;
            entity.ApproverUserId = approverUserId;
            entity.ApproverName = approverName;
            entity.ApprovalDate = nowUtc;
            entity.ManagerRemarks = string.IsNullOrWhiteSpace(dto.ManagerRemarks) ? null : dto.ManagerRemarks.Trim();
            entity.UpdatedDate = nowUtc;

            AttendanceModel? updatedAtt = null;
            if (normalizedStatus == "Approved")
            {
                updatedAtt = await _context.Tbl_Attendance
                    .FirstOrDefaultAsync(a => !a.IsDeleted &&
                                              a.EmployeeID == entity.EmployeeID &&
                                              a.Date == entity.AttendanceDate);

                var targetStatus = string.Equals(entity.RequestType, "Half Day", StringComparison.OrdinalIgnoreCase)
                    ? AttendanceStatus.HalfDay
                    : AttendanceStatus.Present;

                var noteText = $"Regularized ({entity.RequestType}): {entity.Reason}";

                if (updatedAtt == null)
                {
                    updatedAtt = new AttendanceModel
                    {
                        EmployeeID = entity.EmployeeID,
                        Date = entity.AttendanceDate,
                        InTime = entity.RequestedInTime,
                        OutTime = entity.RequestedOutTime,
                        InDeviceID = entity.RequestedInTime.HasValue ? "REGULARIZATION" : null,
                        OutDeviceID = entity.RequestedOutTime.HasValue ? "REGULARIZATION" : null,
                        Status = targetStatus,
                        Notes = noteText,
                        IsDeleted = false
                    };
                    _context.Tbl_Attendance.Add(updatedAtt);
                }
                else
                {
                    if (entity.RequestedInTime.HasValue)
                    {
                        updatedAtt.InTime = entity.RequestedInTime;
                        updatedAtt.InDeviceID = "REGULARIZATION";
                    }
                    if (entity.RequestedOutTime.HasValue)
                    {
                        updatedAtt.OutTime = entity.RequestedOutTime;
                        updatedAtt.OutDeviceID = "REGULARIZATION";
                    }
                    updatedAtt.Status = targetStatus;
                    updatedAtt.Notes = noteText;
                }
            }

            await _context.SaveChangesAsync();

            await TryNotifyEmployeeAsync(entity, normalizedStatus);

            return MapToDto(entity, entity.Employee, updatedAtt);
        }

        private IQueryable<RegularizationModel> BuildScopedQuery(ClaimsPrincipal user, int? month, int? year)
        {
            var query = _context.Tbl_AttendanceRegularizations
                .AsNoTracking()
                .Include(r => r.Employee)
                    .ThenInclude(e => e!.Department)
                .Where(r => !r.IsDeleted);

            var isAdmin = user.IsInRole("Admin") || user.IsInRole("Administrator") || user.IsInRole("SuperAdmin");
            if (!isAdmin && user.IsInRole("HR") &&
                int.TryParse(user.FindFirstValue("DepartmentID") ?? user.FindFirstValue("DepartmentId"), out var deptId) &&
                deptId > 0)
            {
                query = query.Where(r => r.Employee != null && r.Employee.DepartmentID == deptId);
            }

            if (month.HasValue && month.Value >= 1 && month.Value <= 12 && year.HasValue && year.Value >= 2000)
            {
                query = query.Where(r => r.AttendanceDate.Month == month.Value && r.AttendanceDate.Year == year.Value);
            }

            return query;
        }

        private async Task TryNotifyEmployeeAsync(RegularizationModel entity, string status)
        {
            if (_notificationService == null)
                return;

            try
            {
                var msg = $"Your Attendance Regularization request #{entity.Id} for {entity.AttendanceDate:dd MMM yyyy} has been {status}.";
                await _notificationService.CreateNotificationAsync(entity.EmployeeID, msg, "AttendanceRegularization", entity.Id);
                if (_userConnectionService != null && _hubContext != null)
                {
                    var connId = _userConnectionService.GetUserConnection(entity.EmployeeID);
                    if (!string.IsNullOrEmpty(connId))
                    {
                        await _hubContext.Clients.Client(connId).SendAsync("ReceiveNotification", msg);
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send attendance regularization notification for ID {Id}.", entity.Id);
            }
        }

        private static string FormatName(EmployeeModel? emp)
        {
            if (emp == null) return string.Empty;
            return string.Join(" ", new[] { emp.FirstName, emp.MiddleName, emp.LastName }
                .Where(p => !string.IsNullOrWhiteSpace(p) && p != "null"));
        }

        private static AttendanceRegularizationViewDto MapToDto(
            RegularizationModel r,
            EmployeeModel? emp,
            AttendanceModel? att)
        {
            return new AttendanceRegularizationViewDto
            {
                Id = r.Id,
                EmployeeID = r.EmployeeID,
                EmployeeName = FormatName(emp),
                EmployeeCode = emp?.EmployeeCode ?? string.Empty,
                DepartmentName = emp?.Department?.DepartmentName ?? "-",
                AttendanceDate = r.AttendanceDate,
                RequestType = r.RequestType,
                RequestedInTime = r.RequestedInTime,
                RequestedOutTime = r.RequestedOutTime,
                ExistingInTime = att?.InTime?.ToString("hh:mm tt"),
                ExistingOutTime = att?.OutTime?.ToString("hh:mm tt"),
                ExistingStatus = att?.Status.ToString(),
                Reason = r.Reason,
                AppliedDate = r.AppliedDate,
                Status = r.Status,
                ApproverID = r.ApproverID,
                ApproverName = r.ApproverName,
                ApprovalDate = r.ApprovalDate,
                ManagerRemarks = r.ManagerRemarks
            };
        }
    }
}

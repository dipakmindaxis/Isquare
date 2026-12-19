
using Microsoft.EntityFrameworkCore;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using PayrollManagementAPI.DTO.LeaveDetails;

namespace PayrollManagementAPI.Services.LeaveDetails
{
    public class LeaveRequestService : ILeaveRequestService
    {
        private readonly ApplicationDBContext _context;

        public LeaveRequestService(ApplicationDBContext context)
        {
            _context = context;
        }

        // ==========================================
        // EMPLOYEE: APPLY FOR LEAVE
        // ==========================================
        public async Task<(bool Success, string Message)> ApplyLeaveAsync(
            int employeeId,
            LeaveRequestCreateDto dto)
        {
            if (dto == null)
                return (false, "Invalid leave request details.");

            if (employeeId <= 0)
                return (false, "Invalid employee information.");

            if (dto.LeaveTypeID <= 0)
                return (false, "Please select a valid leave type.");

            if (string.IsNullOrWhiteSpace(dto.Reason))
                return (false, "Please enter a reason for your leave.");

            if (dto.FromDate == default || dto.ToDate == default)
                return (false, "Please select valid leave dates.");

            if (dto.FromDate.Date > dto.ToDate.Date)
                return (false, "From date cannot be greater than To date.");

            int financialYear = GetFinancialYear(dto.FromDate);

            if (financialYear != GetFinancialYear(dto.ToDate))
                return (false, "Leave dates cannot cross financial years.");

            if (dto.IsHalfDay &&
                dto.FromDate.Date != dto.ToDate.Date)
                return (false, "Half-day leave must be for a single day.");

            if (dto.IsHalfDay &&
                dto.HalfDayPeriod != "First Half" &&
                dto.HalfDayPeriod != "Second Half")
                return (false, "Please select First Half or Second Half.");

            var employee = await _context.Tbl_Employee
                .FirstOrDefaultAsync(e =>
                    e.ID == employeeId &&
                    e.IsActive &&
                    !e.IsDeleted);

            if (employee == null)
                return (false, "Employee not found or inactive.");

            var leaveType = await _context.Tb_LeaveTypes
                .FirstOrDefaultAsync(l =>
                    l.ID == dto.LeaveTypeID &&
                    !l.IsDeleted);

            if (leaveType == null)
                return (false, "Selected leave type does not exist or is inactive.");

            decimal days = dto.IsHalfDay
                ? 0.5m
                : (dto.ToDate.Date - dto.FromDate.Date).Days + 1;

            bool hasOverlap = await _context.Tbl_LeaveRequests
                .AnyAsync(r =>
                    r.EmployeeID == employeeId &&
                    !r.IsDeleted &&
                    (r.Status == "Pending" ||
                     r.Status == "Approved") &&
                    dto.FromDate.Date <= r.ToDate &&
                    dto.ToDate.Date >= r.FromDate);

            if (hasOverlap)
                return (false, "You already have a pending or approved leave request for the selected dates.");

            var allocation = await _context.Tb_AssignLeaveTypes
                .FirstOrDefaultAsync(a =>
                    a.EmployeeID == employeeId &&
                    a.LeaveTypeID == dto.LeaveTypeID &&
                    a.FinancialYear == financialYear &&
                    !a.IsDeleted);

            if (allocation == null)
            {
                return (false,
                    $"No leave allocation found for {leaveType.LeaveTypeName} in financial year {financialYear}-{financialYear + 1}. Please contact HR.");
            }

            var (yearStart, yearEnd) =
                GetFinancialYearRange(financialYear);

            var pendingDays = await _context.Tbl_LeaveRequests
                .Where(r =>
                    r.EmployeeID == employeeId &&
                    r.LeaveTypeID == dto.LeaveTypeID &&
                    !r.IsDeleted &&
                    r.Status == "Pending" &&
                    r.FromDate >= yearStart &&
                    r.FromDate < yearEnd)
                .SumAsync(r => (decimal?)r.Days) ?? 0m;

            decimal availableDays =
                allocation.AllocatedDays -
                allocation.AvailedDays -
                pendingDays;

            if (availableDays <= 0)
            {
                return (false,
                    $"No leave balance available for {leaveType.LeaveTypeName}.");
            }

            if (days > availableDays)
            {
                return (false,
                    $"Insufficient leave balance. Required: {days} day(s), Available: {availableDays} day(s).");
            }

            var request = new LeaveRequest
            {
                EmployeeID = employeeId,
                LeaveTypeID = dto.LeaveTypeID,
                FromDate = dto.FromDate.Date,
                ToDate = dto.ToDate.Date,
                Days = days,
                IsHalfDay = dto.IsHalfDay,
                HalfDayPeriod = dto.IsHalfDay
                    ? dto.HalfDayPeriod
                    : null,
                Reason = dto.Reason.Trim(),
                Status = "Pending",
                AppliedDate = DateTime.UtcNow,
                IsDeleted = false
            };

            _context.Tbl_LeaveRequests.Add(request);

            await _context.SaveChangesAsync();

            return (true, "Leave application submitted successfully.");
        }

        // ==========================================
        // EMPLOYEE: MY LEAVE REQUESTS
        // ==========================================
        public async Task<IEnumerable<LeaveRequestViewDto>>
            GetMyLeaveRequestsAsync(int employeeId)
        {
            var requests = await _context.Tbl_LeaveRequests
                .Include(r => r.Employee)
                .Include(r => r.LeaveType)
                .Where(r =>
                    r.EmployeeID == employeeId &&
                    !r.IsDeleted)
                .OrderByDescending(r => r.AppliedDate)
                .ToListAsync();

            return await MapRequestsAsync(requests);
        }

        // ==========================================
        // EMPLOYEE: MY LEAVE BALANCES
        // ==========================================
        public async Task<IEnumerable<LeaveBalanceDto>>
            GetMyLeaveBalancesAsync(
                int employeeId,
                int financialYear)
        {
            var allocations = await _context.Tb_AssignLeaveTypes
                .Include(a => a.LeaveType)
                .Where(a =>
                    a.EmployeeID == employeeId &&
                    a.FinancialYear == financialYear &&
                    !a.IsDeleted &&
                    a.LeaveType != null &&
                    !a.LeaveType.IsDeleted)
                .ToListAsync();

            var (yearStart, yearEnd) =
                GetFinancialYearRange(financialYear);

            var pendingBalances = await _context.Tbl_LeaveRequests
                .Where(r =>
                    r.EmployeeID == employeeId &&
                    !r.IsDeleted &&
                    r.Status == "Pending" &&
                    r.FromDate >= yearStart &&
                    r.FromDate < yearEnd)
                .GroupBy(r => r.LeaveTypeID)
                .Select(g => new
                {
                    LeaveTypeID = g.Key,
                    PendingDays = g.Sum(r => r.Days)
                })
                .ToDictionaryAsync(
                    x => x.LeaveTypeID,
                    x => x.PendingDays);

            return allocations.Select(a =>
            {
                pendingBalances.TryGetValue(
                    a.LeaveTypeID,
                    out decimal pendingDays);

                return new LeaveBalanceDto
                {
                    LeaveTypeName = a.LeaveType.LeaveTypeName,
                    AllocatedDays = a.AllocatedDays,
                    AvailedDays = a.AvailedDays,
                    BalanceDays =
                        a.AllocatedDays -
                        a.AvailedDays -
                        pendingDays
                };
            }).ToList();
        }

        // ==========================================
        // EMPLOYEE: DASHBOARD SUMMARY
        // ==========================================
        public async Task<LeaveDashboardSummaryDto>
            GetMyLeaveDashboardSummaryAsync(int employeeId)
        {
            var today = DateTime.Today;

            var yearStart = new DateTime(today.Year, 1, 1);
            var yearEnd = yearStart.AddYears(1);

            var requests = _context.Tbl_LeaveRequests
                .Where(r =>
                    r.EmployeeID == employeeId &&
                    !r.IsDeleted);

            int pendingRequests = await requests
                .CountAsync(r => r.Status == "Pending");

            int rejectedRequests = await requests
                .CountAsync(r => r.Status == "Rejected");

            decimal approvedDays = await requests
                .Where(r =>
                    r.Status == "Approved" &&
                    r.FromDate >= yearStart &&
                    r.FromDate < yearEnd)
                .SumAsync(r => (decimal?)r.Days) ?? 0m;

            decimal totalLeaveDays = await requests
                .Where(r =>
                    (r.Status == "Approved" ||
                     r.Status == "Pending") &&
                    r.FromDate >= yearStart &&
                    r.FromDate < yearEnd)
                .SumAsync(r => (decimal?)r.Days) ?? 0m;

            return new LeaveDashboardSummaryDto
            {
                PendingRequests = pendingRequests,
                ApprovedDays = approvedDays,
                RejectedRequests = rejectedRequests,
                TotalLeaveDaysThisYear = totalLeaveDays
            };
        }

        // ==========================================
        // MANAGER: TEAM PENDING REQUESTS
        // ==========================================
        public async Task<IEnumerable<LeaveRequestViewDto>>
            GetTeamPendingRequestsAsync(int managerId)
        {
            var requests = await _context.Tbl_LeaveRequests
                .Include(r => r.Employee)
                .Include(r => r.LeaveType)
                .Where(r =>
                    !r.IsDeleted &&
                    r.Status == "Pending" &&
                    r.Employee != null &&
                    r.Employee.ReportingTo == managerId)
                .OrderBy(r => r.AppliedDate)
                .ToListAsync();

            return await MapRequestsAsync(requests);
        }

        // ==========================================
        // MANAGER: TEAM LEAVE HISTORY
        // ==========================================
        public async Task<IEnumerable<LeaveRequestViewDto>>
            GetTeamLeaveHistoryAsync(int managerId)
        {
            var requests = await _context.Tbl_LeaveRequests
                .Include(r => r.Employee)
                .Include(r => r.LeaveType)
                .Where(r =>
                    !r.IsDeleted &&
                    r.Employee != null &&
                    r.Employee.ReportingTo == managerId)
                .OrderByDescending(r => r.AppliedDate)
                .ToListAsync();

            return await MapRequestsAsync(requests);
        }

        // ==========================================
        // MANAGER: APPROVE LEAVE
        // ==========================================
        public async Task<bool> ApproveLeaveAsync(
            int requestId,
            int managerId)
        {
            using var transaction =
                await _context.Database.BeginTransactionAsync();

            var request = await _context.Tbl_LeaveRequests
                .Include(r => r.Employee)
                .FirstOrDefaultAsync(r =>
                    r.Id == requestId &&
                    !r.IsDeleted &&
                    r.Status == "Pending");

            if (request == null ||
                request.Employee == null ||
                request.Employee.ReportingTo != managerId)
            {
                return false;
            }

            int financialYear = GetFinancialYear(request.FromDate);

            var allocation = await _context.Tb_AssignLeaveTypes
                .FirstOrDefaultAsync(a =>
                    a.EmployeeID == request.EmployeeID &&
                    a.LeaveTypeID == request.LeaveTypeID &&
                    a.FinancialYear == financialYear &&
                    !a.IsDeleted);

            if (allocation == null ||
                allocation.AvailedDays + request.Days >
                allocation.AllocatedDays)
            {
                return false;
            }

            allocation.AvailedDays += request.Days;

            request.Status = "Approved";
            request.ApprovedBy = managerId;
            request.ApprovedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return true;
        }

        // ==========================================
        // MANAGER: REJECT LEAVE
        // ==========================================
        public async Task<bool> RejectLeaveAsync(
            int requestId,
            int managerId)
        {
            var request = await _context.Tbl_LeaveRequests
                .Include(r => r.Employee)
                .FirstOrDefaultAsync(r =>
                    r.Id == requestId &&
                    !r.IsDeleted &&
                    r.Status == "Pending");

            if (request == null ||
                request.Employee == null ||
                request.Employee.ReportingTo != managerId)
            {
                return false;
            }

            request.Status = "Rejected";
            request.ApprovedBy = managerId;
            request.ApprovedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return true;
        }

        // ==========================================
        // ADMIN / HR: ALL EMPLOYEE PENDING REQUESTS
        // ==========================================
        public async Task<IEnumerable<LeaveRequestViewDto>>
            GetAllPendingRequestsAsync()
        {
            var requests = await _context.Tbl_LeaveRequests
                .Include(r => r.Employee)
                .Include(r => r.LeaveType)
                .Where(r =>
                    !r.IsDeleted &&
                    r.Status == "Pending")
                .OrderBy(r => r.AppliedDate)
                .ToListAsync();

            return await MapRequestsAsync(requests);
        }

        // ==========================================
        // ADMIN / HR: ALL EMPLOYEE LEAVE HISTORY
        // Excludes Pending requests.
        // ==========================================
        public async Task<IEnumerable<LeaveRequestViewDto>>
            GetAllLeaveHistoryAsync()
        {
            var requests = await _context.Tbl_LeaveRequests
                .Include(r => r.Employee)
                .Include(r => r.LeaveType)
                .Where(r =>
                    !r.IsDeleted &&
                    r.Status != "Pending")
                .OrderByDescending(r => r.AppliedDate)
                .ToListAsync();

            return await MapRequestsAsync(requests);
        }

        // ==========================================
        // ADMIN / HR: APPROVE ANY EMPLOYEE REQUEST
        // No ReportingTo restriction.
        // ==========================================
        public async Task<bool> ApproveLeaveForAdminAsync(
            int requestId,
            int approverId)
        {
            using var transaction =
                await _context.Database.BeginTransactionAsync();

            var request = await _context.Tbl_LeaveRequests
                .FirstOrDefaultAsync(r =>
                    r.Id == requestId &&
                    !r.IsDeleted &&
                    r.Status == "Pending");

            if (request == null)
                return false;

            int financialYear = GetFinancialYear(request.FromDate);

            var allocation = await _context.Tb_AssignLeaveTypes
                .FirstOrDefaultAsync(a =>
                    a.EmployeeID == request.EmployeeID &&
                    a.LeaveTypeID == request.LeaveTypeID &&
                    a.FinancialYear == financialYear &&
                    !a.IsDeleted);

            if (allocation == null ||
                allocation.AvailedDays + request.Days >
                allocation.AllocatedDays)
            {
                return false;
            }

            allocation.AvailedDays += request.Days;

            request.Status = "Approved";
            request.ApprovedBy = approverId;
            request.ApprovedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return true;
        }

        // ==========================================
        // ADMIN / HR: REJECT ANY EMPLOYEE REQUEST
        // No ReportingTo restriction.
        // ==========================================
        public async Task<bool> RejectLeaveForAdminAsync(
            int requestId,
            int approverId)
        {
            var request = await _context.Tbl_LeaveRequests
                .FirstOrDefaultAsync(r =>
                    r.Id == requestId &&
                    !r.IsDeleted &&
                    r.Status == "Pending");

            if (request == null)
                return false;

            request.Status = "Rejected";
            request.ApprovedBy = approverId;
            request.ApprovedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return true;
        }

        // ==========================================
        // MAP REQUESTS TO VIEW DTO
        // ==========================================
        private async Task<IEnumerable<LeaveRequestViewDto>>
            MapRequestsAsync(List<LeaveRequest> requests)
        {
            var approverIds = requests
                .Where(r => r.ApprovedBy.HasValue)
                .Select(r => r.ApprovedBy!.Value)
                .Distinct()
                .ToList();

            var approvers = await _context.Tbl_Employee
                .Where(e => approverIds.Contains(e.ID))
                .ToDictionaryAsync(
                    e => e.ID,
                    e => (e.FirstName + " " + e.LastName).Trim());

            return requests.Select(r => new LeaveRequestViewDto
            {
                Id = r.Id,
                EmployeeId = r.EmployeeID,

                EmployeeName = r.Employee == null
                    ? string.Empty
                    : (r.Employee.FirstName + " " +
                       r.Employee.LastName).Trim(),

                LeaveTypeName = r.LeaveType == null
                    ? string.Empty
                    : r.LeaveType.LeaveTypeName,

                FromDate = r.FromDate.ToString("dd-MM-yyyy"),
                ToDate = r.ToDate.ToString("dd-MM-yyyy"),

                Days = r.Days,
                IsHalfDay = r.IsHalfDay,
                HalfDayPeriod = r.HalfDayPeriod,

                Reason = r.Reason,
                Status = r.Status,
                AppliedDate = r.AppliedDate,

                ApprovedBy = r.ApprovedBy.HasValue &&
                             approvers.TryGetValue(
                                 r.ApprovedBy.Value,
                                 out var approverName)
                    ? approverName
                    : null
            }).ToList();
        }

        // ==========================================
        // FINANCIAL YEAR: APRIL TO MARCH
        // ==========================================
        private static int GetFinancialYear(DateTime date)
        {
            return date.Month >= 4
                ? date.Year
                : date.Year - 1;
        }

        private static (DateTime Start, DateTime End)
            GetFinancialYearRange(int financialYear)
        {
            return (
                new DateTime(financialYear, 4, 1),
                new DateTime(financialYear + 1, 4, 1)
            );
        }
    }
}

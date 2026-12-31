
using System.Data;
using Microsoft.EntityFrameworkCore;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using PayrollManagementAPI.DTO.LeaveDetails;
using PayrollManagementAPI.Services.LeaveCreditLedger;

namespace PayrollManagementAPI.Services.LeaveDetails
{
    public class LeaveRequestService : ILeaveRequestService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILeaveCreditLedgerService _ledgerService;

        public LeaveRequestService(
            ApplicationDBContext context,
            ILeaveCreditLedgerService ledgerService)
        {
            _context = context;
            _ledgerService = ledgerService;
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

            bool isCompOff = _ledgerService.IsCompOffLeaveType(leaveType.LeaveTypeName);
            decimal availableDays;

            if (isCompOff)
            {
                var compOffAvailable = await _ledgerService.GetAvailableCompOffDaysAsync(
                    employeeId,
                    dto.LeaveTypeID,
                    dto.FromDate.Date);

                availableDays = compOffAvailable - pendingDays;
            }
            else
            {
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

                availableDays =
                    allocation.AllocatedDays -
                    allocation.AvailedDays -
                    pendingDays;
            }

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

            var balances = new List<LeaveBalanceDto>();
            var includedLeaveTypeIds = new HashSet<int>();

            foreach (var a in allocations)
            {
                pendingBalances.TryGetValue(a.LeaveTypeID, out decimal pendingDays);
                bool isCompOff = _ledgerService.IsCompOffLeaveType(a.LeaveType.LeaveTypeName);
                includedLeaveTypeIds.Add(a.LeaveTypeID);

                if (isCompOff)
                {
                    var credited = await _ledgerService.GetTotalCreditedDaysAsync(employeeId, a.LeaveTypeID);
                    var used = await _ledgerService.GetTotalUsedDaysAsync(employeeId, a.LeaveTypeID);

                    balances.Add(new LeaveBalanceDto
                    {
                        LeaveTypeID = a.LeaveTypeID,
                        LeaveTypeName = a.LeaveType.LeaveTypeName,
                        AllocatedDays = credited,
                        AvailedDays = used,
                        PendingDays = pendingDays,
                        BalanceDays = Math.Max(0m, credited - used),
                        IsCompOff = true
                    });
                }
                else
                {
                    // Pending/Rejected requests must NOT reduce displayed BalanceDays
                    balances.Add(new LeaveBalanceDto
                    {
                        LeaveTypeID = a.LeaveTypeID,
                        LeaveTypeName = a.LeaveType.LeaveTypeName,
                        AllocatedDays = a.AllocatedDays,
                        AvailedDays = a.AvailedDays,
                        PendingDays = pendingDays,
                        BalanceDays = Math.Max(0m, a.AllocatedDays - a.AvailedDays),
                        IsCompOff = false
                    });
                }
            }

            // Include active Comp-Off leave types even when no AssignLeaveType exists
            var allActiveLeaveTypes = await _context.Tb_LeaveTypes
                .AsNoTracking()
                .Where(lt => !lt.IsDeleted)
                .OrderBy(lt => lt.LeaveTypeName)
                .ToListAsync();

            foreach (var lt in allActiveLeaveTypes)
            {
                if (includedLeaveTypeIds.Contains(lt.ID))
                    continue;

                if (!_ledgerService.IsCompOffLeaveType(lt.LeaveTypeName))
                    continue;

                var credited = await _ledgerService.GetTotalCreditedDaysAsync(employeeId, lt.ID);
                var used = await _ledgerService.GetTotalUsedDaysAsync(employeeId, lt.ID);
                pendingBalances.TryGetValue(lt.ID, out decimal pendingDays);

                balances.Add(new LeaveBalanceDto
                {
                    LeaveTypeID = lt.ID,
                    LeaveTypeName = lt.LeaveTypeName,
                    AllocatedDays = credited,
                    AvailedDays = used,
                    PendingDays = pendingDays,
                    BalanceDays = Math.Max(0m, credited - used),
                    IsCompOff = true
                });
            }

            return balances;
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
        // CHECK ATTENDANCE / OUTDOOR DUTY CONFLICT
        // ==========================================
        public async Task<LeaveConflictDto> CheckAttendanceConflictAsync(int requestId)
        {
            var request = await _context.Tbl_LeaveRequests
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.Id == requestId && !r.IsDeleted);

            if (request == null || request.IsHalfDay)
            {
                return new LeaveConflictDto
                {
                    HasConflict = false,
                    RequiresConflictConfirmation = false,
                    ConflictingDates = new List<string>(),
                    Message = string.Empty
                };
            }

            var fromDate = request.FromDate.Date;
            var toDate = request.ToDate.Date;

            var approvedOds = await _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .Where(od =>
                    od.EmployeeID == request.EmployeeID &&
                    !od.IsDeleted &&
                    od.Status == "Approved" &&
                    od.FromDate <= toDate &&
                    od.ToDate >= fromDate)
                .ToListAsync();

            var conflictingDates = new SortedSet<DateTime>();
            foreach (var od in approvedOds)
            {
                var overlapStart = od.FromDate.Date > fromDate ? od.FromDate.Date : fromDate;
                var overlapEnd = od.ToDate.Date < toDate ? od.ToDate.Date : toDate;
                for (var d = overlapStart; d <= overlapEnd; d = d.AddDays(1))
                {
                    conflictingDates.Add(d);
                }
            }

            var conflictingAttendances = await _context.Tbl_Attendance
                .AsNoTracking()
                .Where(a =>
                    a.EmployeeID == request.EmployeeID &&
                    !a.IsDeleted &&
                    a.Date >= fromDate &&
                    a.Date <= toDate &&
                    (a.Status == AttendanceStatus.Present ||
                     a.Status == AttendanceStatus.OutdoorDuty ||
                     a.Status == AttendanceStatus.HalfDay ||
                     a.InTime != null ||
                     a.OutTime != null))
                .Select(a => a.Date)
                .ToListAsync();

            foreach (var d in conflictingAttendances)
            {
                conflictingDates.Add(d.Date);
            }

            if (!conflictingDates.Any())
            {
                return new LeaveConflictDto
                {
                    HasConflict = false,
                    RequiresConflictConfirmation = false,
                    ConflictingDates = new List<string>(),
                    Message = string.Empty
                };
            }

            var formatted = conflictingDates.Select(d => d.ToString("dd-MM-yyyy")).ToList();
            return new LeaveConflictDto
            {
                HasConflict = true,
                RequiresConflictConfirmation = true,
                ConflictingDates = formatted,
                Message = $"Existing Attendance / Approved Outdoor Duty conflict on: {string.Join(", ", formatted)}. Confirm to approve this leave anyway."
            };
        }

        // ==========================================
        // MANAGER: APPROVE LEAVE
        // ==========================================
        public async Task<LeaveActionResultDto> ApproveLeaveAsync(
            int requestId,
            int managerId,
            bool confirmConflict = false)
        {
            await using var transaction =
                await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            try
            {
                var request = await _context.Tbl_LeaveRequests
                    .Include(r => r.Employee)
                    .Include(r => r.LeaveType)
                    .FirstOrDefaultAsync(r =>
                        r.Id == requestId &&
                        !r.IsDeleted &&
                        r.Status == "Pending");

                if (request == null ||
                    request.Employee == null ||
                    request.Employee.ReportingTo != managerId)
                {
                    await transaction.RollbackAsync();
                    return new LeaveActionResultDto
                    {
                        Success = false,
                        StatusCode = 400,
                        Message = "Unable to approve leave. The request may not be pending or may not belong to your team."
                    };
                }

                var result = await ApproveCoreAsync(request, managerId, confirmConflict);
                if (!result.Success)
                {
                    await transaction.RollbackAsync();
                    return result;
                }

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
                return result;
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        // ==========================================
        // MANAGER: REJECT LEAVE
        // ==========================================
        public async Task<LeaveActionResultDto> RejectLeaveAsync(
            int requestId,
            int managerId)
        {
            await using var transaction =
                await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            try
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
                    await transaction.RollbackAsync();
                    return new LeaveActionResultDto
                    {
                        Success = false,
                        StatusCode = 400,
                        Message = "Unable to reject leave. The request may not be pending or may not belong to your team."
                    };
                }

                request.Status = "Rejected";
                request.ApprovedBy = managerId;
                request.ApprovedDate = DateTime.UtcNow;

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return new LeaveActionResultDto
                {
                    Success = true,
                    StatusCode = 200,
                    Message = "Leave request rejected successfully."
                };
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        // ==========================================
        // EMPLOYEE: CANCEL OWN LEAVE
        // ==========================================
        public async Task<LeaveActionResultDto> CancelLeaveAsync(
            int requestId,
            int employeeId)
        {
            await using var transaction =
                await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            try
            {
                var request = await _context.Tbl_LeaveRequests
                    .Include(r => r.LeaveType)
                    .FirstOrDefaultAsync(r =>
                        r.Id == requestId &&
                        r.EmployeeID == employeeId &&
                        !r.IsDeleted &&
                        (r.Status == "Pending" || r.Status == "Approved"));

                if (request == null)
                {
                    await transaction.RollbackAsync();
                    return new LeaveActionResultDto
                    {
                        Success = false,
                        StatusCode = 400,
                        Message = "Unable to cancel leave. Only your pending or approved requests can be cancelled."
                    };
                }

                if (request.Status == "Approved")
                {
                    await RestoreLeaveBalanceAsync(request, employeeId);
                }

                request.Status = "Cancelled";
                request.ApprovedBy = employeeId;
                request.ApprovedDate = DateTime.UtcNow;

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return new LeaveActionResultDto
                {
                    Success = true,
                    StatusCode = 200,
                    Message = "Leave request cancelled successfully."
                };
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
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
        public async Task<LeaveActionResultDto> ApproveLeaveForAdminAsync(
            int requestId,
            int approverId,
            bool confirmConflict = false)
        {
            await using var transaction =
                await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            try
            {
                var request = await _context.Tbl_LeaveRequests
                    .Include(r => r.LeaveType)
                    .FirstOrDefaultAsync(r =>
                        r.Id == requestId &&
                        !r.IsDeleted &&
                        r.Status == "Pending");

                if (request == null)
                {
                    await transaction.RollbackAsync();
                    return new LeaveActionResultDto
                    {
                        Success = false,
                        StatusCode = 400,
                        Message = "Unable to approve leave. The request may not be pending."
                    };
                }

                var result = await ApproveCoreAsync(request, approverId, confirmConflict);
                if (!result.Success)
                {
                    await transaction.RollbackAsync();
                    return result;
                }

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
                return result;
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        // ==========================================
        // ADMIN / HR: REJECT ANY EMPLOYEE REQUEST
        // No ReportingTo restriction.
        // ==========================================
        public async Task<LeaveActionResultDto> RejectLeaveForAdminAsync(
            int requestId,
            int approverId,
            bool allowApproved = false)
        {
            await using var transaction =
                await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            try
            {
                var request = await _context.Tbl_LeaveRequests
                    .Include(r => r.LeaveType)
                    .FirstOrDefaultAsync(r =>
                        r.Id == requestId &&
                        !r.IsDeleted &&
                        (r.Status == "Pending" || (allowApproved && r.Status == "Approved")));

                if (request == null)
                {
                    await transaction.RollbackAsync();
                    return new LeaveActionResultDto
                    {
                        Success = false,
                        StatusCode = 400,
                        Message = allowApproved
                            ? "Unable to reject leave. Request not found or already rejected/cancelled."
                            : "Unable to reject leave. The request may not be pending."
                    };
                }

                if (request.Status == "Approved")
                {
                    await RestoreLeaveBalanceAsync(request, approverId);
                }

                request.Status = "Rejected";
                request.ApprovedBy = approverId;
                request.ApprovedDate = DateTime.UtcNow;

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return new LeaveActionResultDto
                {
                    Success = true,
                    StatusCode = 200,
                    Message = "Leave request rejected successfully."
                };
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        // ==========================================
        // ADMIN / HR: CANCEL ANY EMPLOYEE REQUEST
        // ==========================================
        public async Task<LeaveActionResultDto> CancelLeaveForAdminAsync(
            int requestId,
            int approverId)
        {
            await using var transaction =
                await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            try
            {
                var request = await _context.Tbl_LeaveRequests
                    .Include(r => r.LeaveType)
                    .FirstOrDefaultAsync(r =>
                        r.Id == requestId &&
                        !r.IsDeleted &&
                        (r.Status == "Pending" || r.Status == "Approved"));

                if (request == null)
                {
                    await transaction.RollbackAsync();
                    return new LeaveActionResultDto
                    {
                        Success = false,
                        StatusCode = 400,
                        Message = "Unable to cancel leave. Only pending or approved requests can be cancelled."
                    };
                }

                if (request.Status == "Approved")
                {
                    await RestoreLeaveBalanceAsync(request, approverId);
                }

                request.Status = "Cancelled";
                request.ApprovedBy = approverId;
                request.ApprovedDate = DateTime.UtcNow;

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return new LeaveActionResultDto
                {
                    Success = true,
                    StatusCode = 200,
                    Message = "Leave request cancelled successfully."
                };
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        // ==========================================
        // SHARED APPROVAL & RESTORE HELPERS
        // ==========================================
        private async Task<LeaveActionResultDto> ApproveCoreAsync(
            LeaveRequest request,
            int approverId,
            bool confirmConflict)
        {
            var conflict = await CheckAttendanceConflictAsync(request.Id);
            if (conflict.HasConflict && !confirmConflict)
            {
                return new LeaveActionResultDto
                {
                    Success = false,
                    StatusCode = 409,
                    Message = conflict.Message,
                    RequiresConflictConfirmation = true,
                    ConflictingDates = conflict.ConflictingDates
                };
            }

            bool isCompOff = _ledgerService.IsCompOffLeaveType(request.LeaveType?.LeaveTypeName);
            if (isCompOff)
            {
                var debitResult = await _ledgerService.DeductCompOffFifoAsync(
                    request.EmployeeID,
                    request.LeaveTypeID,
                    request.Id,
                    request.Days,
                    approverId,
                    request.FromDate.Date);

                if (!debitResult.Success)
                {
                    return new LeaveActionResultDto
                    {
                        Success = false,
                        StatusCode = 400,
                        Message = debitResult.Message
                    };
                }
            }
            else
            {
                int financialYear = GetFinancialYear(request.FromDate);

                var allocation = await _context.Tb_AssignLeaveTypes
                    .FirstOrDefaultAsync(a =>
                        a.EmployeeID == request.EmployeeID &&
                        a.LeaveTypeID == request.LeaveTypeID &&
                        a.FinancialYear == financialYear &&
                        !a.IsDeleted);

                if (allocation == null ||
                    allocation.AvailedDays + request.Days > allocation.AllocatedDays)
                {
                    return new LeaveActionResultDto
                    {
                        Success = false,
                        StatusCode = 400,
                        Message = "Unable to approve leave. It exceeds the employee's available leave balance."
                    };
                }

                allocation.AvailedDays += request.Days;
            }

            request.Status = "Approved";
            request.ApprovedBy = approverId;
            request.ApprovedDate = DateTime.UtcNow;

            return new LeaveActionResultDto
            {
                Success = true,
                StatusCode = 200,
                Message = "Leave request approved successfully."
            };
        }

        private async Task RestoreLeaveBalanceAsync(
            LeaveRequest request,
            int actorId)
        {
            var autoOnLeaveRows = await _context.Tbl_Attendance
                .Where(a =>
                    a.EmployeeID == request.EmployeeID &&
                    !a.IsDeleted &&
                    a.Status == AttendanceStatus.OnLeave &&
                    a.InTime == null &&
                    a.OutTime == null &&
                    a.Date >= request.FromDate.Date &&
                    a.Date <= request.ToDate.Date &&
                    a.Notes != null &&
                    a.Notes.StartsWith("Auto-allocated On-Leave"))
                .ToListAsync();

            foreach (var row in autoOnLeaveRows)
            {
                row.IsDeleted = true;
            }

            bool isCompOff = _ledgerService.IsCompOffLeaveType(request.LeaveType?.LeaveTypeName);
            if (isCompOff)
            {
                await _ledgerService.ReverseCompOffForRequestAsync(request.Id, actorId);
                return;
            }

            int financialYear = GetFinancialYear(request.FromDate);
            var allocation = await _context.Tb_AssignLeaveTypes
                .FirstOrDefaultAsync(a =>
                    a.EmployeeID == request.EmployeeID &&
                    a.LeaveTypeID == request.LeaveTypeID &&
                    a.FinancialYear == financialYear &&
                    !a.IsDeleted);

            if (allocation != null)
            {
                allocation.AvailedDays = Math.Max(0m, allocation.AvailedDays - request.Days);
            }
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

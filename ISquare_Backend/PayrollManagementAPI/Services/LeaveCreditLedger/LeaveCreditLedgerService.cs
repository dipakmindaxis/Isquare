using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using CompanyPlatform.Core.Data;
using LeaveCreditLedgerEntity = CompanyPlatform.Core.Models.HRMS.LeaveCreditLedger;
using PayrollManagementAPI.DTO.LeaveCreditLedger;

namespace PayrollManagementAPI.Services.LeaveCreditLedger
{
    public class LeaveCreditLedgerService : ILeaveCreditLedgerService
    {
        private readonly ApplicationDBContext _context;

        public LeaveCreditLedgerService(ApplicationDBContext context)
        {
            _context = context;
        }

        public static bool IsCompOffName(string? leaveTypeName)
        {
            if (string.IsNullOrWhiteSpace(leaveTypeName))
                return false;

            var normalized = Regex.Replace(
                leaveTypeName.ToLowerInvariant(),
                "[^a-z0-9]",
                string.Empty);

            return normalized.Contains("compoff")
                || normalized.Contains("compensatory")
                || normalized.Contains("coff");
        }

        public bool IsCompOffLeaveType(string? leaveTypeName)
            => IsCompOffName(leaveTypeName);

        public async Task<IEnumerable<LeaveCreditLedgerViewDto>> GetEmployeeLedgerAsync(
            int employeeId,
            int leaveTypeId)
        {
            return await _context.Tbl_LeaveCreditLedger
                .AsNoTracking()
                .Include(x => x.Employee)
                .Include(x => x.LeaveType)
                .Where(x => x.EmployeeID == employeeId && x.LeaveTypeID == leaveTypeId)
                .OrderByDescending(x => x.TransactionDate)
                .ThenByDescending(x => x.Id)
                .Select(x => new LeaveCreditLedgerViewDto
                {
                    Id = x.Id,
                    EmployeeID = x.EmployeeID,
                    EmployeeName = x.Employee == null
                        ? string.Empty
                        : (x.Employee.FirstName + " " + x.Employee.LastName).Trim(),
                    LeaveTypeID = x.LeaveTypeID,
                    LeaveTypeName = x.LeaveType == null ? string.Empty : x.LeaveType.LeaveTypeName,
                    LeaveRequestID = x.LeaveRequestID,
                    AttendanceID = x.AttendanceID,
                    TransactionType = x.TransactionType,
                    Days = x.Days,
                    Description = x.Description,
                    TransactionDate = x.TransactionDate,
                    ExpiryDate = x.ExpiryDate,
                    CreatedBy = x.CreatedBy
                })
                .ToListAsync();
        }

        public async Task<IEnumerable<LeaveCreditLedgerViewDto>> GetAllLedgerAsync()
        {
            return await _context.Tbl_LeaveCreditLedger
                .AsNoTracking()
                .Include(x => x.Employee)
                .Include(x => x.LeaveType)
                .OrderByDescending(x => x.TransactionDate)
                .ThenByDescending(x => x.Id)
                .Select(x => new LeaveCreditLedgerViewDto
                {
                    Id = x.Id,
                    EmployeeID = x.EmployeeID,
                    EmployeeName = x.Employee == null
                        ? string.Empty
                        : (x.Employee.FirstName + " " + x.Employee.LastName).Trim(),
                    LeaveTypeID = x.LeaveTypeID,
                    LeaveTypeName = x.LeaveType == null ? string.Empty : x.LeaveType.LeaveTypeName,
                    LeaveRequestID = x.LeaveRequestID,
                    AttendanceID = x.AttendanceID,
                    TransactionType = x.TransactionType,
                    Days = x.Days,
                    Description = x.Description,
                    TransactionDate = x.TransactionDate,
                    ExpiryDate = x.ExpiryDate,
                    CreatedBy = x.CreatedBy
                })
                .ToListAsync();
        }

        public async Task<decimal> GetTotalCreditedDaysAsync(
            int employeeId,
            int leaveTypeId,
            DateTime? asOfDate = null)
        {
            var today = (asOfDate ?? DateTime.UtcNow).Date;

            return await _context.Tbl_LeaveCreditLedger
                .Where(x =>
                    x.EmployeeID == employeeId &&
                    x.LeaveTypeID == leaveTypeId &&
                    x.TransactionType == "CREDIT" &&
                    (!x.ExpiryDate.HasValue || x.ExpiryDate.Value.Date >= today))
                .SumAsync(x => (decimal?)x.Days) ?? 0m;
        }

        public async Task<decimal> GetTotalUsedDaysAsync(
            int employeeId,
            int leaveTypeId,
            DateTime? asOfDate = null)
        {
            var today = (asOfDate ?? DateTime.UtcNow).Date;

            var debits = await _context.Tbl_LeaveCreditLedger
                .Where(x =>
                    x.EmployeeID == employeeId &&
                    x.LeaveTypeID == leaveTypeId &&
                    x.TransactionType == "DEBIT" &&
                    (!x.ExpiryDate.HasValue || x.ExpiryDate.Value.Date >= today))
                .SumAsync(x => (decimal?)x.Days) ?? 0m;

            var reversals = await _context.Tbl_LeaveCreditLedger
                .Where(x =>
                    x.EmployeeID == employeeId &&
                    x.LeaveTypeID == leaveTypeId &&
                    x.TransactionType == "REVERSAL" &&
                    (!x.ExpiryDate.HasValue || x.ExpiryDate.Value.Date >= today))
                .SumAsync(x => (decimal?)x.Days) ?? 0m;

            return Math.Max(0m, debits - reversals);
        }

        public async Task<decimal> GetAvailableCompOffDaysAsync(
            int employeeId,
            int leaveTypeId,
            DateTime? asOfDate = null)
        {
            var credited = await GetTotalCreditedDaysAsync(employeeId, leaveTypeId, asOfDate);
            var used = await GetTotalUsedDaysAsync(employeeId, leaveTypeId, asOfDate);
            return Math.Max(0m, credited - used);
        }

        public async Task<(bool Success, string Message)> CreditCompOffAsync(
            LeaveCreditCreateDto dto,
            int? createdBy)
        {
            if (dto == null || dto.EmployeeID <= 0 || dto.LeaveTypeID <= 0)
                return (false, "Invalid Comp-Off credit request.");

            if (dto.Days < 0.5m || dto.Days > 365m)
                return (false, "Credit days must be between 0.5 and 365.");

            var employee = await _context.Tbl_Employee
                .FirstOrDefaultAsync(e => e.ID == dto.EmployeeID && e.IsActive && !e.IsDeleted);

            if (employee == null)
                return (false, "Employee not found or inactive.");

            var leaveType = await _context.Tb_LeaveTypes
                .FirstOrDefaultAsync(l => l.ID == dto.LeaveTypeID && !l.IsDeleted);

            if (leaveType == null)
                return (false, "Leave type not found.");

            if (!IsCompOffName(leaveType.LeaveTypeName))
                return (false, "Credits can only be added for Comp-Off leave types.");

            var workingDate = dto.WorkingDate.Date;
            var expiryDate = (dto.ExpiryDate ?? workingDate.AddMonths(3)).Date;

            if (expiryDate < DateTime.UtcNow.Date)
                return (false, "Cannot credit an already expired Comp-Off date.");

            if (dto.AttendanceID.HasValue && dto.AttendanceID.Value > 0)
            {
                var attendance = await _context.Tbl_Attendance
                    .AsNoTracking()
                    .FirstOrDefaultAsync(a => a.Id == dto.AttendanceID.Value && !a.IsDeleted);

                if (attendance == null)
                    return (false, "Referenced attendance record not found or deleted.");

                if (attendance.Status != CompanyPlatform.Core.Models.HRMS.AttendanceStatus.Present &&
                    attendance.Status != CompanyPlatform.Core.Models.HRMS.AttendanceStatus.OutdoorDuty)
                {
                    return (false, "Comp-Off can only be credited for Present or OutdoorDuty attendance.");
                }

                if (!attendance.InTime.HasValue || !attendance.OutTime.HasValue || attendance.OutTime.Value <= attendance.InTime.Value)
                    return (false, "Attendance must have valid InTime < OutTime to credit Comp-Off.");

                bool duplicateAttendance = await _context.Tbl_LeaveCreditLedger.AnyAsync(x =>
                    x.TransactionType == "CREDIT" &&
                    x.AttendanceID == dto.AttendanceID.Value);

                if (duplicateAttendance)
                    return (false, "Comp-Off credit already exists for this attendance record.");
            }

            bool duplicateDate = await _context.Tbl_LeaveCreditLedger.AnyAsync(x =>
                x.TransactionType == "CREDIT" &&
                x.EmployeeID == dto.EmployeeID &&
                x.LeaveTypeID == dto.LeaveTypeID &&
                x.TransactionDate.Date == workingDate);

            if (duplicateDate)
                return (false, $"Comp-Off credit already exists for {workingDate:dd-MM-yyyy}.");

            var description = string.IsNullOrWhiteSpace(dto.Description)
                ? $"Comp-Off credit for working on {workingDate:dd-MM-yyyy}"
                : dto.Description.Trim();

            var entry = new LeaveCreditLedgerEntity
            {
                EmployeeID = dto.EmployeeID,
                LeaveTypeID = dto.LeaveTypeID,
                AttendanceID = dto.AttendanceID,
                TransactionType = "CREDIT",
                Days = dto.Days,
                Description = description,
                TransactionDate = workingDate,
                ExpiryDate = expiryDate,
                CreatedBy = createdBy
            };

            _context.Tbl_LeaveCreditLedger.Add(entry);
            await _context.SaveChangesAsync();

            return (true, "Comp-Off credit added successfully.");
        }

        public async Task<(bool Success, string Message)> DeductCompOffFifoAsync(
            int employeeId,
            int leaveTypeId,
            int leaveRequestId,
            decimal daysToDeduct,
            int? createdBy,
            DateTime? asOfDate = null)
        {
            if (daysToDeduct <= 0)
                return (false, "Deduction days must be greater than zero.");

            var today = (asOfDate ?? DateTime.UtcNow).Date;

            var existingDebits = await _context.Tbl_LeaveCreditLedger
                .Where(x => x.LeaveRequestID == leaveRequestId && x.TransactionType == "DEBIT")
                .SumAsync(x => (decimal?)x.Days) ?? 0m;

            var existingReversals = await _context.Tbl_LeaveCreditLedger
                .Where(x => x.LeaveRequestID == leaveRequestId && x.TransactionType == "REVERSAL")
                .SumAsync(x => (decimal?)x.Days) ?? 0m;

            if (existingDebits > existingReversals)
                return (false, "This leave request already has an unreversed Comp-Off debit.");

            var entries = await _context.Tbl_LeaveCreditLedger
                .Where(x =>
                    x.EmployeeID == employeeId &&
                    x.LeaveTypeID == leaveTypeId &&
                    (!x.ExpiryDate.HasValue || x.ExpiryDate.Value.Date >= today))
                .OrderBy(x => x.ExpiryDate ?? DateTime.MaxValue)
                .ThenBy(x => x.TransactionDate)
                .ThenBy(x => x.Id)
                .ToListAsync();

            // Build FIFO buckets keyed by ExpiryDate
            var buckets = entries
                .Where(x => x.TransactionType == "CREDIT")
                .GroupBy(x => x.ExpiryDate?.Date)
                .Select(g => new
                {
                    ExpiryDate = g.Key,
                    MinCreditDate = g.Min(x => x.TransactionDate),
                    Credited = g.Sum(x => x.Days)
                })
                .OrderBy(b => b.ExpiryDate ?? DateTime.MaxValue)
                .ThenBy(b => b.MinCreditDate)
                .ToList();

            var usedByExpiry = entries
                .Where(x => x.TransactionType == "DEBIT" || x.TransactionType == "REVERSAL")
                .GroupBy(x => x.ExpiryDate?.Date)
                .ToDictionary(
                    g => g.Key ?? DateTime.MaxValue.Date,
                    g => g.Where(x => x.TransactionType == "DEBIT").Sum(x => x.Days)
                       - g.Where(x => x.TransactionType == "REVERSAL").Sum(x => x.Days));

            var plannedDebits = new List<(DateTime? ExpiryDate, decimal Days)>();
            decimal remaining = daysToDeduct;

            foreach (var bucket in buckets)
            {
                if (remaining <= 0)
                    break;

                var key = bucket.ExpiryDate ?? DateTime.MaxValue.Date;
                usedByExpiry.TryGetValue(key, out var netUsed);
                decimal availableInBucket = Math.Max(0m, bucket.Credited - Math.Max(0m, netUsed));

                if (availableInBucket <= 0)
                    continue;

                decimal take = Math.Min(availableInBucket, remaining);
                plannedDebits.Add((bucket.ExpiryDate, take));
                remaining -= take;
            }

            if (remaining > 0)
                return (false, "Insufficient active non-expired Comp-Off balance.");

            var now = DateTime.UtcNow;
            foreach (var debit in plannedDebits)
            {
                _context.Tbl_LeaveCreditLedger.Add(new LeaveCreditLedgerEntity
                {
                    EmployeeID = employeeId,
                    LeaveTypeID = leaveTypeId,
                    LeaveRequestID = leaveRequestId,
                    TransactionType = "DEBIT",
                    Days = debit.Days,
                    Description = $"Comp-Off used for Leave Request #{leaveRequestId}",
                    TransactionDate = now,
                    ExpiryDate = debit.ExpiryDate,
                    CreatedBy = createdBy
                });
            }

            return (true, "Comp-Off balance deducted successfully.");
        }

        public async Task ReverseCompOffForRequestAsync(
            int leaveRequestId,
            int? createdBy)
        {
            var entries = await _context.Tbl_LeaveCreditLedger
                .Where(x =>
                    x.LeaveRequestID == leaveRequestId &&
                    (x.TransactionType == "DEBIT" || x.TransactionType == "REVERSAL"))
                .ToListAsync();

            if (!entries.Any())
                return;

            var byExpiry = entries.GroupBy(x => x.ExpiryDate?.Date);
            var first = entries.First();
            var now = DateTime.UtcNow;

            foreach (var group in byExpiry)
            {
                var netDebited =
                    group.Where(x => x.TransactionType == "DEBIT").Sum(x => x.Days) -
                    group.Where(x => x.TransactionType == "REVERSAL").Sum(x => x.Days);

                if (netDebited <= 0)
                    continue;

                _context.Tbl_LeaveCreditLedger.Add(new LeaveCreditLedgerEntity
                {
                    EmployeeID = first.EmployeeID,
                    LeaveTypeID = first.LeaveTypeID,
                    LeaveRequestID = leaveRequestId,
                    TransactionType = "REVERSAL",
                    Days = netDebited,
                    Description = $"Comp-Off reversal for Leave Request #{leaveRequestId}",
                    TransactionDate = now,
                    ExpiryDate = group.Key,
                    CreatedBy = createdBy
                });
            }
        }
    }
}

using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.Attendance;
using PayrollManagementAPI.Services.LeaveCreditLedger;
using System.Security.Claims;
using AttendanceModel = CompanyPlatform.Core.Models.HRMS.Attendance;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using HolidayModel = CompanyPlatform.Core.Models.HRMS.Holiday;
using LeaveCreditLedgerEntity = CompanyPlatform.Core.Models.HRMS.LeaveCreditLedger;
using WeekOffModel = CompanyPlatform.Core.Models.HRMS.WeekOff;

namespace PayrollManagementAPI.Services.Attendance
{
    public class AttendanceService : IAttendanceService
    {
        private static readonly TimeSpan LateTime = new(9, 15, 0);
        private static readonly TimeSpan HalfDayCutoff = new(14, 0, 0);
        private static readonly TimeSpan StandardShiftStart = new(9, 0, 0);
        private static readonly TimeSpan StandardShiftHours = TimeSpan.FromHours(9);

        private readonly ApplicationDBContext _context;
        private readonly IAttendanceLocationLogService _locationLogService;
        private readonly ILogger<AttendanceService> _logger;

        public AttendanceService(
            ApplicationDBContext context,
            IAttendanceLocationLogService locationLogService,
            ILogger<AttendanceService> logger)
        {
            _context = context;
            _locationLogService = locationLogService;
            _logger = logger;
        }

        public async Task<IEnumerable<AttendanceRecordDto>> GetAttendanceByDateAsync(DateTime date, ClaimsPrincipal user)
        {
            var day = date.Date;
            var empQuery = _context.Tbl_Employee
                .AsNoTracking()
                .Include(e => e.Department)
                .Include(e => e.WorkLocation)
                .Where(e => !e.IsDeleted && e.IsActive);

            var isAdmin = user.IsInRole("Admin") || user.IsInRole("Administrator") || user.IsInRole("SuperAdmin");
            var isHr = user.IsInRole("HR");

            if (!isAdmin)
            {
                if (isHr && int.TryParse(user.FindFirstValue("DepartmentID") ?? user.FindFirstValue("DepartmentId"), out var deptId) && deptId > 0)
                {
                    empQuery = empQuery.Where(e => e.DepartmentID == deptId);
                }
                else if (!isHr && int.TryParse(user.FindFirstValue("EmployeeId"), out var selfEmpId) && selfEmpId > 0)
                {
                    empQuery = empQuery.Where(e => e.ID == selfEmpId);
                }
            }

            var employees = await empQuery
                .OrderBy(e => e.FirstName)
                .ThenBy(e => e.LastName)
                .ToListAsync();

            var empIds = employees.Select(e => e.ID).ToList();

            var attendanceMap = await _context.Tbl_Attendance
                .AsNoTracking()
                .Where(a => !a.IsDeleted && a.Date == day && empIds.Contains(a.EmployeeID))
                .ToDictionaryAsync(a => a.EmployeeID);

            var holiday = await _context.Tbl_Holidays
                .AsNoTracking()
                .FirstOrDefaultAsync(h => !h.IsDeleted && h.Date == day);

            var weekOffRules = await _context.WeekOffs
                .AsNoTracking()
                .Include(w => w.WeekOffDays)
                .Include(w => w.WeekOffEmployees.Where(we => !we.IsDeleted && we.IsActive))
                .Where(w => !w.IsDeleted && w.IsActive)
                .ToListAsync();

            var approvedLeaves = await _context.Tbl_LeaveRequests
                .AsNoTracking()
                .Include(l => l.LeaveType)
                .Where(l => !l.IsDeleted &&
                            empIds.Contains(l.EmployeeID) &&
                            l.Status == "Approved" &&
                            l.FromDate.Date <= day &&
                            l.ToDate.Date >= day)
                .ToListAsync();

            var leaveMap = approvedLeaves
                .GroupBy(l => l.EmployeeID)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.Id).First());

            var outdoorDutyEmpIds = await _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .Where(o => !o.IsDeleted &&
                            empIds.Contains(o.EmployeeID) &&
                            o.Status == "Approved" &&
                            o.FromDate.Date <= day &&
                            o.ToDate.Date >= day)
                .Select(o => o.EmployeeID)
                .Distinct()
                .ToListAsync();
            var outdoorSet = outdoorDutyEmpIds.ToHashSet();

            var result = new List<AttendanceRecordDto>(employees.Count);
            foreach (var emp in employees)
            {
                attendanceMap.TryGetValue(emp.ID, out var att);
                leaveMap.TryGetValue(emp.ID, out var leave);
                var isWeekOff = IsEmployeeWeekOff(emp, day, weekOffRules);
                var hasOutdoor = outdoorSet.Contains(emp.ID);

                result.Add(BuildRecordDto(emp, att, holiday, isWeekOff, leave, hasOutdoor));
            }

            return result;
        }

        public async Task<AttendanceRecordDto?> GetAttendanceByEmployeeAndDateAsync(int employeeId, DateTime date)
        {
            var day = date.Date;
            var emp = await _context.Tbl_Employee
                .AsNoTracking()
                .Include(e => e.Department)
                .Include(e => e.WorkLocation)
                .FirstOrDefaultAsync(e => e.ID == employeeId && !e.IsDeleted);

            if (emp == null)
                return null;

            var att = await _context.Tbl_Attendance
                .AsNoTracking()
                .FirstOrDefaultAsync(a => !a.IsDeleted && a.EmployeeID == employeeId && a.Date == day);

            var holiday = await _context.Tbl_Holidays
                .AsNoTracking()
                .FirstOrDefaultAsync(h => !h.IsDeleted && h.Date == day);

            var weekOffRules = await _context.WeekOffs
                .AsNoTracking()
                .Include(w => w.WeekOffDays)
                .Include(w => w.WeekOffEmployees.Where(we => !we.IsDeleted && we.IsActive))
                .Where(w => !w.IsDeleted && w.IsActive)
                .ToListAsync();

            var leave = await _context.Tbl_LeaveRequests
                .AsNoTracking()
                .Include(l => l.LeaveType)
                .Where(l => !l.IsDeleted &&
                            l.EmployeeID == employeeId &&
                            l.Status == "Approved" &&
                            l.FromDate.Date <= day &&
                            l.ToDate.Date >= day)
                .OrderByDescending(l => l.Id)
                .FirstOrDefaultAsync();

            var hasOutdoor = await _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .AnyAsync(o => !o.IsDeleted &&
                               o.EmployeeID == employeeId &&
                               o.Status == "Approved" &&
                               o.FromDate.Date <= day &&
                               o.ToDate.Date >= day);

            var isWeekOff = IsEmployeeWeekOff(emp, day, weekOffRules);
            return BuildRecordDto(emp, att, holiday, isWeekOff, leave, hasOutdoor);
        }

        public async Task<AttendanceRecordDto> AddManualAttendanceAsync(CreateAttendanceDto dto)
        {
            var day = dto.Date.Date;
            var emp = await _context.Tbl_Employee
                .AsNoTracking()
                .Include(e => e.Department)
                .Include(e => e.WorkLocation)
                .FirstOrDefaultAsync(e => e.ID == dto.EmployeeId && !e.IsDeleted && e.IsActive);

            if (emp == null)
                throw new KeyNotFoundException($"Active employee with ID {dto.EmployeeId} not found.");

            var approvedLeave = await _context.Tbl_LeaveRequests
                .AsNoTracking()
                .Include(l => l.LeaveType)
                .Where(l => !l.IsDeleted &&
                            l.EmployeeID == dto.EmployeeId &&
                            (l.Status == "Approved" || l.Status == "Accepted") &&
                            l.FromDate.Date <= day &&
                            l.ToDate.Date >= day)
                .OrderByDescending(l => l.Id)
                .FirstOrDefaultAsync();

            if (approvedLeave != null && !approvedLeave.IsHalfDay && dto.Status != AttendanceStatus.OnLeave)
            {
                throw new InvalidOperationException("Cannot overwrite an approved full-day leave with a non-leave status.");
            }

            var existing = await _context.Tbl_Attendance
                .FirstOrDefaultAsync(a => !a.IsDeleted && a.EmployeeID == dto.EmployeeId && a.Date == day);

            if (existing != null)
            {
                if (existing.Status == AttendanceStatus.OnLeave && dto.Status != AttendanceStatus.OnLeave)
                {
                    throw new InvalidOperationException("Cannot overwrite an existing OnLeave record with a non-leave status.");
                }

                var isPunchOutCompletion = existing.InTime.HasValue && !existing.OutTime.HasValue && dto.OutTime.HasValue && existing.Status == dto.Status;
                var isAutoLeaveAllocation = approvedLeave != null && dto.Status == AttendanceStatus.OnLeave;
                if (!dto.AllowOverwrite && !isPunchOutCompletion && !isAutoLeaveAllocation)
                {
                    throw new InvalidOperationException("An attendance record already exists for this date. Confirm overwrite to update.");
                }
            }

            if (approvedLeave != null && approvedLeave.IsHalfDay && !dto.AllowOverwrite && existing == null && dto.Status != AttendanceStatus.OnLeave)
            {
                throw new InvalidOperationException("An approved half-day leave exists for this date. Confirm overwrite to proceed.");
            }

            var finalStatus = dto.Status;
            var isGps = string.Equals(dto.InDeviceID, "GPS", StringComparison.OrdinalIgnoreCase);

            if (!isGps && finalStatus == AttendanceStatus.Present && dto.InTime.HasValue)
            {
                var inTod = dto.InTime.Value.TimeOfDay;
                if (inTod >= HalfDayCutoff)
                {
                    finalStatus = AttendanceStatus.HalfDay;
                }
                else if (inTod >= LateTime)
                {
                    var monthStart = new DateTime(day.Year, day.Month, 1);
                    var monthEnd = monthStart.AddMonths(1).AddDays(-1);
                    var previousLateCount = await _context.Tbl_Attendance
                        .AsNoTracking()
                        .CountAsync(a => !a.IsDeleted &&
                                         a.EmployeeID == dto.EmployeeId &&
                                         a.Date >= monthStart &&
                                         a.Date <= monthEnd &&
                                         a.Date != day &&
                                         a.InTime != null &&
                                         a.InTime.Value.TimeOfDay >= LateTime &&
                                         a.InTime.Value.TimeOfDay < HalfDayCutoff &&
                                         (a.InDeviceID == null || a.InDeviceID.ToUpper() != "GPS"));

                    if ((previousLateCount + 1) % 3 == 0)
                    {
                        finalStatus = AttendanceStatus.HalfDay;
                    }
                }
            }

            if (dto.InTime.HasValue && dto.OutTime.HasValue && dto.OutTime.Value <= dto.InTime.Value)
            {
                throw new ArgumentException("Out Time must be later than In Time.");
            }

            if (existing == null)
            {
                var softDeleted = await _context.Tbl_Attendance
                    .FirstOrDefaultAsync(a => a.IsDeleted && a.EmployeeID == dto.EmployeeId && a.Date == day);

                if (softDeleted != null)
                {
                    existing = softDeleted;
                    existing.IsDeleted = false;
                    existing.InTime = dto.InTime ?? existing.InTime;
                    existing.OutTime = dto.OutTime ?? existing.OutTime;
                    if (!string.IsNullOrWhiteSpace(dto.InDeviceID)) existing.InDeviceID = dto.InDeviceID.Trim();
                    else if (string.IsNullOrWhiteSpace(existing.InDeviceID)) existing.InDeviceID = "MANUAL";
                    if (!string.IsNullOrWhiteSpace(dto.OutDeviceID)) existing.OutDeviceID = dto.OutDeviceID.Trim();
                    existing.Status = finalStatus;
                    existing.Notes = string.IsNullOrWhiteSpace(dto.Notes) ? existing.Notes : dto.Notes.Trim();
                }
                else
                {
                    existing = new AttendanceModel
                    {
                        EmployeeID = dto.EmployeeId,
                        Date = day,
                        InTime = dto.InTime,
                        OutTime = dto.OutTime,
                        InDeviceID = string.IsNullOrWhiteSpace(dto.InDeviceID) ? "MANUAL" : dto.InDeviceID.Trim(),
                        OutDeviceID = string.IsNullOrWhiteSpace(dto.OutDeviceID) ? null : dto.OutDeviceID.Trim(),
                        Status = finalStatus,
                        Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim(),
                        IsDeleted = false
                    };
                    _context.Tbl_Attendance.Add(existing);
                }
            }
            else
            {
                existing.InTime = dto.InTime ?? existing.InTime;
                existing.OutTime = dto.OutTime ?? existing.OutTime;
                if (!string.IsNullOrWhiteSpace(dto.InDeviceID)) existing.InDeviceID = dto.InDeviceID.Trim();
                if (!string.IsNullOrWhiteSpace(dto.OutDeviceID)) existing.OutDeviceID = dto.OutDeviceID.Trim();
                existing.Status = finalStatus;
                existing.Notes = string.IsNullOrWhiteSpace(dto.Notes) ? existing.Notes : dto.Notes.Trim();
            }

            await _context.SaveChangesAsync();

            var holiday = await _context.Tbl_Holidays
                .AsNoTracking()
                .FirstOrDefaultAsync(h => !h.IsDeleted && h.Date == day);

            var weekOffRules = await _context.WeekOffs
                .AsNoTracking()
                .Include(w => w.WeekOffDays)
                .Include(w => w.WeekOffEmployees.Where(we => !we.IsDeleted && we.IsActive))
                .Where(w => !w.IsDeleted && w.IsActive)
                .ToListAsync();

            var isWeekOff = IsEmployeeWeekOff(emp, day, weekOffRules);
            await ProcessAttendanceForLeaveCreditsAsync(existing, emp, holiday, isWeekOff);

            return BuildRecordDto(emp, existing, holiday, isWeekOff, approvedLeave, false);
        }

        public async Task<AttendanceRecordDto> ProcessBiometricPunchAsync(BiometricPunchDto dto)
        {
            var rawCode = (dto.EmployeeCode ?? string.Empty).Trim();
            var strippedCode = rawCode.TrimStart('0');

            var employees = await _context.Tbl_Employee
                .AsNoTracking()
                .Include(e => e.Department)
                .Include(e => e.WorkLocation)
                .Where(e => !e.IsDeleted && e.IsActive)
                .ToListAsync();

            var emp = employees.FirstOrDefault(e =>
                string.Equals(e.EmployeeCode.Trim(), rawCode, StringComparison.OrdinalIgnoreCase) ||
                (!string.IsNullOrEmpty(strippedCode) &&
                 string.Equals(e.EmployeeCode.Trim().TrimStart('0'), strippedCode, StringComparison.OrdinalIgnoreCase)));

            if (emp == null)
                throw new KeyNotFoundException($"Active employee with code '{dto.EmployeeCode}' not found.");

            var day = dto.PunchTime.Date;
            var existing = await _context.Tbl_Attendance
                .FirstOrDefaultAsync(a => !a.IsDeleted && a.EmployeeID == emp.ID && a.Date == day);

            var device = string.IsNullOrWhiteSpace(dto.DeviceId) ? "BIOMETRIC" : dto.DeviceId.Trim();
            if (existing == null)
            {
                var softDeleted = await _context.Tbl_Attendance
                    .FirstOrDefaultAsync(a => a.IsDeleted && a.EmployeeID == emp.ID && a.Date == day);

                if (softDeleted != null)
                {
                    existing = softDeleted;
                    existing.IsDeleted = false;
                    existing.InTime ??= dto.PunchTime;
                    if (string.IsNullOrWhiteSpace(existing.InDeviceID)) existing.InDeviceID = device;
                    existing.Status = AttendanceStatus.Present;
                }
                else
                {
                    existing = new AttendanceModel
                    {
                        EmployeeID = emp.ID,
                        Date = day,
                        InTime = dto.PunchTime,
                        InDeviceID = device,
                        Status = AttendanceStatus.Present,
                        IsDeleted = false
                    };
                    _context.Tbl_Attendance.Add(existing);
                }
            }
            else if (!existing.InTime.HasValue)
            {
                existing.InTime = dto.PunchTime;
                existing.InDeviceID = device;
            }
            else
            {
                existing.OutTime = dto.PunchTime;
                existing.OutDeviceID = device;
                var punchNote = $"Biometric Out ({device}) at {dto.PunchTime:HH:mm}";
                existing.Notes = string.IsNullOrWhiteSpace(existing.Notes)
                    ? punchNote
                    : $"{existing.Notes} | {punchNote}";
            }

            await _context.SaveChangesAsync();
            await ProcessAttendanceForLeaveCreditsAsync(existing, emp);
            return (await GetAttendanceByEmployeeAndDateAsync(emp.ID, day))!;
        }

        public async Task<int> ProcessBulkAttendanceAsync(BulkAttendanceDto dto)
        {
            if (dto.ToDate.Date < dto.FromDate.Date)
                throw new ArgumentException("To Date cannot be earlier than From Date.");

            var emp = await _context.Tbl_Employee
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.ID == dto.EmployeeId && !e.IsDeleted && e.IsActive);

            var upserted = new List<AttendanceModel>();
            var count = 0;
            for (var d = dto.FromDate.Date; d <= dto.ToDate.Date; d = d.AddDays(1))
            {
                var inDt = dto.InTime.HasValue ? d.Add(dto.InTime.Value.TimeOfDay) : (DateTime?)null;
                var outDt = dto.OutTime.HasValue ? d.Add(dto.OutTime.Value.TimeOfDay) : (DateTime?)null;

                if (inDt.HasValue && outDt.HasValue && outDt.Value <= inDt.Value)
                    throw new ArgumentException("Out Time must be later than In Time.");

                var existing = await _context.Tbl_Attendance
                    .FirstOrDefaultAsync(a => !a.IsDeleted && a.EmployeeID == dto.EmployeeId && a.Date == d);

                if (existing == null)
                {
                    var softDeleted = await _context.Tbl_Attendance
                        .FirstOrDefaultAsync(a => a.IsDeleted && a.EmployeeID == dto.EmployeeId && a.Date == d);

                    if (softDeleted != null)
                    {
                        existing = softDeleted;
                        existing.IsDeleted = false;
                        existing.InTime = inDt ?? existing.InTime;
                        existing.OutTime = outDt ?? existing.OutTime;
                        if (string.IsNullOrWhiteSpace(existing.InDeviceID)) existing.InDeviceID = "BULK";
                        if (outDt.HasValue) existing.OutDeviceID = "BULK";
                        existing.Status = AttendanceStatus.Present;
                        existing.Notes = string.IsNullOrWhiteSpace(dto.Notes) ? existing.Notes : dto.Notes.Trim();
                    }
                    else
                    {
                        existing = new AttendanceModel
                        {
                            EmployeeID = dto.EmployeeId,
                            Date = d,
                            InTime = inDt,
                            OutTime = outDt,
                            InDeviceID = "BULK",
                            OutDeviceID = outDt.HasValue ? "BULK" : null,
                            Status = AttendanceStatus.Present,
                            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim(),
                            IsDeleted = false
                        };
                        _context.Tbl_Attendance.Add(existing);
                    }
                }
                else
                {
                    existing.InTime = inDt ?? existing.InTime;
                    existing.OutTime = outDt ?? existing.OutTime;
                    existing.Notes = string.IsNullOrWhiteSpace(dto.Notes) ? existing.Notes : dto.Notes.Trim();
                }
                upserted.Add(existing);
                count++;
            }

            await _context.SaveChangesAsync();

            if (emp != null)
            {
                foreach (var rec in upserted)
                {
                    await ProcessAttendanceForLeaveCreditsAsync(rec, emp);
                }
            }

            return count;
        }

        public async Task<int> AddEmployeeAttendanceAsync(EmployeeAttendanceEntryDto dto)
        {
            if (dto.EndDate.Date < dto.StartDate.Date)
                throw new ArgumentException("End Date cannot be earlier than Start Date.");

            if (dto.OutTime.TimeOfDay <= dto.InTime.TimeOfDay)
                throw new ArgumentException("Out Time must be later than In Time.");

            return await ProcessBulkAttendanceAsync(new BulkAttendanceDto
            {
                EmployeeId = dto.EmployeeId,
                FromDate = dto.StartDate,
                ToDate = dto.EndDate,
                InTime = dto.InTime,
                OutTime = dto.OutTime,
                Notes = dto.Notes
            });
        }

        public async Task<AttendanceRecordDto> ProcessLocationPunchAsync(AttendanceLocationPunchDto dto)
        {
            var punchTypeNormalized = (dto.PunchType ?? string.Empty).Trim();
            if (!string.Equals(punchTypeNormalized, "CheckIn", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(punchTypeNormalized, "CheckOut", StringComparison.OrdinalIgnoreCase))
            {
                throw new ArgumentException("PunchType must be 'CheckIn' or 'CheckOut'.");
            }

            if (dto.Latitude < -90m || dto.Latitude > 90m)
                throw new ArgumentException("Latitude must be between -90 and 90.");

            if (dto.Longitude < -180m || dto.Longitude > 180m)
                throw new ArgumentException("Longitude must be between -180 and 180.");

            var istZone = TimeZoneInfo.FindSystemTimeZoneById("India Standard Time");
            var istNow = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, istZone);
            var punchTime = istNow;
            var day = punchTime.Date;
            var isCheckOut = string.Equals(punchTypeNormalized, "CheckOut", StringComparison.OrdinalIgnoreCase);

            var emp = await _context.Tbl_Employee
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.ID == dto.EmployeeID && !e.IsDeleted && e.IsActive);

            if (emp == null)
                throw new KeyNotFoundException($"Active employee with ID {dto.EmployeeID} not found.");

            var existing = await _context.Tbl_Attendance
                .FirstOrDefaultAsync(a => !a.IsDeleted && a.EmployeeID == dto.EmployeeID && a.Date == day);

            if (!isCheckOut)
            {
                if (existing != null && existing.InTime.HasValue)
                    throw new ArgumentException("Duplicate Check-In is not allowed for today.");
            }
            else
            {
                if (existing == null || !existing.InTime.HasValue)
                    throw new ArgumentException("Cannot Check-Out without a Check-In for today.");

                if (existing.OutTime.HasValue)
                    throw new ArgumentException("Duplicate Check-Out is not allowed for today.");

                if (punchTime <= existing.InTime.Value)
                    throw new ArgumentException("Check-Out time must be later than Check-In time.");
            }

            if (existing == null)
            {
                var softDeleted = await _context.Tbl_Attendance
                    .FirstOrDefaultAsync(a => a.IsDeleted && a.EmployeeID == dto.EmployeeID && a.Date == day);

                if (softDeleted != null)
                {
                    existing = softDeleted;
                    existing.IsDeleted = false;
                    existing.InTime = punchTime;
                    existing.InDeviceID = "GPS";
                    existing.Status = AttendanceStatus.Present;
                    existing.Notes = "GPS Punch";
                }
                else
                {
                    existing = new AttendanceModel
                    {
                        EmployeeID = dto.EmployeeID,
                        Date = day,
                        InTime = punchTime,
                        OutTime = null,
                        InDeviceID = "GPS",
                        OutDeviceID = null,
                        Status = AttendanceStatus.Present,
                        Notes = "GPS Punch",
                        IsDeleted = false
                    };
                    _context.Tbl_Attendance.Add(existing);
                }
            }
            else
            {
                if (isCheckOut)
                {
                    existing.OutTime = punchTime;
                    existing.OutDeviceID = "GPS";
                }
                else
                {
                    existing.InTime = punchTime;
                    existing.InDeviceID = "GPS";
                }
            }

            await _context.SaveChangesAsync();

            await _locationLogService.SaveLogAsync(new CreateAttendanceLocationLogDto
            {
                AttendanceID = existing.Id,
                EmployeeID = dto.EmployeeID,
                PunchType = isCheckOut ? "CheckOut" : "CheckIn",
                Latitude = dto.Latitude,
                Longitude = dto.Longitude,
                Address = dto.Address,
                Accuracy = dto.Accuracy,
                PunchDateTime = punchTime,
                Source = string.IsNullOrWhiteSpace(dto.Source) ? "GPS" : dto.Source.Trim()
            });

            await ProcessAttendanceForLeaveCreditsAsync(existing, emp);

            return (await GetAttendanceByEmployeeAndDateAsync(dto.EmployeeID, day))!;
        }

        public async Task<int> MarkAbsenteesAsync(DateTime? targetDate = null)
        {
            var day = (targetDate ?? DateTime.Today).Date;

            var isHoliday = await _context.Tbl_Holidays
                .AsNoTracking()
                .AnyAsync(h => !h.IsDeleted && h.Date == day);

            if (isHoliday)
                return 0;

            var employees = await _context.Tbl_Employee
                .AsNoTracking()
                .Where(e => !e.IsDeleted && e.IsActive)
                .ToListAsync();

            var weekOffRules = await _context.WeekOffs
                .AsNoTracking()
                .Include(w => w.WeekOffDays)
                .Include(w => w.WeekOffEmployees.Where(we => !we.IsDeleted && we.IsActive))
                .Where(w => !w.IsDeleted && w.IsActive)
                .ToListAsync();

            var existingIds = (await _context.Tbl_Attendance
                .AsNoTracking()
                .Where(a => !a.IsDeleted && a.Date == day)
                .Select(a => a.EmployeeID)
                .ToListAsync()).ToHashSet();

            var leaveIds = (await _context.Tbl_LeaveRequests
                .AsNoTracking()
                .Where(l => !l.IsDeleted && l.Status == "Approved" && l.FromDate.Date <= day && l.ToDate.Date >= day)
                .Select(l => l.EmployeeID)
                .ToListAsync()).ToHashSet();

            var odIds = (await _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .Where(o => !o.IsDeleted && o.Status == "Approved" && o.FromDate.Date <= day && o.ToDate.Date >= day)
                .Select(o => o.EmployeeID)
                .ToListAsync()).ToHashSet();

            var marked = 0;
            foreach (var emp in employees)
            {
                if (existingIds.Contains(emp.ID) || leaveIds.Contains(emp.ID) || odIds.Contains(emp.ID))
                    continue;

                if (IsEmployeeWeekOff(emp, day, weekOffRules))
                    continue;

                _context.Tbl_Attendance.Add(new AttendanceModel
                {
                    EmployeeID = emp.ID,
                    Date = day,
                    Status = AttendanceStatus.Absent,
                    Notes = "Auto-marked Absent",
                    IsDeleted = false
                });
                marked++;
            }

            if (marked > 0)
            {
                await _context.SaveChangesAsync();
                _logger.LogInformation("Auto-marked {Count} employees absent for {Date}.", marked, day.ToString("yyyy-MM-dd"));
            }

            return marked;
        }

        // ==========================================
        // COMP-OFF CREDIT PROCESSING ON WEEK OFF / HOLIDAY
        // ==========================================
        private async Task ProcessAttendanceForLeaveCreditsAsync(
            AttendanceModel att,
            EmployeeModel emp,
            HolidayModel? holiday = null,
            bool? isWeekOffOverride = null)
        {
            if (att.IsDeleted)
                return;

            if (att.Status != AttendanceStatus.Present &&
                att.Status != AttendanceStatus.HalfDay &&
                att.Status != AttendanceStatus.OutdoorDuty)
            {
                return;
            }

            if (!att.InTime.HasValue || !att.OutTime.HasValue || att.OutTime.Value <= att.InTime.Value)
                return;

            var day = att.Date.Date;
            var expiryDate = day.AddMonths(3);
            if (expiryDate < DateTime.UtcNow.Date)
                return;

            holiday ??= await _context.Tbl_Holidays
                .AsNoTracking()
                .FirstOrDefaultAsync(h => !h.IsDeleted && h.Date == day);

            bool isWeekOff;
            if (isWeekOffOverride.HasValue)
            {
                isWeekOff = isWeekOffOverride.Value;
            }
            else
            {
                var weekOffRules = await _context.WeekOffs
                    .AsNoTracking()
                    .Include(w => w.WeekOffDays)
                    .Include(w => w.WeekOffEmployees.Where(we => !we.IsDeleted && we.IsActive))
                    .Where(w => !w.IsDeleted && w.IsActive)
                    .ToListAsync();
                isWeekOff = IsEmployeeWeekOff(emp, day, weekOffRules);
            }

            if (holiday == null && !isWeekOff)
                return;

            var leaveTypes = await _context.Tb_LeaveTypes
                .AsNoTracking()
                .Where(lt => !lt.IsDeleted)
                .ToListAsync();

            var compOffType = leaveTypes.FirstOrDefault(lt =>
                LeaveCreditLedgerService.IsCompOffName(lt.LeaveTypeName));

            if (compOffType == null)
                return;

            bool duplicateAttendance = await _context.Tbl_LeaveCreditLedger.AnyAsync(x =>
                x.TransactionType == "CREDIT" &&
                x.AttendanceID == att.Id);

            if (duplicateAttendance)
                return;

            bool duplicateDate = await _context.Tbl_LeaveCreditLedger.AnyAsync(x =>
                x.TransactionType == "CREDIT" &&
                x.EmployeeID == att.EmployeeID &&
                x.LeaveTypeID == compOffType.ID &&
                x.TransactionDate.Date == day);

            if (duplicateDate)
                return;

            decimal creditDays = att.Status == AttendanceStatus.HalfDay ? 0.50m : 1.00m;
            var occasion = holiday != null
                ? $"Holiday ({holiday.Description})"
                : "Week Off";

            _context.Tbl_LeaveCreditLedger.Add(new LeaveCreditLedgerEntity
            {
                EmployeeID = att.EmployeeID,
                LeaveTypeID = compOffType.ID,
                AttendanceID = att.Id,
                TransactionType = "CREDIT",
                Days = creditDays,
                Description = $"Auto Comp-Off credit for working on {occasion} ({day:dd-MM-yyyy})",
                TransactionDate = day,
                ExpiryDate = expiryDate,
                CreatedBy = null
            });

            await _context.SaveChangesAsync();
        }

        private static bool IsEmployeeWeekOff(EmployeeModel emp, DateTime date, List<WeekOffModel> rules)
        {
            var isoDayNumber = date.DayOfWeek == DayOfWeek.Sunday ? 7 : (int)date.DayOfWeek;

            // Priority 1: Specific Employees
            var empRule = rules.FirstOrDefault(r =>
                string.Equals(r.AssignmentType, "Specific Employees", StringComparison.OrdinalIgnoreCase) &&
                r.WeekOffEmployees.Any(we => we.EmployeeId == emp.ID && we.IsActive && !we.IsDeleted));
            if (empRule != null)
                return empRule.WeekOffDays.Any(d => d.DayNumber == isoDayNumber);

            // Priority 2: Specific Plant / Work Location
            if (emp.WorkLocationID.HasValue)
            {
                var plantRule = rules.FirstOrDefault(r =>
                    (string.Equals(r.AssignmentType, "Specific Plant", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(r.AssignmentType, "Specific Location", StringComparison.OrdinalIgnoreCase)) &&
                    r.WorkLocationId == emp.WorkLocationID.Value);
                if (plantRule != null)
                    return plantRule.WeekOffDays.Any(d => d.DayNumber == isoDayNumber);
            }

            // Priority 3: All Employees
            var allRule = rules.FirstOrDefault(r =>
                string.Equals(r.AssignmentType, "All Employees", StringComparison.OrdinalIgnoreCase));
            if (allRule != null)
                return allRule.WeekOffDays.Any(d => d.DayNumber == isoDayNumber);

            return date.DayOfWeek == DayOfWeek.Sunday;
        }

        private static AttendanceRecordDto BuildRecordDto(
            EmployeeModel emp,
            AttendanceModel? att,
            HolidayModel? holiday,
            bool isWeekOff,
            LeaveRequest? leave,
            bool hasOutdoor)
        {
            var empName = string.Join(" ", new[] { emp.FirstName, emp.MiddleName, emp.LastName }
                .Where(p => !string.IsNullOrWhiteSpace(p) && p != "null"));

            string? inStr = att?.InTime?.ToString("hh:mm tt");
            string? outStr = att?.OutTime?.ToString("hh:mm tt");
            string? lateInfo = null;
            string? totalHours = null;
            string overtime = "00:00";

            if (att?.InTime != null)
            {
                var lateSpan = att.InTime.Value.TimeOfDay - LateTime;
                if (lateSpan > TimeSpan.Zero)
                {
                    lateInfo = $"Late {(int)lateSpan.TotalMinutes} min";
                }
            }

            if (att?.InTime != null && att.OutTime != null && att.OutTime.Value > att.InTime.Value)
            {
                var worked = att.OutTime.Value - att.InTime.Value;
                totalHours = $"{(int)worked.TotalHours:D2}:{worked.Minutes:D2}";
                if (att.Status != AttendanceStatus.OutdoorDuty && worked > StandardShiftHours)
                {
                    var ot = worked - StandardShiftHours;
                    overtime = $"{(int)ot.TotalHours:D2}:{ot.Minutes:D2}";
                }
            }

            string statusLabel;
            if (att != null)
            {
                if (att.Status == AttendanceStatus.Absent &&
                    !att.InTime.HasValue &&
                    !att.OutTime.HasValue &&
                    leave != null &&
                    holiday == null)
                {
                    statusLabel = leave.IsHalfDay ? "Half Leave" : "OnLeave";
                }
                else
                {
                    statusLabel = att.Status switch
                    {
                        AttendanceStatus.Present => att.OutTime.HasValue ? "Present" : (att.InTime.HasValue ? "Checked-In" : "Present"),
                        AttendanceStatus.Absent => "Absent",
                        AttendanceStatus.HalfDay => "Half Day",
                        AttendanceStatus.OnLeave => "OnLeave",
                        AttendanceStatus.OutdoorDuty => "Present/Outdoor Duty",
                        _ => "Present"
                    };
                }
            }
            else if (hasOutdoor)
            {
                statusLabel = "Present/Outdoor Duty";
            }
            else if (holiday != null)
            {
                statusLabel = string.IsNullOrWhiteSpace(holiday.Description)
                    ? "Holiday"
                    : $"Holiday - {holiday.Description}";
            }
            else if (leave != null && !isWeekOff)
            {
                statusLabel = leave.IsHalfDay ? "Half Leave" : "OnLeave";
            }
            else if (isWeekOff)
            {
                statusLabel = "Week Off";
            }
            else
            {
                statusLabel = "Pending";
            }

            var isCOffEligible = (holiday != null || isWeekOff) && att?.InTime != null && att.OutTime != null;

            return new AttendanceRecordDto
            {
                AttendanceId = att?.Id,
                EmployeeDbId = emp.ID,
                EmployeeId = emp.EmployeeCode,
                EmployeeName = empName,
                Department = emp.Department?.DepartmentName ?? "-",
                Plant = emp.WorkLocation?.LocationName ?? "-",
                InTime = new InTimeDetailsDto { Time = inStr, LateInfo = lateInfo },
                OutTime = outStr,
                TotalHours = totalHours,
                Overtime = overtime,
                Status = statusLabel,
                HasExistingRecord = att != null,
                HasApprovedLeave = leave != null,
                ApprovedLeaveType = leave?.LeaveType?.LeaveTypeName,
                IsHalfDayLeave = leave?.IsHalfDay ?? false,
                IsHoliday = holiday != null,
                HolidayDescription = holiday?.Description,
                IsWeekOff = isWeekOff,
                IsCOffEligible = isCOffEligible,
                Notes = att?.Notes
            };
        }
    }
}
